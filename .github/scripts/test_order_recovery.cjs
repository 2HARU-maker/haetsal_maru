'use strict';
// Execute actual V1 order functions with synthetic queues, clock and transaction store. No SDK.
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const src = fs.readFileSync(process.argv[2] || 'index.html', 'utf8');
const cache=new Map();
function fn(name){
  if(cache.has(name))return cache.get(name);
  const match = new RegExp('^( *)((?:async )?function '+name+'\\([^\\n]*)','m').exec(src);
  assert(match,name);
  const end = src.indexOf('\n'+match[1]+'}',match.index);
  assert(end > match.index,name);
  cache.set(name,src.slice(match.index,end+match[1].length+2));
  return cache.get(name);
}
const flush = () => new Promise(setImmediate);
function hold(){
  let resolve, reject;
  const task = new Promise((a,b) => { resolve=a; reject=b; });
  return {task,resolve,reject};
}
const noop=()=>{}, yes=()=>true, no=()=>false;
const before = src.includes('let completionRequestSerialTail =');
function setup(){
  const store=new Map(), timers=new Map(), calls=[], messages=[], data=new Map(), writes=[], warnings=[];
  let now=1800000000000, serial=0, session='manager-1', quota=false, checked=true;
  class Clock extends Date { constructor(...args){super(...(args.length ? args : [now]));} static now(){return now;} }
  async function tick(ms){
    const end=now+ms;
    for(let n=0;n<100;n++){
      await flush();
      const hit=[...timers].filter(([,t])=>t.due<=end).sort((a,b)=>a[1].due-b[1].due)[0];
      if(!hit){ now=end;return; }
      timers.delete(hit[0]);now=hit[1].due;hit[1].cb();
    }
    assert.fail('timer storm');
  }
  const snap=k=>({exists:()=>data.has(k),data:()=>({data:data.get(k)})});
  const txn=async(_,task)=>{
    const pending=[];
    const out=await task({get:async k=>snap(k),set:(k,v)=>pending.push([k,v])});
    for(const [k,v] of pending){ writes.push(k); data.set(k,v); }
    return out;
  };
  const api={ getOperatorSessionKey:()=>session,readOpenCompletionRequests:async()=>[] };
  const c={
    localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},
    navigator:{onLine:true},Date:Clock,console:{error:noop,warn:(...a)=>warnings.push(a.map(String).join(' '))},
    setTimeout:(cb,delay)=>{timers.set(++serial,{due:now+delay,cb});return serial;},clearTimeout:id=>timers.delete(id),
    state:{clientSessionId:'tab-1',selectedUserId:'B',currentView:'ORDER_MAIN',deliveryType:'PICKUP',orderItems:[{menuName:'라떼'}]},
    app:{querySelector:()=>null},document:{querySelector:()=>null,getElementById:()=>null}, ORDER_APP_VERSION:'synthetic',
    firebaseAuth:{currentUser:{uid:'operator'}}, firebaseReadyPromise:Promise.resolve(),runtimePolicyReadyPromise:Promise.resolve(),
    HaetsalRuntimeGuard:{isStopped:no,canWrite:yes,APP_BUILD_NUMBER:2,WRITE_SCHEMA_VERSION:2,
      getRuntimePolicy:()=>({checked,exists:true,writeEnabled:true})},
    HaetsalLiveOrderDocs:api, isFirestoreQuotaRetryBlocked:()=>quota, markFirestoreQuotaRetryBlocked:()=>quota,
    isFirestoreQuotaExceededError:no,getCancelledFollowupSessionKey:()=>session,
    getOrderById:id=>data.get('live/'+id),getProductionCompletionFeedbackKey:()=>'',refreshProductionCompletionFeedback:yes,
    safeJsonClone:x=>JSON.parse(JSON.stringify(x)),getOrderWorkStage:o=>o.workStage,normalizeOrderWorkStage:x=>x,
    observeTabletRuntime:noop, beginOrderLifecycleScrollPreservation:noop,clearOrderLifecycleScrollPreservation:noop,
    saveOrderLifecycleAttemptSafely:async()=>{},requestOrderLifecycleRender:noop,applyOrderStageTransactionToState:noop,
    saveData:noop,showMessage:t=>messages.push(t),getCurrentActorLabel:()=>'operator', readRevivedOrderGuardMap:()=>({}),
    markCompletionRequestOnLocalOrder:noop, applyCompletedTransactionOrderToState:o=>o,
    saveCompletedDocumentAfterConfirmedCompletion:noop,setLocalDeliveryRecord:noop,isOrderClosedStatus:o=>o.status.endsWith('_DONE'),
    getLiveOrderRef:id=>'live/'+id,getCompletionRequestRef:id=>'request/'+id,getCompletionEventRef:id=>'event/'+id,
    getDeliveryRecordRef:id=>'delivery/'+id,makeLiveOrderDocId:id=>'live_order_'+id,getDocFromServer:async k=>snap(k),
    db:{},runTransaction:txn,buildPayload:x=>x, buildPayloadWithServerOrderTimes:x=>x,
    getCompactDateString:()=>'20261215',getUserById:id=>({id}),getAdminRecordsCloud:()=>null,
    isFirebaseAdminVerified:no,isStaff:no,isOrderAvailable:yes,ensureOrderItemsRuntime:noop,isOrderItemMenuSelectionValid:yes,
    orderRentReleaseInFlight:false,readPendingOrderRentReleases:()=>[],orderRentDraftGeneration:0,
    hydrateLatestOrderDataBeforeCreate:noop,autoAssignOrderItemTumblers:noop,normalizeOrderItemsForStorage:x=>x,
    getOrderPermanentTumblerInfoCandidate:noop,getOrderTumblerAssignmentIssue:noop,findUnavailableOrderMenu:noop,
    getOrderTumblerInfoSummary:()=>'',getOrderTotalQuantityFromItems:()=>1,getOrderCouponCostFromItems:()=>1,
    getActualOverdueTumblerSnapshot:()=>({dataReady:true}),readOrderRentRecovery:()=>null,uid:()=> 'id-B',
    prepareCouponBalanceMutation:async u=>{calls.push('prepare/'+u.id);return false;},
    logOrderSubmissionOriginalError:noop,applyLiveOrderSaveState:noop,saveOrderSubmissionAttemptSafely:async()=>{},
    ORDER_SUBMISSION_FAILURE_LOCAL_KEY:'diag',pendingOrderSubmissions:new Map(),lastOrderSubmissionFailure:null
  };
  c.window=c;
  const names = ('getTimestampMs getCompletionErrorText isCompletionRetryableError createOrderSubmissionError getOrderSubmissionErrorDetails '+
    'normalizeOrderSubmissionFailure rememberOrderSubmissionFailure clearOrderSubmissionFailureIfMatches saveOrderSubmissionFailureLocal '+
    'assertOrderWritePreflightReady verifyPendingOrderSubmissionBeforeNewOrder handleFinalOrder normalizeOrderProductionCycle '+
    'normalizeOrderStageRevision normalizeOrderStatusRevision sanitizeCompletionDocPart makeCompletionOperationId makeOrderCompletionEventId '+
    'normalizeCompletionRequestQueueItem readCompletionRequestQueueLocal writeCompletionRequestQueueLocal enqueueCompletionRequest '+
    'updateCompletionRequestQueueItem removeCompletionRequestQueueItem scheduleCompletionRequestAfterForeignLease '+
    'mergeCompletionRequestsIntoLocalQueue getCompletionRequestTaskKey hydrateCompletionRequestQueueFromCloud '+
    'verifyCompletionRequestServerState applyConfirmedCompletionResult processCompletionRequestQueueItem retryCompletionRequestQueue '+
    'getOrderStageTransitionQueueKey normalizeOrderStageTransitionQueueItem readOrderStageTransitionQueueLocal '+
    'writeOrderStageTransitionQueueLocal enqueueOrderStageTransitionRequest removeOrderStageTransitionRequest '+
    'processOrderStageTransitionQueueItem retryOrderStageTransitionQueue isProductionCompletionInteractionBusy '+
    'beginProductionCompletionInteraction endProductionCompletionInteraction handleOrderStageTransition handleMeasureCompleteOrder '+
    'handleDeliveryStartOrder handleDeliveryProductionCompleteOrder normalizeLifecycleCycle normalizeLifecycleRevision '+
    'makeCompletionEventDocId getPayloadData getOfficialLiveOrderFromData normalizeLiveOrderStatus isLiveOrderDoneStatus isLiveOrderClosedStatus '+
    'normalizeLiveOrderStageRevision normalizeLiveOrderWorkStage getFallbackLiveOrderWorkStage isLiveOrderCompletionBlocked '+
    'normalizeDeliveryRecordCloudPayload normalizeDeliveryRecordCloudStatus makeCompletedDeliveryRecordCloudPayload '+
    'normalizeCompletionRequestCloudStatus makeCompletionRequestCloudPayload makeCompletionEventCloudPayload claimCompletionRequestDocument '+
    'isMatchingCompletionRequestData verifyCompletionStateFromServer copyExistingFields getPreservedOfficialSequenceFields '+
    'canUseLegacyCompletionNormalization appendOrderStageCompletion completeLiveOrderByTransaction updateLiveOrderStageByTransaction getLiveOrderStageRank getPreservedOpenLifecycleFields '+
    (before?'':'getPendingOrderSubmission orderRecoverySession drainOrderRecoveryBatch withCompletionSlot recoverCompletionRequest '+
      'runOrderStageTransitionRetry scheduleOrderRecovery resumeOrderRecovery')).trim().split(/\s+/);
  vm.createContext(c);
  const start=src.indexOf('    const ORDER_COMPLETION_REQUEST_QUEUE_LOCAL_KEY'),end=src.indexOf('    let addUserSaveInFlight',start);
  assert(start>0 && end>start);
  vm.runInContext(src.slice(start,end)+'\n'+names.map(fn).join('\n'),c);
  api.verifyCompletion=x=>{calls.push('verify/'+x.orderId);return c.verifyCompletionStateFromServer(x);};
  api.claimCompletionRequest=x=>{calls.push('claim/'+x.orderId);return c.claimCompletionRequestDocument(x);};
  api.completeOrder=x=>{calls.push('complete/'+x.orderId);return c.completeLiveOrderByTransaction(x);};
  function add(id,delivery=false){
    const row={id,seq:12,deliveryType:delivery?'DELIVERY':'PICKUP',status:'PENDING',workStage:delivery?'DELIVERING':'PRODUCTION_WAITING',
      productionCycle:1,statusRevision:1,stageRevision:1,items:[{menuName:'라떼',quantity:1}]};
    data.set('live/'+id,row);
    if(delivery) data.set('delivery/'+id,{orderId:id,status:'DELIVERING'});
    return row;
  }
  function pending(id,delivery=false){
    const item=c.enqueueCompletionRequest(add(id,delivery));
    c.updateCompletionRequestQueueItem(item.completionEventId,{lastAttemptAt:new Date(now-5000).toISOString(),attemptCount:1});
    return c.readCompletionRequestQueueLocal().find(r=>r.orderId===id);
  }
  return {c,api,calls,messages,writes,warnings,data,timers,tick,add,pending,
    session:v=>{session=v;}, quota:v=>{quota=v;}, policy:v=>{checked=v;}};
}
let passed=0,failed=0,finished=false;
async function test(name,run){
  try{await run(setup());passed++;}catch(e){failed++;console.error(name,e.stack);process.exitCode=1;}
}
process.on('beforeExit',()=>{if(!finished)process.exitCode=1;});
(async()=>{
  await test('independent completion while one is delayed',async({c,calls,pending})=>{
    const slow=hold();
    let active=0,peak=0;
    c.processCompletionRequestQueueItemCore=async r=>{
      calls.push(r.orderId);active++;peak=Math.max(active,peak);
      if(r.orderId==='A')await slow.task;else await flush();
      active--;return {status:'completed'};
    };
    const a=pending('A'),first=c.processCompletionRequestQueueItem(a);
    assert.equal(first,c.processCompletionRequestQueueItem(a));
    const rest=['B','C','D','E','F'].map(id=>c.processCompletionRequestQueueItem(pending(id)));
    for(let n=0;n<5;n++)await flush();
    assert.deepEqual(calls,['A','B','C','D','E','F']);
    assert(peak>1 && peak<=3);slow.resolve();await Promise.all([first,...rest]);
  });
  for(const fnName of ['handleMeasureCompleteOrder','handleDeliveryProductionCompleteOrder','handleDeliveryStartOrder']){
    await test(fnName+' with concurrent reconnect',async({c,calls,api,add})=>{
      const first=hold();add('A');
      api.updateStage=r=>{calls.push(r.orderId);return first.task;};
      const direct=c[fnName]('A'),retry=c.retryOrderStageTransitionQueue();
      c[fnName]('A');await flush();
      assert.deepEqual(calls,['A']);first.resolve({ok:true,status:'already-stage'});
      await Promise.all([direct,retry]);await flush();
      assert.equal(c.readOrderStageTransitionQueueLocal().length,0);assert.equal(calls.length,1);
    });
  }
  await test('recovery owns the order until release',async({c,api,add,calls})=>{
    const slow=hold();add('A');
    api.updateStage=x=>{calls.push(x.orderId);return slow.task;};
    c.enqueueOrderStageTransitionRequest({orderId:'A',targetStage:'PRODUCTION_WAITING',stageRevision:1,productionCycle:1});
    const retry=c.retryOrderStageTransitionQueue();const click=c.handleMeasureCompleteOrder('A');
    await flush();assert.equal(calls.length,1);slow.resolve({ok:true});await Promise.all([click,retry]);
    assert(!c.isProductionCompletionInteractionBusy('A'));
  });
  await test('failed original then deferred replay, diagnostic hangs',async({c,calls,api,add,tick})=>{
    const first=hold();add('A');c.saveOrderLifecycleAttemptSafely=()=>hold().task;
    api.updateStage=r=>{calls.push(r);return calls.length===1 ? first.task : {ok:true,status:'already-advanced'};};
    const direct=c.handleMeasureCompleteOrder('A');c.retryOrderStageTransitionQueue();await flush();
    assert.equal(calls.length,1);first.reject({code:'unavailable'});await direct;await tick(8000);
    assert.equal(calls.length,2);assert.equal(calls[1].baseStageRevision,calls[0].baseStageRevision);
    assert(!c.readOrderStageTransitionQueueLocal().length);
  });
  await test('5 second old requests drain beyond two, incl. delivery',async({c,api,pending,writes,data,calls,warnings})=>{
    api.readOpenCompletionRequests=()=>hold().task;
    for(const id of ['A','B','C','D'])pending(id,id==='D');
    const run=c.retryCompletionRequestQueue();c.retryCompletionRequestQueue();await flush();
    assert.equal(calls.filter(v=>v.startsWith('complete/')).length,4,JSON.stringify(warnings));
    await run;assert.equal(c.readCompletionRequestQueueLocal().length,0,JSON.stringify(warnings));
    assert.equal(writes.filter(k=>k.startsWith('event/')).length,4);
    assert.equal(data.get('delivery/D').status,'COMPLETED');assert.equal(data.get('live/D').status,'DELIVERY_DONE');
    assert.equal(data.get('live/B').status,'PICKUP_DONE');assert.equal(data.get('live/B').seq,12);
  });
  await test('lost ACK verified without another completion',async({c,pending,data,writes,calls})=>{
    const r=pending('A');Object.assign(data.get('live/A'),{status:'PICKUP_DONE',completionEventId:r.completionEventId});
    await c.retryCompletionRequestQueue();assert.deepEqual(calls,['verify/A']);
    assert(!writes.length);assert.equal(c.readCompletionRequestQueueLocal().length,0);
  });
  await test('other owner, no early claim, then one recheck',async({c,pending,data,writes,tick})=>{
    const r=pending('A');
    data.set('request/'+r.completionEventId,{...r,status:'PROCESSING',processingOwnerSessionId:'other',processingLeaseUntilMs:c.Date.now()+7000});
    await c.retryCompletionRequestQueue();await tick(6900);assert.equal(writes.length,0);
    await tick(300);assert.equal(writes.filter(k=>k.startsWith('event/')).length,1);
  });
  await test('no writes on conflicting states or unverified proof',async({c,api,pending,data,writes})=>{
    const a=pending('A'),b=pending('B'),d=pending('D');pending('C');pending('E');pending('F');
    data.set('request/'+a.completionEventId,{...a,status:'NEEDS_CHECK'});
    data.set('request/'+b.completionEventId,{...b,status:'PENDING',completionOperationId:'other-request'});
    data.get('live/C').productionCycle=2;
    c.updateCompletionRequestQueueItem(d.completionEventId,{status:'needs-check'});
    data.get('live/E').status='CANCELLED';
    const verify=api.verifyCompletion;
    api.verifyCompletion=x=>x.orderId==='F'?null:verify(x);
    await c.retryCompletionRequestQueue();
    assert.equal(c.readCompletionRequestQueueLocal().filter(r=>r.status==='needs-check').length,5);
    assert(!writes.length);
  });
  await test('quota, stopped policy, expired role and mid-read session change',async h=>{
    const {c,api,pending,calls,writes}=h;pending('A');
    h.quota(true);await c.retryCompletionRequestQueue();h.quota(false);
    h.policy(false);await c.retryCompletionRequestQueue();h.policy(true);
    h.session('');await c.retryCompletionRequestQueue();h.session('manager-2');
    assert.equal(calls.length,0);
    const verify=api.verifyCompletion;api.verifyCompletion=async r=>{const proof=await verify(r);h.session('');return proof;};
    await c.retryCompletionRequestQueue();assert.deepEqual(calls,['verify/A']);assert(!writes.length);
  });
  await test('A unknown, B enters, A rechecks original order and coupon',async({c,api,calls})=>{
    const a={orderId:'id-A',userId:'A',stage:'LIVE_ORDER_COMMITTING',couponOperationId:'use-A',needsCheck:true};
    c.rememberOrderSubmissionFailure(a);
    await c.handleFinalOrder('B',1,'',true);
    assert.deepEqual(calls,['prepare/B']);assert(!c.state.isSubmittingOrder);
    c.rememberOrderSubmissionFailure({...a,stage:'SEQUENCE_REQUESTED'});
    c.rememberOrderSubmissionFailure({...a,orderId:'id-B',userId:'B',couponOperationId:'use-B'});
    api.verifyReservedOrderCommit=async item=>{calls.push(item.orderId+'/'+item.couponOperationId);return {status:'committed'};};
    const verified=await c.verifyPendingOrderSubmissionBeforeNewOrder('A');
    assert(verified.committed);assert(!verified.allowNewOrder);
    c.saveOrderSubmissionFailureLocal(a,{code:'late'});
    assert((await c.verifyPendingOrderSubmissionBeforeNewOrder('A')).allowNewOrder);
    assert((await c.verifyPendingOrderSubmissionBeforeNewOrder('B')).committed);
    assert.deepEqual(calls,['prepare/B','id-A/use-A','id-B/use-B']);
  });
  await test('readiness deadline releases order button and never continues after late success',async({c,tick,calls,messages})=>{
    const connection=hold();c.runtimePolicyReadyPromise=connection.task;
    const attempt=c.handleFinalOrder('B',1,'',true);await tick(5999);assert(c.state.isSubmittingOrder);
    await tick(1);assert.equal(c.state.isSubmittingOrder,false);
    await attempt;assert(messages.some(v=>v.includes('전송하지 않았습니다')));
    connection.resolve();await tick(9000);assert.equal(calls.length,0);
    await c.handleFinalOrder('B',1,'',true);assert.deepEqual(calls,['prepare/B']);
  });
  await test('denied policy, no auto-submit and no retained timers',async h=>{
    const {c,calls,timers}=h;
    h.policy(false);c.HaetsalConnection={getState:()=>({state:'failed'})};c.runtimePolicyReadyPromise=hold().task;
    const task=c.handleFinalOrder('B',1,'',true);await flush();assert.equal(c.state.isSubmittingOrder,false);await task;
    h.policy(true);c.runtimePolicyReadyPromise=Promise.resolve();c.HaetsalRuntimeGuard.canWrite=no;
    await assert.rejects(c.assertOrderWritePreflightReady(),/runtime-stopped/);assert.equal(timers.size,0);assert(!calls.length);
  });
  await test('stage retry refuses a missing or revived order and preserves the expected cycle',async({c,api,add,writes,data})=>{
    api.updateStage=c.updateLiveOrderStageByTransaction;
    Object.assign(add('B'),{productionCycle:2,workStage:'MEASURE_WAITING'});
    Object.assign(add('C'),{workStage:'MEASURE_WAITING'});
    for(const id of ['A','B','C'])c.enqueueOrderStageTransitionRequest({orderId:id,expectedStage:'MEASURE_WAITING',targetStage:'PRODUCTION_WAITING',productionCycle:1,stageRevision:1});
    await c.retryOrderStageTransitionQueue();
    assert.deepEqual(writes,['live/C']);
    assert.equal(data.get('live/C').order.workStage,'PRODUCTION_WAITING');
    assert.equal(c.readOrderStageTransitionQueueLocal().filter(r=>r.status==='needs-check').length,2);
  });
  await test('server-only completion queue merged asynchronously',async({c,api,pending,data,writes})=>{
    const r=pending('A');c.removeCompletionRequestQueueItem(r.completionEventId);
    const remote={...r,status:'PENDING'};data.set('request/'+r.completionEventId,remote);
    const slow=hold();api.readOpenCompletionRequests=()=>slow.task;
    c.retryCompletionRequestQueue();await flush();
    slow.resolve([remote]);await flush();
    assert.equal(writes.filter(k=>k.startsWith('event/')).length,1);
    assert(!c.readCompletionRequestQueueLocal().length);
  });
  await test('late hydration cannot requeue a completed receipt',async({c,api,pending,writes})=>{
    const r=pending('A'),slow=hold();api.readOpenCompletionRequests=()=>slow.task;
    c.retryCompletionRequestQueue();await flush();assert(!c.readCompletionRequestQueueLocal().length);
    slow.resolve([{...r,status:'PENDING'}]);await flush();assert(!c.readCompletionRequestQueueLocal().length);
    assert.equal(writes.filter(k=>k.startsWith('event/')).length,1);
  });
  await test('claim transaction rechecks remote identity, lease and live revision',async({c,api,pending,data,writes})=>{
    const claim=api.claimCompletionRequest;
    for(const id of ['A','B','C','D'])pending(id);
    api.claimCompletionRequest=r=>{
      if(r.orderId==='A')data.get('live/A').statusRevision++;
      if(r.orderId==='B')data.set('request/'+r.completionEventId,{...r,status:'NEEDS_CHECK'});
      if(r.orderId==='C')data.set('request/'+r.completionEventId,{...r,status:'PROCESSING',processingOwnerSessionId:'other',processingLeaseUntilMs:c.Date.now()+9000});
      if(r.orderId==='D')data.get('live/D').status='CANCELLED';
      return claim(r);
    };
    await c.retryCompletionRequestQueue();assert(!writes.length);
    assert.equal(c.readCompletionRequestQueueLocal().filter(r=>r.status==='needs-check').length,3);
  });
  await test('a competing completion during verification is reconciled',async({c,api,pending,data,writes})=>{
    const a=pending('A'),claim=api.claimCompletionRequest;
    api.claimCompletionRequest=r=>{
      Object.assign(data.get('live/A'),{status:'PICKUP_DONE',completionEventId:a.completionEventId});
      return claim(r);
    };
    await c.retryCompletionRequestQueue();assert(!writes.length);assert(!c.readCompletionRequestQueueLocal().length);
  });
  await test('no duplicate after dropped transaction ACK',async({c,api,pending,writes})=>{
    pending('A');const complete=api.completeOrder;
    api.completeOrder=async r=>{await complete(r);throw {code:'unavailable'};};
    await c.retryCompletionRequestQueue();await c.retryCompletionRequestQueue();await flush();
    assert.equal(writes.filter(k=>k.startsWith('event/')).length,1);
    assert.equal(c.readCompletionRequestQueueLocal().length,0);
  });
  await test('other requests continue if a background verification stalls',async({c,api,pending,writes})=>{
    const slow=hold(),verify=api.verifyCompletion;
    for(const id of ['A','B','C','D'])pending(id);
    api.verifyCompletion=r=>r.orderId==='A'?slow.task:verify(r);
    const job=c.retryCompletionRequestQueue();await flush();
    assert.equal(writes.filter(k=>k.startsWith('event/')).length,3);
    slow.resolve(null);await job;assert.equal(c.readCompletionRequestQueueLocal().length,1);
  });
  await test('same customer keeps the original sequence reservation until proof',async({c,api,calls})=>{
    c.rememberOrderSubmissionFailure({userId:'A',orderId:'A-1',dateKey:'20261214',stage:'SEQUENCE_REQUESTED',needsCheck:true});
    c.rememberOrderSubmissionFailure({userId:'A',orderId:'A-1',dateKey:'20261215',stage:'SEQUENCE_REQUESTED',needsCheck:true});
    api.verifyOrderSequenceReservation=async r=>{calls.push(r.dateKey);return {status:'unknown'};};
    const r=await c.verifyPendingOrderSubmissionBeforeNewOrder('A');
    assert(r.needsCheck && !r.allowNewOrder);assert.deepEqual(calls,['20261214']);
  });
  await test('switching customer during preflight cannot advance the previous draft',async({c,calls})=>{
    const slow=hold();c.firebaseReadyPromise=slow.task;
    const task=c.handleFinalOrder('B',1,'',false);await flush();assert.equal(c.state.isSubmittingOrder,true);
    c.state.selectedUserId='C';slow.resolve();await task;assert(!calls.length);assert(!c.state.isSubmittingOrder);
  });
  finished=true;console.log(JSON.stringify({passed,failed,scope:'isolated product functions and in-memory transactions; SDK and network absent'}));
})().catch(e=>{console.error(e);process.exitCode=1;});
