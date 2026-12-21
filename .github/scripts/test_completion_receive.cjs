const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const source=fs.readFileSync(process.argv[2]||'index.html','utf8'),baseline=process.argv.includes('--baseline'),results=[];
function fn(name){const m=new RegExp('^( *)((?:async )?function '+name+'\\([^\\n]*)','m').exec(source);assert(m,name);const end=source.indexOf('\n'+m[1]+'}',m.index);assert(end>m.index,name);return source.slice(m.index,end+m[1].length+2);}
const flush=()=>new Promise(setImmediate),pass=name=>results.push({name,status:'PASS_SOURCE_MODEL'});
function deferred(){let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};}
async function measure(){const pending=new Set(),calls=[],wait=new Map(),messages=[];const orders=new Map(['A','B'].map(id=>[id,{id,workStage:'MEASURE_WAITING',productionCycle:1,statusRevision:1,stageRevision:1}]));
const c={orderRecoveryTimer:null,Set,Date,Promise,String,Number,console:{error(){}},window:{HaetsalLiveOrderDocs:{updateStage:req=>{calls.push(req);const d=deferred();wait.set(req.orderId,d);return d.promise;}}},stageRecoveryWaiters:new Map(),productionCompletionInteractionBusyOrderIds:pending,getOrderById:id=>orders.get(id),observeTabletRuntime(){},getProductionCompletionFeedbackKey:o=>o.id,refreshProductionCompletionFeedback:()=>true,requestOrderLifecycleRender(){},normalizeOrderWorkStage:x=>x,getOrderWorkStage:o=>o.workStage,normalizeOrderStageRevision:x=>x,normalizeOrderStatusRevision:x=>x,normalizeOrderProductionCycle:x=>x,beginOrderLifecycleScrollPreservation(){},enqueueOrderStageTransitionRequest(){},getCurrentActorLabel:()=>'synthetic',safeJsonClone:x=>JSON.parse(JSON.stringify(x)),applyOrderStageTransactionToState(){},removeOrderStageTransitionRequest(){},saveData(){},showMessage:m=>messages.push(m),createOrderSubmissionError:m=>Error(m),saveOrderLifecycleAttemptSafely:async()=>{},clearOrderLifecycleScrollPreservation(){}};
Object.assign(c,{isFirestoreQuotaRetryBlocked:()=>false});c.window.setTimeout=(fn,ms)=>{assert.equal(ms,5000);return 1;};vm.createContext(c);vm.runInContext(['getCompletionErrorText','isCompletionRetryableError','scheduleOrderRecovery','isProductionCompletionInteractionBusy','beginProductionCompletionInteraction','endProductionCompletionInteraction','handleOrderStageTransition','handleMeasureCompleteOrder'].map(fn).join('\n'),c);
const first=c.handleMeasureCompleteOrder('A'),second=c.handleMeasureCompleteOrder('A');assert.equal(calls.length,baseline?2:1);assert.equal(pending.has('A'),!baseline);if(!baseline)await second;const other=c.handleMeasureCompleteOrder('B');assert(calls.some(x=>x.orderId==='B'));if(baseline){return pass('baseline measurement issues repeat calls and has no immediate busy flag');}
wait.get('A').resolve({ok:true,status:'already-stage'});await first;assert(!pending.has('A'));wait.get('B').reject(Object.assign(Error('synthetic unavailable'),{code:'unavailable'}));await other;assert(!pending.has('B'));assert(messages.some(m=>m.includes('오류')));pass('measurement busy is synchronous, per-order, repeat-safe and releases on confirmed/failure paths');}
function pipeline(){const pending=new Map(),retains=new Map(),state=new Map([['old',{id:'old',workStage:'PRODUCTION_WAITING',productionCycle:1,statusRevision:1,stageRevision:1}]]),applied=[],batchSizes=[],authority=[],scope={released:false},subs=new Map([['live-order-query',scope]]);let owns=true;
const c={Promise,Map,Set,Number,String,Array,Object,scopeInstance:scope,stopped:false,businessDate:'2026-12-08',currentQueryGeneration:1,queryGeneration:1,guardVerificationGeneration:1,snapshotSequence:0,initialSnapshotReceived:true,replayServerSnapshot:false,liveOrderApplicationSequence:0,latestOrderLifecycles:new Map(),appliedLiveOrderSignatures:new Map(),liveOrderDocPrefix:'live_order_',LIVE_OPEN_ORDER_QUERY_LIMIT:300,scopedRealtimeSubscriptions:subs,restoreProof:{partial:false,isCurrent:()=>owns&&!scope.released&&subs.get('live-order-query')===scope},publishRestoreSnapshot(){},getCurrentManagerBusinessDateKey:()=>'2026-12-08',isScopedRealtimeGuardBlocked:()=>false,markScopedRealtimeSubscriptionHealthy:(_k,_s,s)=>!s.metadata.fromCache&&!s.metadata.hasPendingWrites,getOrderStatisticsScope:()=>({}),isClosedLiveOrderPayload:v=>(v.order||v).workStage==='DONE',makeLiveOrderDocId:id=>'live_order_'+id,rememberLiveOrderDocumentWriteSignature(){},resolveAmbiguousRemovedLiveOrderDocument(){},tabletRuntimeDiagnostics:{observeRealtimeSnapshot(){}},syncOrderGuardVerifications(){},getOfficialLiveOrderFromData:p=>p.data.order,
retainOrderGuardVerification:id=>retains.set(id,(retains.get(id)||0)+1),releaseOrderGuardVerification:id=>{const n=(retains.get(id)||0)-1;if(n)retains.set(id,n);else retains.delete(id);},ensureOrderGuardVerification:o=>pending.has(o.id)?pending.get(o.id).promise:Promise.resolve(true),
getOrderFromLiveDocument:v=>v.order||v,getOrderById:id=>state.get(id),normalizeOrderProductionCycle:x=>Number(x||1),normalizeOrderStatusRevision:x=>Number(x||1),normalizeOrderStageRevision:x=>Number(x||1),isOrderOpenStatus:o=>o.workStage!=='DONE',todayYmd:()=>'2026-12-08',currentDayLiveOrderAuthority:{dateKey:'2026-12-08',complete:false,ids:new Set(),hiddenIds:new Set()},
receiveOrderLiveDocuments:(rows,label,options)=>{if(rows.length)batchSizes.push(rows.length);for(const v of rows){const o=v.order||v;state.set(o.id,o);applied.push({id:o.id,stage:o.workStage});}return {count:rows.length};}};
const module={state:{appRole:'ADMIN'},isOrderForBusinessDate:()=>true,setCurrentDayLiveOrderAuthority:(_d,ids,complete,opts)=>{authority.push({ids,complete,status:opts.status});return false;},finishCurrentDayLiveOrderSnapshot:rows=>c.receiveOrderLiveDocuments(rows)};
c.getLiveOrderDocumentWriteSignature=JSON.stringify;c.window={OrderModule:module,HaetsalOrderLiveQueue:{receiveLiveOrderDocs:c.receiveOrderLiveDocuments,prepareRemoteLifecycleScroll(){}}};vm.createContext(c);vm.runInContext(['canApplyOrderLifecycleResult','receiveSupersededOrderLiveDocuments','filterIncomingOrdersByCloudGuards'].map(fn).join('\n'),c);c.window.HaetsalOrderLiveQueue.receiveSupersededLiveOrderDocs=c.receiveSupersededOrderLiveDocuments;
const start=source.indexOf('        const receiveSnapshot = (snapshot, fromConfirmation = false, receiptSequence) => {'),end=source.indexOf('        const receiveError = error => {',start);assert(start>0&&end>start);
// Include the real per-query replay state when present. Older baselines have no such declarations.
const replayStart=source.lastIndexOf('        const verifiedOpenOrderIds = new Set();',start);
const replayEnd=source.indexOf('        let liveOrderApplicationSequence =',replayStart);
const replayScope=replayStart<0?'':source.slice(replayStart,replayEnd);
if(replayStart>=0)assert(replayEnd>replayStart&&replayEnd<start);
vm.runInContext(replayScope+source.slice(start,end)+'\nthis.receive=receiveSnapshot;',c);
function snapshot(rows,metadata={fromCache:false,hasPendingWrites:false}){const docs=rows.map(o=>({id:'live_order_'+o.id,metadata:{...metadata},data:()=>({data:{order:o}})}));return {docs,size:docs.length,metadata,docChanges:()=>docs.map(doc=>({type:'modified',doc}))};}
const row=(id,workStage='DELIVERY_WAITING',revision=2,statusRevision=1)=>({id,status:workStage==='DONE'?'PICKUP_DONE':'PENDING',workStage,productionCycle:1,statusRevision,stageRevision:revision});
return {c,state,applied,batchSizes,authority,pending,retains,scope,subs,row,snapshot,receive:rows=>c.receive(snapshot(rows)),owner:value=>{owns=value;}};}
async function mixed(){const h=pipeline(),slow=deferred();h.pending.set('new',slow);const run=h.receive([h.row('old'),h.row('new','PRODUCTION_WAITING',1)]);await flush();const early=h.state.get('old').workStage==='DELIVERY_WAITING';assert.equal(early,!baseline);assert(!h.state.has('new'));assert(!h.authority.some(x=>x.complete));slow.resolve(true);await run;assert.equal(h.state.get('old').workStage,'DELIVERY_WAITING');assert(h.state.has('new'));assert.equal(h.retains.size,0);assert(h.authority.some(x=>x.complete));pass(baseline?'baseline mixed notification waits for unrelated new-order guard':'verified existing row applies before slow new guard; list authority waits for all rows');}
async function safety(){if(baseline)return;let h=pipeline();await h.receive([h.row('old'),h.row('new1','PRODUCTION_WAITING',1),h.row('new2','PRODUCTION_WAITING',1)]);assert.deepEqual(h.batchSizes,[3]);pass('rows verified together merge once instead of persisting the full local state per row');h=pipeline();let slow=deferred();h.pending.set('old',slow);const run=h.receive([h.row('old')]);await flush();await h.receive([h.row('old','DONE',3,2)]);slow.resolve(true);await run;assert.equal(h.state.get('old').workStage,'DONE');pass('late older guard cannot resurrect a newer completed order');
h=pipeline();slow=deferred();h.pending.set('old',slow);const obsolete=h.receive([h.row('old')]);h.owner(false);h.scope.released=true;h.subs.delete('live-order-query');slow.resolve(true);await obsolete;assert.equal(h.applied.length,0);pass('account or subscription owner change prevents delayed partial and final application');
for(const metadata of [{fromCache:true,hasPendingWrites:false},{fromCache:false,hasPendingWrites:true}]){h=pipeline();await h.c.receive(h.snapshot([h.row('old')],metadata));assert.equal(h.applied.length,0);}pass('cache and pending-write rows cannot use the early verified path');
h=pipeline();slow=deferred();h.pending.set('new',slow);const blocked=h.receive([h.row('old'),h.row('new','PRODUCTION_WAITING',1)]);await flush();slow.resolve(false);await blocked;assert(!h.state.has('new'));assert.equal(h.state.get('old').workStage,'DELIVERY_WAITING');pass('rejected new order stays absent while verified existing change remains');}
async function verifiedRowDuringPendingWrite(){if(baseline)return;const h=pipeline(),c=h.c,renders=[];c.state={orders:[h.state.get('old')]};c.shouldRejectOpenOrderByClosedLiveGuard=()=>false;c.getNormalizedOrderStatus=o=>o.status||'PENDING';c.getOrderWorkStage=o=>o.workStage;c.getOrderLiveQueueTimestamp=()=>0;c.getActiveOrderLifecycleScrollSnapshot=()=>null;c.beginOrderLifecycleScrollPreservation=()=>{};c.getRemoteLifecycleScrollFallback=()=>({});c.mergeOrderLiveDocumentIntoState=value=>{const o=value.order||value;c.state.orders=[o];h.state.set(o.id,o);return {added:0,updated:1,count:1,order:o};};c.normalizeReceiptStatisticsLive=value=>value.order||value;c.rememberReceiptStatisticsOrders=()=>false;for(const name of ['runRevivedOrderSafetySweep','addAuditLog','persistOrderLocalSafetyPayloads','applyVerifiedCouponBalancesToStateUsers'])c[name]=()=>{};c.renderAfterRemoteOrderSync=(_label,options)=>renders.push(options);
vm.runInContext(['getRemoteOrderLifecycleAdvancement','prepareRemoteOrderLifecycleScrollPreservation','receiveOrderLiveDocuments'].map(fn).join('\n'),c);c.window.HaetsalOrderLiveQueue.receiveLiveOrderDocs=c.receiveOrderLiveDocuments;c.window.HaetsalOrderLiveQueue.prepareRemoteLifecycleScroll=c.prepareRemoteOrderLifecycleScrollPreservation;
const snapshot=h.snapshot([h.row('old')],{fromCache:false,hasPendingWrites:true});snapshot.docs[0].metadata.hasPendingWrites=false;await c.receive(snapshot);assert(renders.some(r=>r.orderEditUrgentIds.includes('old')));assert(!h.authority.some(a=>a.complete));pass('server-confirmed row keeps urgent edit/scroll refresh while an unrelated write is pending');}
async function lateStageResult(){if(baseline)return;const h=pipeline(),c=h.c,slow=deferred();c.state={orders:[h.row('old','MEASURE_WAITING',1)]};Object.assign(c,{getOrderById:id=>c.state.orders.find(o=>o.id===id),safeJsonClone:x=>JSON.parse(JSON.stringify(x)),getNormalizedOrderStatus:o=>o.status||'PENDING',isOrderClosedStatus:o=>o.workStage==='DONE',getOrderWorkStage:o=>o.workStage,persistOrderLocalSafetyPayloads(){},markImportantFullBackupPending(){},isDetachedCarryoverOrder:()=>false,shouldRejectOpenOrderByClosedLiveGuard:()=>false,getOrderLiveQueueTimestamp:o=>Number(o.updatedAt||0),orderTimestamp:()=>0});vm.runInContext(['applyOrderStageTransactionToState','mergeOrderLiveDocumentIntoState'].map(fn).join('\n'),c);c.receiveOrderLiveDocuments=rows=>{rows.forEach(o=>c.mergeOrderLiveDocumentIntoState(o));return {count:rows.length};};c.window.HaetsalOrderLiveQueue.receiveLiveOrderDocs=c.receiveOrderLiveDocuments;
h.pending.set('new',slow);const old=h.row('old','PRODUCTION_WAITING',2),latest=h.row('old','DELIVERY_WAITING',3),other=h.row('new','PRODUCTION_WAITING',1),first=h.receive([old,other]);await flush();const second=h.receive([latest,other]);await flush();assert.equal(c.getOrderById('old').stageRevision,3);c.applyOrderStageTransactionToState(old,'delayed-measure-ACK');assert.equal(c.getOrderById('old').stageRevision,3);slow.resolve(true);await Promise.all([first,second]);assert.equal(c.getOrderById('old').workStage,'DELIVERY_WAITING');
Object.assign(c.state.orders[0],{productionCycle:2,statusRevision:3,stageRevision:5,updatedAt:2000});c.applyOrderStageTransactionToState({...old,productionCycle:1,statusRevision:9,stageRevision:20});assert.equal(c.getOrderById('old').productionCycle,2);c.applyOrderStageTransactionToState({...old,productionCycle:2,statusRevision:3,stageRevision:5,updatedAt:1000,memo:'stale edit'});assert.equal(c.getOrderById('old').updatedAt,2000);c.applyOrderStageTransactionToState({...old,productionCycle:2,statusRevision:3,stageRevision:6,updatedAt:3000});assert.equal(c.getOrderById('old').stageRevision,6);pass('late stage ACK cannot roll back early peer progress, a newer cycle or newer edited content');}
async function lateContentResult(){if(baseline)return;const h=pipeline(),c=h.c,slow=deferred(),transaction=deferred(),original={...h.row('old','MEASURE_WAITING',1),quantity:1,editedAt:'2026-12-08T01:00:00.000Z',orderEditOperationId:'edit-A',statusUpdatedAt:'2026-12-08T01:00:00.000Z'};c.state={orders:[original],users:[],logs:[]};Object.assign(c,{getOrderById:id=>c.state.orders.find(o=>o.id===id),safeJsonClone:x=>JSON.parse(JSON.stringify(x)),getNormalizedOrderStatus:o=>o.status||'PENDING',isOrderClosedStatus:o=>o.status==='PICKUP_DONE',getOrderWorkStage:o=>o.workStage,persistOrderLocalSafetyPayloads(){},markImportantFullBackupPending(){},isDetachedCarryoverOrder:()=>false,shouldRejectOpenOrderByClosedLiveGuard:()=>false,getOrderStatusTimeValue:o=>Date.parse(o.statusUpdatedAt||''),getTimestampMs:x=>Date.parse(x)||0,orderTimestamp:()=>0,stageRecoveryWaiters:new Map(),productionCompletionInteractionBusyOrderIds:new Set(),observeTabletRuntime(){},getProductionCompletionFeedbackKey:()=>'',refreshProductionCompletionFeedback:()=>true,requestOrderLifecycleRender(){},normalizeOrderWorkStage:x=>x,beginOrderLifecycleScrollPreservation(){},enqueueOrderStageTransitionRequest(){},getCurrentActorLabel:()=>'synthetic',removeOrderStageTransitionRequest(){},saveData(){},showMessage(){},createOrderSubmissionError:m=>Error(m),saveOrderLifecycleAttemptSafely:async()=>{},clearOrderLifecycleScrollPreservation(){}});c.window.HaetsalLiveOrderDocs={updateStage:()=>transaction.promise};
vm.runInContext(['getOrderLiveQueueTimestamp','applyOrderStageTransactionToState','mergeOrderLiveDocumentIntoState','isProductionCompletionInteractionBusy','beginProductionCompletionInteraction','endProductionCompletionInteraction','handleOrderStageTransition','handleMeasureCompleteOrder'].map(fn).join('\n'),c);c.receiveOrderLiveDocuments=rows=>{rows.forEach(o=>c.mergeOrderLiveDocumentIntoState(o));return {count:rows.length};};c.window.HaetsalOrderLiveQueue.receiveLiveOrderDocs=c.receiveOrderLiveDocuments;h.pending.set('new',slow);
const old={...original,workStage:'PRODUCTION_WAITING',stageRevision:2},latest={...old,quantity:2,editedAt:'2026-12-08T01:02:00.000Z',orderEditOperationId:'edit-B'},other=h.row('new','PRODUCTION_WAITING',1),action=c.handleMeasureCompleteOrder('old'),first=h.receive([old,other]);await flush();const second=h.receive([latest,other]);await flush();assert.equal(c.getOrderById('old').quantity,2);assert.equal(c.getOrderLiveQueueTimestamp(old),c.getOrderLiveQueueTimestamp(latest));transaction.resolve({ok:true,status:'stage-updated',order:old});await action;assert.equal(c.getOrderById('old').quantity,2);slow.resolve(true);await Promise.all([first,second]);assert.equal(c.getOrderById('old').quantity,2);assert.equal(c.getOrderById('old').orderEditOperationId,'edit-B');pass('newer content survives an old stage ACK and an older snapshot with identical lifecycle timestamps');}
async function removalReplay(){
  if(baseline)return;
  const h=pipeline(),c=h.c,checks=[];
  c.window.HaetsalOrderLiveQueue.canApplyLifecycleResult=c.canApplyOrderLifecycleResult;
  c.resolveAmbiguousRemovedLiveOrderDocument=(docId,id,date,valid)=>{
    assert.equal(id,'old');
    const read=deferred();
    checks.push({read,valid});
    return read.promise;
  };
  const replay=async()=>{
    await c.receive(h.snapshot([],{fromCache:true,hasPendingWrites:false}));
    await h.receive([]);
    await flush();
  };
  await h.receive([h.row('old')]);
  await replay();
  await replay();
  assert.equal(checks.length,1);
  checks[0].read.resolve(false);
  await flush();
  await h.receive([]);
  assert.equal(checks.length,2);
  checks[1].read.resolve(false);
  await flush();
  await h.receive([]);
  assert.equal(checks.length,3);
  checks[2].read.resolve(false);
  await flush();
  await h.receive([]);
  assert.equal(checks.length,3);
  await replay();
  assert.equal(checks.length,4);
  checks[3].read.resolve(true);
  await flush();
  await replay();
  assert.equal(checks.length,4);
  await h.receive([h.row('old','PRODUCTION_WAITING',3,2)]);
  assert.equal(checks[3].valid(),false);
  const mixed=pipeline(),v=mixed.c,seen=[];
  v.window.HaetsalOrderLiveQueue.canApplyLifecycleResult=v.canApplyOrderLifecycleResult;
  v.resolveAmbiguousRemovedLiveOrderDocument=async(_doc,id)=>{seen.push(id);return true;};
  const sample=mixed.snapshot([mixed.row('old'),mixed.row('other')],{fromCache:false,hasPendingWrites:true});
  sample.docs[0].metadata.hasPendingWrites=false;
  await v.receive(sample);
  await v.receive(mixed.snapshot([],{fromCache:true,hasPendingWrites:false}));
  await mixed.receive([]);
  await flush();
  assert.deepEqual(seen,['old']);
  pass('cache-only removal of an individually confirmed row is verified without trusting another pending row');
  const capped=pipeline(),pipe=capped.c,reads=[];
  pipe.window.HaetsalOrderLiveQueue.canApplyLifecycleResult=pipe.canApplyOrderLifecycleResult;
  pipe.resolveAmbiguousRemovedLiveOrderDocument=async(_doc,id)=>{reads.push(id);return true;};
  await capped.receive([capped.row('old')]);
  await pipe.receive(capped.snapshot([],{fromCache:true,hasPendingWrites:false}));
  const limited=capped.snapshot([]);
  limited.size=pipe.LIVE_OPEN_ORDER_QUERY_LIMIT;
  await pipe.receive(limited);
  assert.deepEqual(reads,[]);
  await capped.receive([]);
  await flush();
  assert.deepEqual(reads,['old']);
  pass('a capped replay defers absence checks until the next complete server snapshot');
  const hidden=[],ctx={window:{OrderModule:{hideCurrentDayLiveOrderId:(_day,id)=>hidden.push(id)}},
    getOrderStatisticsScope:()=>null,doc:()=>null,liveOrderCollectionRef:null};
  vm.createContext(ctx);
  vm.runInContext(fn('resolveAmbiguousRemovedLiveOrderDocument'),ctx);
  for(const metadata of [undefined,{fromCache:true,hasPendingWrites:false},{fromCache:false,hasPendingWrites:true},{fromCache:false,hasPendingWrites:false}]){
    const confirmed=metadata?.fromCache===false&&metadata?.hasPendingWrites===false;
    ctx.getDocFromServer=async()=>({metadata,exists:()=>false});
    assert.equal(await ctx.resolveAmbiguousRemovedLiveOrderDocument('live_order_old','old','day',()=>true),confirmed);
  }
  assert.deepEqual(hidden,['old']);
  pass('only confirmed server absence can hide an order');
  pass('failed removal verification retries on replay, with no duplicate read while pending or after success');
}
const timeout=setTimeout(()=>{throw Error('Source regression did not settle');},10000);
(async()=>{await measure();await mixed();await safety();await removalReplay();await verifiedRowDuringPendingWrite();await lateStageResult();await lateContentResult();console.log(JSON.stringify({scope:'actual source functions with synthetic dependencies; not SDK/device evidence',baseline,tests:results.length,results},null,2));})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>clearTimeout(timeout));
