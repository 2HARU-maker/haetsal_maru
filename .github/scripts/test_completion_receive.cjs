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
const c={Promise,Map,Set,Number,String,Array,Object,confirmationCleanups:new Set(),setTimeout:()=>1,clearTimeout(){},scopeInstance:scope,stopped:false,businessDate:'2026-12-08',currentQueryGeneration:1,queryGeneration:1,guardVerificationGeneration:1,snapshotSequence:0,initialSnapshotReceived:true,replayServerSnapshot:false,liveOrderApplicationSequence:0,latestOrderLifecycles:new Map(),appliedLiveOrderSignatures:new Map(),liveOrderDocPrefix:'live_order_',LIVE_OPEN_ORDER_QUERY_LIMIT:300,scopedRealtimeSubscriptions:subs,restoreProof:{partial:false,isCurrent:()=>owns&&!scope.released&&subs.get('live-order-query')===scope},publishRestoreSnapshot(){},getCurrentManagerBusinessDateKey:()=>'2026-12-08',isScopedRealtimeGuardBlocked:()=>false,markScopedRealtimeSubscriptionHealthy:(_k,_s,s)=>!s.metadata.fromCache&&!s.metadata.hasPendingWrites,getOrderStatisticsScope:()=>({}),isClosedLiveOrderPayload:v=>(v.order||v).workStage==='DONE',makeLiveOrderDocId:id=>'live_order_'+id,rememberLiveOrderDocumentWriteSignature(){},resolveAmbiguousRemovedLiveOrderDocument(){},tabletRuntimeDiagnostics:{observeRealtimeSnapshot(){}},syncOrderGuardVerifications(){},getOfficialLiveOrderFromData:p=>p.data.order,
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
// Model the actual outer orderUpdatedAtServer, which is not part of the nested order.
const stamp=n=>({seconds:1796807000,nanoseconds:n});
const dated=(rows,n)=>{const snap=h.snapshot(rows);const data=snap.docs[0].data;snap.docs[0].data=()=>({...data(),orderUpdatedAtServer:stamp(n)});return snap};
const old={...original,workStage:'PRODUCTION_WAITING',stageRevision:2},latest={...old,quantity:2,editedAt:'2026-12-08T01:02:00.000Z',orderEditOperationId:'edit-B'},other=h.row('new','PRODUCTION_WAITING',1),action=c.handleMeasureCompleteOrder('old'),first=c.receive(dated([old,other],1));await flush();const second=c.receive(dated([latest,other],2));await flush();assert.equal(c.getOrderById('old').quantity,2);assert.equal(c.getOrderLiveQueueTimestamp(old),c.getOrderLiveQueueTimestamp(latest));transaction.resolve({ok:true,status:'stage-updated',order:old});await action;assert.equal(c.getOrderById('old').quantity,2);slow.resolve(true);await Promise.all([first,second]);assert.equal(c.getOrderById('old').quantity,2);assert.equal(c.getOrderById('old').orderEditOperationId,'edit-B');
c.appliedLiveOrderSignatures.set('old',{signature:'present:'+JSON.stringify({order:old}),sequence:1});
const confirmation=dated([old,other],1);confirmation.docChanges=()=>[];
await c.receive(confirmation,true);await flush();
assert.equal(c.getOrderById('old').orderEditOperationId,'edit-B');assert.equal(c.getOrderById('old').quantity,2);
Object.assign(c.getOrderById('old'),{statusUpdatedAt:'2026-12-08T01:03:00.000Z',memo:'current'});
c.mergeOrderLiveDocumentIntoState({...old,stageRevision:3,workStage:'DELIVERY_WAITING',productionCompleted:true});
assert.equal(c.getOrderById('old').quantity,2);assert.equal(c.getOrderById('old').memo,'current');
assert.equal(c.getOrderById('old').workStage,'DELIVERY_WAITING');assert.equal(c.getOrderById('old').productionCompleted,true);
c.state.pendingOrderEdit={confirmed:false,request:{operationId:'edit-B'}};
c.mergeOrderLiveDocumentIntoState({...old,statusUpdatedAt:'2026-12-08T01:03:00.000Z',stageRevision:3,workStage:'DELIVERY_WAITING'});
assert.equal(c.getOrderById('old').orderEditOperationId,'edit-A');
c.state.pendingOrderEdit=null;
const slower={...c.getOrderById('old'),orderEditOperationId:'edit-C',quantity:3,editedAt:'2026-12-08T00:56:00Z'};
c.mergeOrderLiveDocumentIntoState({order:slower,orderUpdatedAtServer:stamp(4)});
assert.equal(c.getOrderById('old').quantity,3);
c.mergeOrderLiveDocumentIntoState({order:{...slower,quantity:1,orderEditOperationId:'edit-A',editedAt:original.editedAt},orderUpdatedAtServer:stamp(3)});
assert.equal(c.getOrderById('old').quantity,3);
const edited={...slower,orderEditOperationId:'edit-D',quantity:4,stageRevision:4,updatedAtServer:stamp(6)};
c.applyOrderStageTransactionToState(edited,'already-stage',slower);
c.mergeOrderLiveDocumentIntoState({order:{...edited,quantity:1,orderEditOperationId:'intermediate'},orderUpdatedAtServer:stamp(5)});
assert.equal(c.getOrderById('old').quantity,4);
c.mergeOrderLiveDocumentIntoState({...slower,stageRevision:4});
assert.equal(c.getOrderById('old').quantity,4);
c.applyOrderStageTransactionToState({...slower,stageRevision:4},'stale');
assert.equal(c.getOrderById('old').quantity,4);
c.mergeOrderLiveDocumentIntoState(edited);
assert.equal(c.getOrderById('old').orderEditOperationId,'edit-D');
const delayed={...edited,quantity:1,orderEditOperationId:'unseen',statusUpdatedAt:'2026-12-08T01:02:40Z'};
c.mergeOrderLiveDocumentIntoState(delayed);
assert.equal(c.getOrderById('old').quantity,4);
c.mergeOrderLiveDocumentIntoState(edited);
assert.equal(c.getOrderById('old').orderEditOperationId,'edit-D');
const newest={...edited,quantity:7,orderEditOperationId:'edit-G'},middle={...edited,quantity:5,orderEditOperationId:'edit-E'};
c.mergeOrderLiveDocumentIntoState({order:newest,orderUpdatedAtServer:stamp(7)});
c.mergeOrderLiveDocumentIntoState({order:middle,orderUpdatedAtServer:stamp(5)});
assert.equal(c.getOrderById('old').quantity,7);
c.mergeOrderLiveDocumentIntoState(middle);
assert.equal(c.getOrderById('old').quantity,7);
c.mergeOrderLiveDocumentIntoState({order:newest,orderUpdatedAtServer:stamp(7)});
assert.equal(c.getOrderById('old').quantity,7);
const reopenBase={...original,productionCycle:2,statusRevision:4,stageRevision:6,workStage:'MEASURE_WAITING',reopenedAt:'2026-12-08T01:05:00Z',statusUpdatedAt:'2026-12-08T01:05:00Z',quantity:1};
c.state.orders=[reopenBase];
const progressed={...reopenBase,workStage:'PRODUCTION_WAITING',quantity:5,stageRevision:7,orderEditOperationId:'edit-after-reopen',editedAt:'2026-12-08T01:03:00Z',statusUpdatedAt:'2026-12-08T01:03:00Z'};
assert(c.getOrderLiveQueueTimestamp(reopenBase)>c.getOrderLiveQueueTimestamp(progressed));
c.mergeOrderLiveDocumentIntoState({order:progressed,orderUpdatedAtServer:stamp(10)});
assert.equal(c.getOrderById('old').stageRevision,7);
assert.equal(c.getOrderById('old').quantity,5);
c.mergeOrderLiveDocumentIntoState({order:{...progressed,quantity:3,orderEditOperationId:'late',statusUpdatedAt:reopenBase.statusUpdatedAt},orderUpdatedAtServer:stamp(9)});
assert.equal(c.getOrderById('old').quantity,5);
pass('first committed measurement snapshot with an edit after reopen wins over a fast local clock');
pass('out-of-order intermediate edits cannot suppress a clean server correction');
pass('newer content survives an old stage ACK and an older snapshot with identical lifecycle timestamps');}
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
  for(let i=0;i<3;i++){
    await c.receive(h.snapshot([],{fromCache:false,hasPendingWrites:true}));
    await h.receive([]);await flush();
  }
  assert.equal(checks.length,3,'unrelated write acknowledgments cannot restart an exhausted check');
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
  {
    const cap=pipeline(),seen=[];
    cap.c.resolveAmbiguousRemovedLiveOrderDocument=async(_doc,id)=>{seen.push(id);return true};
    await cap.receive([cap.row('old')]);
    const full=cap.snapshot([]);full.size=cap.c.LIVE_OPEN_ORDER_QUERY_LIMIT;
    await cap.c.receive(full);assert.equal(seen.length,0);
    await cap.receive([]);await flush();assert.deepEqual(seen,['old']);
    pass('incremental transition from limited to complete reconciles prior members');
  }
  {
    const h=pipeline(),c=h.c,timers=new Map();let reads=0;
    c.navigator={onLine:true};
    c.setTimeout=(fn,ms)=>{timers.set(fn,ms);return fn};c.clearTimeout=fn=>timers.delete(fn);
    c.resolveAmbiguousRemovedLiveOrderDocument=async()=>++reads===4;
    await h.receive([h.row('old')]);
    await c.receive(h.snapshot([],{fromCache:true,hasPendingWrites:false}));
    await h.receive([]);await flush();
    for(let i=0;i<2;i++){const next=timers.keys().next().value;timers.delete(next);next();await flush()}
    assert.equal(reads,3);assert.equal(timers.size,1);
    c.navigator.onLine=false;
    await c.receive(h.snapshot([],{fromCache:true,hasPendingWrites:true}));
    const next=timers.keys().next().value;timers.delete(next);next();await flush();
    assert.equal(timers.size,0);assert.equal(reads,3);
    c.navigator.onLine=true;
    await h.receive([]);await flush();assert.equal(reads,4);
    await h.receive([]);await flush();assert.equal(reads,4);assert.equal(timers.size,0);
    pass('cache transition with pending local writes recovers after an offline timer without online event');
  }
  {
    const h=pipeline(),c=h.c;let reads=0;
    c.resolveAmbiguousRemovedLiveOrderDocument=async(_doc,id,day,valid,terminal)=>{reads++;if(reads===1)terminal('open');return reads===2};
    await h.receive([h.row('old')]);
    await c.receive(h.snapshot([],{fromCache:true,hasPendingWrites:false}));await h.receive([]);await flush();
    assert.equal(reads,1);
    await c.receive(h.snapshot([h.row('old')],{fromCache:false,hasPendingWrites:true}));await flush();
    assert.equal(reads,1);await h.receive([]);await flush();assert.equal(reads,2);
    await h.receive([]);await flush();assert.equal(reads,2);
    pass('new absence after pending local presence needs one fresh server proof');
  }
  {
    const h=pipeline(),c=h.c,old=h.state.get('old');let guards=1,paint=0;
    Object.assign(old,{status:'PICKUP_DONE',workStage:'DONE',processedAt:'2026-12-23T10:00:00Z'});
    const order={...old,productionCycle:2,statusRevision:2,status:'PENDING',reopenedAt:'2026-12-23T09:59:00Z',processedAt:'',workStage:'PRODUCTION_WAITING'};
    Object.assign(c,{getNormalizedOrderStatus:o=>o.status,getReadyDeliverySession:()=>1,getCurrentActorLabel:()=>'',orderNeedsMeasurement:()=>false,
      render:()=>paint++,showMessage:()=>{},forgetClosedOrderLiveGuard:()=>guards--,safeJsonClone:o=>({...o})});
    c.window.HaetsalLiveOrderDocs={reopenOrder:async()=>({ok:true,status:'already-open',order})};
    vm.runInContext(fn('handleReopenCompletedOrder'),c);await c.handleReopenCompletedOrder('old');
    assert.equal(old.productionCycle,2);assert.equal(old.processedAt,'');assert.equal(guards,0);assert.equal(paint,1);
    old.memo='new';await c.handleReopenCompletedOrder('old');assert.equal(old.memo,'new');assert.equal(paint,1);
    let audits=0,saves=0;
    Object.assign(c,{addAuditLog:key=>{assert.equal(key,'ORDER_REOPENED');audits++},getOrderTotalQuantity:()=>1,saveData:()=>saves++});
    c.window.HaetsalLiveOrderDocs.reopenOrder=async()=>({ok:true,status:'reopened',order});
    old.stageRevision=3;old.workStage='DELIVERY_WAITING';
    await c.handleReopenCompletedOrder('old');
    assert.equal(audits,1);assert.equal(saves,1);assert.equal(old.stageRevision,3);
    assert.equal(old.workStage,'DELIVERY_WAITING');assert.equal(old.memo,'new');
    pass('concurrent verified reopen adopts a newer cycle despite skew and leaves no old guard');
  }
  for(const pending of [false,true,'cache']){
    const h=pipeline(),c=h.c,wait=deferred();let reads=0,isCurrent;
    c.resolveAmbiguousRemovedLiveOrderDocument=async(_doc,id,day,valid,terminal)=>{
      if(++reads!==1)return true;
      isCurrent=valid;await wait.promise;if(valid())terminal('open');return false;
    };
    await h.receive([h.row('old')]);
    await c.receive(h.snapshot([],{fromCache:true,hasPendingWrites:false}));await h.receive([]);await flush();
    assert.equal(reads,1);assert(isCurrent());
    if(pending)await c.receive(h.snapshot([h.row('old')],{fromCache:pending==='cache',hasPendingWrites:true}));
    else{await c.receive(h.snapshot([],{fromCache:true,hasPendingWrites:false}));await h.receive([]);}
    assert(!isCurrent());wait.resolve();await flush();
    if(pending){assert.equal(reads,1);await h.receive([]);await flush();}
    assert.equal(reads,2);await h.receive([]);await flush();assert.equal(reads,2);
  }
  {
    const h=pipeline(),c=h.c,first=deferred(),second=deferred();let calls=0;
    c.resolveAmbiguousRemovedLiveOrderDocument=async(_doc,id,day,valid)=>{
      const i=++calls;await (i===1?first:second).promise;return valid();
    };
    const gap=async()=>{await c.receive(h.snapshot([],{fromCache:true,hasPendingWrites:false}));await h.receive([]);await flush()};
    await h.receive([h.row('old')]);await gap();await gap();first.resolve();await flush();
    for(let i=0;i<10;i++)await gap();
    second.resolve();await flush();assert.equal(calls,2);
  }
  pass('a new membership proof fences a still-pending removal read');
  {
    const h=pipeline(),c=h.c;let reads=0;
    c.resolveAmbiguousRemovedLiveOrderDocument=async(_doc,id,day,valid,terminal)=>{if(++reads===1)terminal('open');return reads===2};
    await h.receive([h.row('old')]);
    await c.receive(h.snapshot([],{fromCache:true,hasPendingWrites:false}));await h.receive([]);await flush();
    await c.receive(h.snapshot([],{fromCache:false,hasPendingWrites:true}));await h.receive([]);await flush();
    assert.equal(reads,1);
    await c.receive(h.snapshot([]),true);await flush();assert.equal(reads,2);
    await c.receive(h.snapshot([]),true);await flush();assert.equal(reads,2);
    pass('independent server confirmation rechecks a terminal open result once, unlike a write ACK');
  }
  {
    const h=pipeline(),c=h.c,old=h.state.get('old');
    const guard={old:{status:'PICKUP_DONE',statusTime:2000}};
    Object.assign(old,{status:'PICKUP_DONE',workStage:'DONE',completionCommitted:true});
    Object.assign(c,{state:{orders:[old]},orderArchiveBlockedOrderIds:new Set(),getArchivedOrderMark:()=>false,
      isOrderClosedStatus:o=>o.status==='PICKUP_DONE',getNormalizedOrderStatus:o=>o.status,
      getOrderLiveQueueTimestamp:()=>2000,readClosedOrderLiveGuardMap:()=>guard,forgetClosedOrderLiveGuard:()=>delete guard.old,
      isDetachedCarryoverOrder:()=>false,shouldRejectOpenOrderByRevivedGuard:()=>false,hasCompletedProductionTraceWithoutReopen:()=>false,
      hasExplicitReopenAfterClosedLiveGuard:()=>false,safeJsonClone:o=>({...o}),orderTimestamp:()=>0});
    vm.runInContext(['isServerSafeOpenOrder','isVerifiedNextReopen','shouldRejectOpenOrderByClosedLiveGuard','mergeOrderLiveDocumentIntoState'].map(fn).join('\n'),c);
    const row={...h.row('old','PRODUCTION_WAITING',2,2),reopenedAt:'2026-12-23T01:00:00Z',productionCycle:2};
    assert(!c.isServerSafeOpenOrder({...row}));
    assert(!c.isServerSafeOpenOrder({...row,productionCycle:1},true));
    c.orderArchiveBlockedOrderIds.add('old');assert(!c.isServerSafeOpenOrder(row,true));
    c.orderArchiveBlockedOrderIds.clear();guard.old.statusTime=2500;assert(!c.isServerSafeOpenOrder(row,true));
    guard.old.statusTime=2000;assert(c.isServerSafeOpenOrder(row,true));
    assert.equal(c.mergeOrderLiveDocumentIntoState(row).updated,1);
    assert(!guard.old);assert.equal(c.state.orders[0].productionCycle,2);
    pass('only a verified next cycle with matching previous closure can reconcile skew, never an archive');
  }
  for(const reason of ['auth','blocked']){
    const h=pipeline(),c=h.c;let reads=0;
    h.scope.removalAuthProof=1;
    c.resolveAmbiguousRemovedLiveOrderDocument=async(_doc,id,day,valid,terminal)=>{reads++;if(reads===1)terminal(reason);return reads===2};
    await h.receive([h.row('old')]);
    await c.receive(h.snapshot([],{fromCache:true,hasPendingWrites:false}));await h.receive([]);await flush();
    h.scope.resumeRemovals();await flush();assert.equal(reads,1);
    h.scope.removalAuthProof=2;
    h.scope.resumeRemovals();await flush();assert.equal(reads,reason==='auth'?2:1);
    h.scope.resumeRemovals();await flush();assert.equal(reads,reason==='auth'?2:1);
  }
  pass('new authentication proof re-arms expired reads but never a denied removal');
  const hidden=[],ctx={window:{OrderModule:{hideCurrentDayLiveOrderId:(_day,id)=>hidden.push(id)}},
    getOrderStatisticsScope:()=>null,doc:()=>null,liveOrderCollectionRef:null};
  vm.createContext(ctx);
  vm.runInContext(fn('resolveAmbiguousRemovedLiveOrderDocument'),ctx);
  for(const metadata of [undefined,{fromCache:true,hasPendingWrites:false},{fromCache:false,hasPendingWrites:true},{fromCache:false,hasPendingWrites:false}]){
    const confirmed=metadata?.fromCache===false&&metadata?.hasPendingWrites===false;
    ctx.getDocFromServer=async()=>({metadata,exists:()=>false});
    assert.equal(await ctx.resolveAmbiguousRemovedLiveOrderDocument('live_order_old','old','day',()=>true),confirmed);
  }
  assert.equal(await ctx.resolveAmbiguousRemovedLiveOrderDocument('live_order_old','old','day',()=>true,null,()=>false),false);
  ctx.window.OrderModule.isOrderForBusinessDate=()=>false;
  ctx.isClosedLiveOrderPayload=()=>false;
  ctx.getDocFromServer=async()=>({metadata:{fromCache:false,hasPendingWrites:false},exists:()=>true,data:()=>({data:{order:{id:'old'}}})});
  assert.equal(await ctx.resolveAmbiguousRemovedLiveOrderDocument('live_order_old','old','day',()=>true,null,()=>false),false);
  assert.deepEqual(hidden,['old']);
  pass('only confirmed server absence can hide an order');
  pass('failed removal verification retries on replay, with no duplicate read while pending or after success');
}
async function quietRemoval(){
  {
    const h=pipeline();
    await h.receive([h.row('old')]);
    await h.c.receive(h.snapshot([],{fromCache:true,hasPendingWrites:false}));
    const fresh=h.snapshot([h.row('old'),h.row('confirmed','PRODUCTION_WAITING',1)]);
    fresh.docChanges=()=>[];
    await h.c.receive(fresh,true);await flush();
    assert(h.state.has('confirmed'));
    h.c.window.OrderModule.state.orders=fresh.docs.map(doc=>({...doc.data().data.order}));
    h.c.window.OrderModule.state.orders[0].updatedAtServerIso="2026-12-23T01:00:00Z";
    const calls=h.batchSizes.length;
    await h.c.receive(fresh,true);await flush();assert.equal(h.batchSizes.length,calls);
    pass('a second listener uses its own full confirmation baseline');
  }
  {
    const h=pipeline(),c=h.c,timers=new Map();
    c.setTimeout=(fn,ms)=>{timers.set(fn,ms);return fn};c.clearTimeout=fn=>timers.delete(fn);
    c.resolveAmbiguousRemovedLiveOrderDocument=async()=>false;
    await h.receive([h.row('old')]);
    await c.receive(h.snapshot([],{fromCache:true,hasPendingWrites:false}));await h.receive([]);await flush();
    for(let i=0;i<3;i++){const next=timers.keys().next().value;timers.delete(next);next();await flush()}
    h.scope.resumeRemovals();await flush();assert.equal([...timers.values()][0],60000);
    h.scope.resumeRemovals();await flush();assert.equal(timers.size,1);assert([...timers.values()][0]<=30000);
    pass('a wake shortens a later backoff while keeping the cooldown');
  }
  const h=pipeline(),c=h.c;
  const timers=new Map();let n=0;
  c.setTimeout=(fn,ms)=>{timers.set(fn,ms);return fn;};
  c.clearTimeout=fn=>timers.delete(fn);
  c.window.HaetsalOrderLiveQueue.canApplyLifecycleResult=c.canApplyOrderLifecycleResult;
  c.resolveAmbiguousRemovedLiveOrderDocument=async(_ref,id,date,valid)=>{assert(valid());n++;return n===4;};
  await h.receive([h.row('old')]);
  await c.receive(h.snapshot([],{fromCache:true,hasPendingWrites:false}));
  await h.receive([]);await flush();
  for(let i=0;i<6 && timers.size;i++){const next=timers.keys().next().value;timers.delete(next);next();await flush();}
  assert.equal(n,4,'one failed read must not wait indefinitely for an unrelated order');
  assert.equal(timers.size,0);
  const newer=pipeline();
  let reads=0;
  newer.c.window.HaetsalOrderLiveQueue.canApplyLifecycleResult=newer.c.canApplyOrderLifecycleResult;
  let hidden=0;
  Object.assign(newer.c,{getOrderStatisticsScope:()=>null,liveOrderCollectionRef:{},doc:()=>null,
    getDocFromServer:async()=>{reads++;return {metadata:{fromCache:false,hasPendingWrites:false},exists:()=>false}}});
  newer.c.window.OrderModule.hideCurrentDayLiveOrderId=()=>hidden++;
  vm.runInContext(fn('resolveAmbiguousRemovedLiveOrderDocument'),newer.c);
  await newer.receive([newer.row('old')]);
  newer.state.get('old').statusRevision=2;
  await newer.c.receive(newer.snapshot([],{fromCache:true,hasPendingWrites:false}));
  await newer.receive([]);await flush();
  await newer.receive([]);newer.scope.resumeRemovals();await flush();
  assert.equal(hidden,0);assert.equal(reads,1);
  pass('older membership row still triggers a current read but cannot hide newer local work');
  pass('removed row reconciles after transient failures on a quiet queue and stops');
}
async function quietAfterExhaustion(){
  for(const stale of [false,true]){
    const h=pipeline(),c=h.c,timers=new Map();
    let n=0,online=false;
    c.setTimeout=(fn,ms)=>{timers.set(fn,ms);return fn};
    c.clearTimeout=fn=>timers.delete(fn);
    c.window.HaetsalOrderLiveQueue.canApplyLifecycleResult=c.canApplyOrderLifecycleResult;
    c.resolveAmbiguousRemovedLiveOrderDocument=async(_doc,id,day,valid)=>{assert(valid());n++;return online};
    await h.receive([h.row('old')]);
    await c.receive(h.snapshot([],{fromCache:true,hasPendingWrites:false}));
    await h.receive([]);await flush();
    for(let i=0;i<10 && timers.size;i++){const next=timers.keys().next().value;timers.delete(next);next();await flush()}
    assert.equal(n,7);assert.equal(timers.size,0);
    h.scope.resumeRemovals();
    if(!stale) h.scope.resumeRemovals();
    await flush();assert.equal(n,8);assert.equal(timers.size,stale?0:1);
    online=true;
    if(stale)h.owner(false);
    h.scope.resumeRemovals();h.scope.resumeRemovals();await flush();
    assert.equal(n,8);assert.equal(timers.size,stale?0:1);
    if(!stale){const wake=timers.keys().next().value;timers.delete(wake);wake();await flush();assert.equal(n,9)}
    assert.equal(timers.size,0);
  }
  {
    const h=pipeline(),c=h.c,timers=new Map();let attempts=0;
    c.setTimeout=(fn,ms)=>{timers.set(fn,ms);return fn};c.clearTimeout=fn=>timers.delete(fn);
    c.resolveAmbiguousRemovedLiveOrderDocument=async(_doc,id,day,valid,terminal)=>{
      attempts++;if(attempts===1)terminal();return attempts===3;
    };
    await h.receive([h.row('old')]);
    for(let n=0;n<2;n++){
      await c.receive(h.snapshot([],{fromCache:true,hasPendingWrites:false}));
      await h.receive([]);await flush();assert.equal(timers.size,n);
    }
    timers.keys().next().value();await flush();assert.equal(attempts,3);
  }
  pass('bounded retry exhaustion, recovery without another order, released owner discarded');
}
async function productionEvidence(){
  const c={};
  vm.createContext(c);
  vm.runInContext(fn('hasConfirmedDeliveryProductionCompletion'),c);
  const r={stage:'PRODUCTION',productionCycle:1,completedAt:'2026-12-23T01:23:40Z'};
  const row={deliveryType:'DELIVERY',workStage:'DELIVERY_WAITING',productionCycle:1,stageCompletions:[]};
  assert(!c.hasConfirmedDeliveryProductionCompletion(row));
  row.stageCompletions.push(r);
  assert(!c.hasConfirmedDeliveryProductionCompletion(row));
  assert(c.hasConfirmedDeliveryProductionCompletion({...row,productionCompleted:true}));
  assert(c.hasConfirmedDeliveryProductionCompletion({...row,productionCompletedAt:r.completedAt}));
  pass('history alone cannot hide the repair path required for delivery completion');
}
async function staleReopen(){
  let current={id:'x',productionCycle:1,statusRevision:2,stageRevision:3,status:'DELIVERY_DONE'};
  let count=0,session='a';
  const c={getOrderById:()=>current,getNormalizedOrderStatus:o=>o.status,
    canApplyOrderLifecycleResult:()=>true,isOrderClosedStatus:()=>true,getReadyDeliverySession:()=>session,
    normalizeOrderProductionCycle:Number,normalizeOrderStatusRevision:Number,normalizeOrderStageRevision:Number,
    getCurrentActorLabel:()=>'',orderNeedsMeasurement:()=>false,showMessage(){},
    receiveOrderLiveDocuments:rows=>{current=rows[0];count++},
    window:{HaetsalLiveOrderDocs:{reopenOrder:async()=>({status:'stale-cycle',order:{...current,productionCycle:2,statusRevision:4,stageRevision:6}})}}};
  vm.createContext(c);vm.runInContext(fn('handleReopenCompletedOrder'),c);
  await c.handleReopenCompletedOrder('x');assert.equal(current.productionCycle,2);assert.equal(count,1);
  const pending=c.handleReopenCompletedOrder('x');session='b';await pending;assert.equal(count,1);
  c.window.HaetsalLiveOrderDocs.reopenOrder=async()=>({status:'cancelled',order:{...current,productionCycle:3,statusRevision:6,status:'CANCELLED'}});
  await c.handleReopenCompletedOrder('x');assert.equal(count,2);assert.equal(current.status,'CANCELLED');
  pass('authoritative later terminal cycle reconciles without automatically reopening it');

}
const timeout=setTimeout(()=>{throw Error('Source regression did not settle');},10000);
(async()=>{await measure();await mixed();await safety();await removalReplay();if(!baseline){await quietRemoval();await quietAfterExhaustion();await productionEvidence();await staleReopen();}await verifiedRowDuringPendingWrite();await lateStageResult();await lateContentResult();console.log(JSON.stringify({scope:'actual source functions with synthetic dependencies; not SDK/device evidence',baseline,tests:results.length,results},null,2));})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>clearTimeout(timeout));
