'use strict';
const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const source=fs.readFileSync(process.argv[2]||'index.html','utf8').replace(/\r\n/g,'\n');
const baseline=process.argv.includes('--baseline'),results=[];
function fn(name){const m=new RegExp('^( *)((?:async )?function '+name+'\\([^\\n]*)','m').exec(source);assert(m,name);const end=source.indexOf('\n'+m[1]+'}',m.index);assert(end>m.index,name);return source.slice(m.index,end+m[1].length+2);}
const clone=x=>JSON.parse(JSON.stringify(x)),cycle=x=>Math.max(1,Number(x)||1),pass=name=>results.push({name,status:baseline?'REPRODUCED_BASELINE':'PASS_SOURCE_MODEL'});
const day='2026-12-08',at='2026-12-08T15:01:00.000Z';
function context(extra={}){const c={Date,Intl,Map,Set,Array,Number,String,Object,Promise,console,normalizeOrderProductionCycle:cycle,normalizeLifecycleCycle:cycle,
 getTimestampMs:x=>Date.parse(x)||0,toOrderDate:x=>{const d=new Date(x);return x&&Number.isFinite(+d)?d:null;},getFirstOrderTimeValue:(o,keys)=>keys.map(k=>o[k]).find(Boolean)||'',
 getOrderBusinessDateKey:o=>o.businessDate,getNormalizedOrderStatus:o=>typeof o==='string'?o:o.status,isOrderClosedStatus:o=>['PICKUP_DONE','DELIVERY_DONE','CANCELLED'].includes(o.status),
 escapeHtml:s=>String(s).replaceAll('<','&lt;'),formatDateTime:x=>new Date(x).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'}),...extra};return vm.createContext(c);}
function stages(){
 const base={id:'A',businessDate:day,status:'PENDING',productionCycle:1,quantity:2},measure={...base,workStage:'PRODUCTION_WAITING',stageCompletions:[{productionCycle:1,stage:'MEASURE',completedAt:at}]},delivery={...base,id:'B',deliveryType:'DELIVERY',workStage:'DELIVERY_WAITING',productionCompleted:true,productionCompletedAt:at},pickup={...base,id:'C',status:'PICKUP_DONE',processedAt:at},done={...base,id:'D',status:'DELIVERY_DONE',processedAt:at},cancel={...base,id:'E',status:'CANCELLED',cancelledAt:at};
 const c=context({dashboardOrders:[measure,delivery,pickup,done,cancel],state:{completedFilterDate:day},getOrderProcessedTimestamp:o=>o.processedAt||o.cancelledAt,getOrderBusinessTimestamp:()=>at});
 const start=source.indexOf('      const currentCompletedOrders =',source.indexOf('    function renderDashboardView(')),end=source.indexOf('      const archivedCompletedOrders =',start);assert(start>0&&end>start);
 if(!baseline)vm.runInContext(['toOrderDate','getCompletedHistoryTimeValue','isCompletedHistoryCurrentCycle','getConfirmedOrderStageCompletions','getCompletedHistoryOrders','renderCompletedHistoryStages','mergeCurrentAndArchivedCompletedOrders'].map(fn).join('\n'),c);
 vm.runInContext(source.slice(start,end)+'\nthis.actualRows=currentCompletedOrders;',c);
 assert.equal(c.actualRows.length,baseline?3:5);pass('actual dashboard selection excludes intermediate confirmations before patch and includes them after');
 if(baseline)return;
 const all={...done,id:'all',stageCompletions:['MEASURE','PRODUCTION','DELIVERY'].map(stage=>({productionCycle:1,stage,completedAt:at}))};
 const rows=c.getCompletedHistoryOrders([all],day);assert.equal(rows.length,1);assert.equal(rows[0].historyStages.length,3);assert.equal(rows[0].quantity,2);assert.equal(c.getCompletedHistoryOrders([base],day).length,0);
 pass('three confirmed stages remain one order/cycle, no history for untouched non-measured order');
 const reopened={...all,status:'PENDING',productionCycle:2,reopenedAt:'2026-12-08T16:00:00Z',productionCompleted:true,productionCompletedAt:at};
 let r=c.getCompletedHistoryOrders([reopened],day);assert.equal(r.length,1);assert.equal(r[0].historyCycle,1);
 reopened.stageCompletions.push({productionCycle:2,stage:'MEASURE',completedAt:'2026-12-08T16:01:00Z'});r=c.getCompletedHistoryOrders([reopened],day);assert.equal(r.length,2);assert.equal(r.find(x=>x.historyCycle===2).historyStages.length,1);
 const archived=c.getCompletedHistoryOrders([all],day);assert.equal(c.mergeCurrentAndArchivedCompletedOrders(r,archived).length,2);pass('reopened cycle retains proven earlier stages without copying old production fields to new cycle');
 const legacy={...base,id:'legacy',status:'PICKUP_DONE',timestamp:at};r=c.getCompletedHistoryOrders([legacy],day);assert.equal(r[0].historyStages.length,1);assert.equal(r[0].historyStages[0].stage,'PRODUCTION');assert.equal(r[0].historyStages[0].completedAt,'');assert(c.renderCompletedHistoryStages(r[0]).includes('처리 시각 미확인'));
 assert.equal(c.getCompletedHistoryOrders([measure],'2026-12-09').length,0);assert(c.renderCompletedHistoryStages(c.getCompletedHistoryOrders([measure],day)[0]).includes('계량완료'));pass('receipt date remains distinct from Seoul processing date; legacy measuring/timestamps are not invented');
 vm.runInContext(fn('appendOrderStageCompletion'),c);
 const first={...base,quantity:1,items:[{menuName:'A',quantity:1}]};
 const next={...first,productionCycle:2,quantity:3,items:[{menuName:'B',quantity:3}],stageCompletions:c.appendOrderStageCompletion(first,'PRODUCTION',at,'synthetic')};
 const past=c.getCompletedHistoryOrders([next],day)[0];assert.equal(past.quantity,1);assert.equal(past.items[0].menuName,'A');
 assert.equal(c.getCompletedHistoryOrders([reopened],day).find(x=>x.historyCycle===1).historyContentUnavailable,true);pass('past cycle uses confirmed item snapshot; missing past content is not copied from the current cycle');
 const known=c.getCompletedHistoryOrders([{...pickup,productionCycle:2}],day),unknown=c.getCompletedHistoryOrders([{...pickup,productionCycle:undefined}],day);
 assert.equal(unknown[0].historyCycle,null);assert.equal(c.mergeCurrentAndArchivedCompletedOrders(known,unknown).length,1);assert.equal(c.mergeCurrentAndArchivedCompletedOrders([],unknown.concat(known)).length,1);pass('cycle-less legacy compact copy does not create a fake first cycle beside a detailed later cycle');
 assert(c.isCompletedHistoryCurrentCycle(unknown[0]));assert(!c.isCompletedHistoryCurrentCycle(past));pass('unknown legacy live cycle keeps existing actions; positively identified past cycle does not');
 const typed={...base,status:'CANCELLED',quantity:3,cancelledAtServer:{seconds:Date.parse('2026-12-08T16:00:00Z')/1000,nanoseconds:0},stageCompletions:[{productionCycle:1,stage:'MEASURE',completedAt:at,orderSnapshot:{quantity:1}}]};
 const selected=c.getCompletedHistoryOrders([typed],day)[0];assert.equal(selected.quantity,3);assert.equal(c.getCompletedHistoryTimeValue(selected.historyTimestamp),Date.parse('2026-12-08T16:00:00Z'));pass('Firestore Timestamp cancellation sorts after earlier ISO measurement and keeps latest content');
 const skew={...delivery,quantity:3,stageCompletions:[{productionCycle:1,stage:'MEASURE',completedAt:'2026-12-09T20:00:00Z',orderSnapshot:{quantity:1}},{productionCycle:1,stage:'PRODUCTION',completedAt:at,orderSnapshot:{quantity:3}}]};
 assert.equal(c.getCompletedHistoryOrders([skew],day)[0].quantity,3);assert.equal(c.getCompletedHistoryOrders([{...reopened,stageCompletions:[],productionCompletedAt:'2026-12-10T00:00:00Z'}],day).length,0);pass('workflow progress wins over clock skew and old production fields cannot prove a reopened cycle');
 const produced={...first,deliveryType:'DELIVERY',stageCompletions:c.appendOrderStageCompletion(first,'PRODUCTION',at,'synthetic')};const edited={...produced,deliveryType:'PICKUP',quantity:3,items:[{menuName:'B',quantity:3}]};
 const terminal=c.appendOrderStageCompletion(edited,'PRODUCTION',at,'synthetic');assert.equal(terminal.length,1);assert.equal(terminal[0].orderSnapshot.quantity,3);assert.equal(terminal[0].orderSnapshot.deliveryType,'PICKUP');assert.equal(produced.stageCompletions[0].orderSnapshot.quantity,1);pass('new final pickup confirmation replaces prior produced-delivery details without duplicating the phase');
 const measuredAgain={...edited,stageCompletions:[...terminal,{productionCycle:1,stage:'DELIVERY',completedAt:'2026-12-10T00:00:00Z',orderSnapshot:{quantity:1}}]};measuredAgain.stageCompletions=c.appendOrderStageCompletion(measuredAgain,'MEASURE',at,'new actor');const repeated=c.getCompletedHistoryOrders([measuredAgain],day)[0];assert.equal(repeated.historyStages[repeated.historyStages.length-1].stage,'MEASURE');assert.equal(repeated.quantity,3);pass('genuine repeated measuring after reset becomes the latest confirmed content regardless of clock skew');
 const newlyMeasured=c.getCompletedHistoryOrders([{...base,productionCycle:2,stageCompletions:[{productionCycle:2,stage:'MEASURE',completedAt:at}]}],day);assert.equal(c.mergeCurrentAndArchivedCompletedOrders(newlyMeasured,unknown).length,2);pass('new-cycle measurement cannot erase an unproven old archived completion');
 const delivered={...delivery,status:'DELIVERY_DONE',quantity:3,processedAt:at,processedAtServer:{seconds:Date.parse(at)/1000,nanoseconds:0},stageCompletions:[{productionCycle:1,stage:'DELIVERY',completedAt:'2026-12-09T20:00:00Z',orderSnapshot:{quantity:1}}]};
 const rendered=c.getCompletedHistoryOrders([delivered],day)[0];assert.equal(rendered.historyStages[rendered.historyStages.length-1].stage,'DELIVERY');assert.equal(c.getCompletedHistoryTimeValue(rendered.historyTimestamp),Date.parse(at));assert.equal(rendered.quantity,3);assert.equal(delivered.stageCompletions[0].completedAt,'2026-12-09T20:00:00Z');pass('terminal receipt stays last, uses server clock, and preserves canonical final content plus original receipt');
 const compact={...base,id:'compact-cancel',status:'CANCELLED',productionCycle:undefined,isArchivedCompletedView:true,isEmergencyCompactOrder:true,timestamp:'2026-12-08T00:00:00Z',processedAt:at,completedAt:at};const compactRows=c.getCompletedHistoryOrders([compact],day);assert.equal(compactRows[0].historyTimestamp,at);
 const detailedRows=c.getCompletedHistoryOrders([{...compact,productionCycle:2,isArchivedCompletedView:false,isEmergencyCompactOrder:false,cancelledAt:at}],day);assert.equal(c.mergeCurrentAndArchivedCompletedOrders(detailedRows,compactRows).length,1);assert.equal(c.getCompletedHistoryOrders([{...compact,timestamp:at}],day)[0].historyTimestamp,'');pass('compact cancellation uses preserved processing clock, excludes receipt fallback, and deduplicates matching detailed history');
}
async function archives(){
 const c=context({firebaseReadyPromise:Promise.resolve(),ORDER_ARCHIVE_CLOUD_READY_TIMEOUT_MS:10,runArchiveCloudPromiseWithTimeout:p=>p,getArchiveNextDateString:()=> '2026-12-09',getKoreaBusinessDateUtcRange:()=>({startIso:'2026-12-07T15:00:00.000Z',endIso:'2026-12-08T15:00:00.000Z'}),
 window:{HaetsalAdminAuth:{isVerified:()=>true}},completedOrderCollectionRef:{},combinedAppCollectionRef:{},query:(...x)=>x,where:(...x)=>x,getDocsFromServer:async()=>({forEach(){}}),clearFirestoreQuotaExceeded(){},markFirestoreQuotaExceeded(){},readCompletedOrderPayloadsFromLiveOrdersByDate:async()=>({count:0,errors:[{queryIndex:1,message:'first failed'},{queryIndex:2,message:'second failed'}]})});
 vm.runInContext(fn('readCompletedOrderPayloadsByDate'),c);let result=await c.readCompletedOrderPayloadsByDate(day);assert.equal(result.partial,!baseline);assert.equal(result.errors.length,baseline?0:2);pass('two failed live-recovery queries must propagate instead of normal empty success');
 if(baseline)return;
 c.readCompletedOrderPayloadsFromLiveOrdersByDate=async()=>{throw Error('unavailable');};result=await c.readCompletedOrderPayloadsByDate(day);assert(result.partial);assert(result.errors.some(x=>x.message.includes('unavailable')));pass('thrown auxiliary query error also remains a failed/partial result');
 const state={completedFilterDate:day,archivedCompletedOrdersByDate:{[day]:[{id:'kept'}]},archivedCompletedOrdersStatusByDate:{}};
 const u=context({state,getTodayString:()=>day,isAdminUserSearchActiveForRemoteRender:()=>false,render(){},normalizeArchivedCompletedPayloadToOrder:x=>x,window:{HaetsalCompletedOrderDocs:{readByDate:async()=>({payloads:[],partial:true,errors:[{message:'denied'}]})}}});
 vm.runInContext(fn('loadArchivedCompletedOrdersForDate'),u);let rows=await u.loadArchivedCompletedOrdersForDate(day);assert.equal(rows[0].id,'kept');assert.equal(state.archivedCompletedOrdersStatusByDate[day].state,'partial');
 u.window.HaetsalCompletedOrderDocs.readByDate=async()=>{throw Error('offline');};rows=await u.loadArchivedCompletedOrdersForDate(day);assert.equal(rows[0].id,'kept');assert.equal(state.archivedCompletedOrdersStatusByDate[day].state,'partial');
 state.archivedCompletedOrdersByDate={};await u.loadArchivedCompletedOrdersForDate(day);assert.equal(state.archivedCompletedOrdersStatusByDate[day].state,'error');
 u.window.HaetsalCompletedOrderDocs.readByDate=async()=>({payloads:[],partial:false,errors:[]});await u.loadArchivedCompletedOrdersForDate(day);assert.equal(state.archivedCompletedOrdersStatusByDate[day].state,'loaded');pass('loading/error/partial preserve verified rows; only confirmed empty result is loaded zero');
}
async function transaction(){
 if(baseline)return;
 let order={id:'tx',businessDate:day,status:'PENDING',deliveryType:'PICKUP',productionCycle:2,workStage:'MEASURE_WAITING',stageRevision:1,statusRevision:3},writes=0;
 const ranks={MEASURE_WAITING:0,PRODUCTION_WAITING:1,DELIVERY_WAITING:2,DELIVERING:3,DONE:4};
 const c=context({firebaseReadyPromise:Promise.resolve(),normalizeLiveOrderWorkStage:x=>Object.hasOwn(ranks,x)?x:'',normalizeLiveOrderStatus:x=>x,normalizeLiveOrderStageRevision:x=>Number(x)||1,
 runTransaction:async(_db,run)=>run({get:async()=>({exists:()=>true,data:()=>({data:{...order,productionCycle:2,order}})}),set:(_ref,p)=>{writes++;order=clone(p.order);}}),db:{},getLiveOrderRef:id=>id,getPayloadData:x=>x.data,getOfficialLiveOrderFromData:x=>x.data.order,
 isLiveOrderDoneStatus:x=>['PICKUP_DONE','DELIVERY_DONE'].includes(x),isLiveOrderCompletionBlocked:()=>false,getFallbackLiveOrderWorkStage:o=>o.workStage||'PRODUCTION_WAITING',getLiveOrderStageRank:x=>ranks[x],getDeliveryRecordRef:id=>'delivery-'+id,
 getPreservedOfficialSequenceFields:()=>({}),normalizeLifecycleRevision:cycle,buildPayloadWithServerOrderTimes:x=>x});
 vm.runInContext(['toOrderDate','getCompletedHistoryTimeValue','isCompletedHistoryCurrentCycle','getConfirmedOrderStageCompletions','getCompletedHistoryOrders','getPreservedOpenLifecycleFields','appendOrderStageCompletion','updateLiveOrderStageByTransaction'].map(fn).join('\n'),c);
 let r=await c.updateLiveOrderStageByTransaction({orderId:'tx',productionCycle:1,expectedStage:'MEASURE_WAITING',targetStage:'PRODUCTION_WAITING',order:{...order,productionCycle:2}});assert.equal(r.status,'cycle-mismatch');assert.equal(writes,0);assert.equal(order.workStage,'MEASURE_WAITING');
 r=await c.updateLiveOrderStageByTransaction({orderId:'tx',productionCycle:2,expectedStage:'MEASURE_WAITING',targetStage:'PRODUCTION_WAITING',actor:'synthetic',order});assert.equal(r.status,'stage-updated');assert.equal(writes,1);assert.equal(order.stageCompletions.length,1);assert.equal(order.stageCompletions[0].productionCycle,2);assert.equal(order.stageCompletions[0].stage,'MEASURE');
 r=await c.updateLiveOrderStageByTransaction({orderId:'tx',productionCycle:2,expectedStage:'MEASURE_WAITING',targetStage:'PRODUCTION_WAITING',order});assert.equal(r.status,'already-stage');assert.equal(writes,1);pass('old-cycle retry cannot advance reopened order; same-cycle retry is idempotent');
 order={...order,deliveryType:'DELIVERY',workStage:'MEASURE_WAITING'};r=await c.updateLiveOrderStageByTransaction({orderId:'tx',productionCycle:2,baseStageRevision:order.stageRevision,expectedStage:'PRODUCTION_WAITING',targetStage:'DELIVERING',order});assert.equal(r.status,'stage-mismatch');assert.equal(writes,1);pass('unexpected source stage cannot be silently advanced');
 order={...order,stageRevision:4,quantity:3};r=await c.updateLiveOrderStageByTransaction({orderId:'tx',productionCycle:2,baseStageRevision:1,expectedStage:'MEASURE_WAITING',targetStage:'PRODUCTION_WAITING',order});assert.equal(r.status,'stage-revision-mismatch');assert.equal(writes,1);
 r=await c.updateLiveOrderStageByTransaction({orderId:'tx',productionCycle:2,baseStageRevision:4,expectedStage:'MEASURE_WAITING',targetStage:'PRODUCTION_WAITING',actor:'fresh intent',order});assert.equal(r.status,'stage-updated');assert.equal(writes,2);assert.equal(order.stageCompletions[0].orderSnapshot.quantity,3);pass('reset within the same cycle rejects old revision but accepts one fresh intent and refreshes its receipt');
 order={...order,workStage:'MEASURE_WAITING',stageRevision:6,stageCompletions:[]};delete order.productionCycle;
 r=await c.updateLiveOrderStageByTransaction({orderId:'tx',productionCycle:2,baseStageRevision:6,expectedStage:'MEASURE_WAITING',targetStage:'PRODUCTION_WAITING',order});assert.equal(r.status,'stage-updated');assert.equal(order.productionCycle,2);assert.equal(order.stageCompletions.length,1);assert.equal(order.stageCompletions[0].productionCycle,2);assert.equal(c.getCompletedHistoryOrders([order],day).length,1);pass('legacy nested-cycle omission uses the transaction-resolved outer cycle in both order and readable receipt, with the real preservation helper');
 assert(fn('completeLiveOrderByTransaction').includes('appendOrderStageCompletion({ ...liveOrder, productionCycle:liveCycle }'));pass('final completion passes the same resolved live cycle into its receipt builder');
 order={...order,deliveryType:'DELIVERY',stageRevision:8};delete order.workStage;
 r=await c.updateLiveOrderStageByTransaction({orderId:'tx',productionCycle:2,baseStageRevision:8,expectedStage:'MEASURE_WAITING',targetStage:'DELIVERY_WAITING',productionCompleted:true,order});assert.equal(r.status,'stage-updated');assert.equal(order.stageCompletions.at(-1).stage,'PRODUCTION');assert.equal(order.stageCompletions.at(-1).productionCycle,2);pass('legacy inferred stage does not falsely prove a changed source stage');
 const timestamp='2026-12-23T06:03:00.000Z';
 const record={orderId:'tx',status:'COMPLETED',completedAt:timestamp};
 c.normalizeDeliveryRecordCloudPayload=x=>x;c.buildPayload=x=>x;
 c.runTransaction=async(_db,run)=>run({get:async ref=>({exists:()=>true,data:()=>({data:ref==='delivery-tx'?record:{...order,order}})}),set:()=>{writes++}});
 for(const [when,slot,known,allowed] of [['0','0',true,false],[undefined,timestamp,true,false],[timestamp,at,true,false],[timestamp,timestamp,false,false],[timestamp,timestamp,true,true]]){
   record.completedAt=slot;
   order={id:'tx',businessDate:day,status:'PENDING',deliveryType:'DELIVERY',productionCycle:2,workStage:'PRODUCTION_WAITING',stageRevision:9,statusRevision:4,reopenedAt:at,
     stageCompletions:[{productionCycle:1,stage:'DELIVERY',confirmed:true,cycleKnown:known,originalRecordedAt:when,completedAt:timestamp}]};
   const before=writes;
   r=await c.updateLiveOrderStageByTransaction({orderId:'tx',productionCycle:2,baseStageRevision:9,expectedStage:'PRODUCTION_WAITING',targetStage:'DELIVERY_WAITING',productionCompleted:true,order});
   assert.equal(r.status,allowed?'stage-updated':'delivery-record-mismatch');assert.equal(writes-before,allowed?2:0);
   order={...order,productionCompleted:true,productionCompletedAt:at};
   const retry=()=>c.updateLiveOrderStageByTransaction({orderId:'tx',productionCycle:2,baseStageRevision:9,expectedStage:'PRODUCTION_WAITING',targetStage:'DELIVERY_WAITING',productionCompleted:true,order});
   assert.equal((await retry()).status,allowed?'stage-updated':'delivery-record-mismatch');
   order.stageCompletions.push({productionCycle:2,stage:'PRODUCTION',confirmed:true,completedAt:at});
   assert.equal((await retry()).status,'delivery-record-mismatch');assert.equal(writes-before,allowed?4:0);
   order.productionCompleted=false;order.productionCompletedAt='';
   assert.equal((await retry()).status,'delivery-record-mismatch');assert.equal(writes-before,allowed?4:0);
 }
 c.runTransaction=async(_db,run)=>run({get:async ref=>({exists:()=>ref==='delivery-tx',data:()=>({data:record})}),set:()=>{throw Error('unverified replacement')}});
 r=await c.updateLiveOrderStageByTransaction({orderId:'tx',productionCycle:2,baseStageRevision:9,expectedStage:'PRODUCTION_WAITING',targetStage:'DELIVERY_WAITING',productionCompleted:true,order});
 assert.equal(r.status,'delivery-record-mismatch');
 pass('reuse requires the exact atomic timestamp and a confirmed preceding delivery cycle');
}
async function historicalCaller(){
 if(baseline)return;
 let captured;const row={orderId:'historical',order:{id:'historical',deliveryType:'DELIVERY'},actual:{businessDate:'2026-08-21',productionCycle:2,stageRevision:4},decision:{kind:'READY',selectable:true,requiresDeliveryPreparation:true}};
 const c=context({window:{HaetsalHistoricalCompletion:{readOne:async()=>row},HaetsalLiveOrderDocs:{updateStage:async req=>{captured=req;return {ok:false,status:'capture-only-no-write'};}}},historicalCompletionAllowedOrderIds:new Set(['historical']),withHistoricalCompletionDecision:x=>x,HISTORICAL_COMPLETION_TARGET_DATE:'2026-08-21',safeJsonClone:clone,getCurrentActorLabel:()=> 'synthetic'});
 vm.runInContext(fn('executeOneHistoricalCompletion'),c);const r=await c.executeOneHistoricalCompletion(row);assert.equal(r.state,'BLOCKED');assert.equal(captured.productionCycle,2);assert.equal(captured.baseStageRevision,4);pass('historical stage caller forwards the freshly verified outer cycle; no historical write issued');
}
async function legacyReopen(){
 if(baseline)return;
 let order={id:'legacy-reopen',businessDate:day,status:'PICKUP_DONE',quantity:1,items:[{menuName:'A',quantity:1}],timestamp:at,processedAt:'',stageRevision:1,statusRevision:1};
 const c=context({serverTimestamp:()=>({seconds:Date.parse(at)/1000,nanoseconds:0}),firebaseReadyPromise:Promise.resolve(),db:{},normalizeLifecycleRevision:cycle,normalizeLiveOrderStageRevision:cycle,normalizeLiveOrderWorkStage:x=>x,
  normalizeLiveOrderStatus:x=>x,isLiveOrderDoneStatus:x=>['PICKUP_DONE','DELIVERY_DONE'].includes(x),getLiveOrderRef:id=>id,makeLiveOrderDocId:id=>'live_order_'+id,getPayloadData:x=>x.data,getOfficialLiveOrderFromData:x=>x.data.order,
  runTransaction:async(_db,run)=>run({get:async()=>({exists:()=>true,data:()=>({data:{...order,orderProcessedAtServer:at,orderCompletedAtServer:at,order}})}),set:(_ref,p)=>{assert.equal(p.orderCompletedAtServer,null);assert.equal(p.orderProcessedAtServer,null);assert.equal(p.order.orderCompletedAtServer,null);assert.equal(p.order.orderProcessedAtServer,null);assert.equal(p.processedAt,'');assert.equal(p.processedBy,'');assert.equal(p.orderProcessedAtServerIso,'');assert.equal(p.orderCompletedAtServerIso,'');assert.equal(p.orderStatusUpdatedAtServerIso,'');order=clone(p.order);}}),buildPayloadWithServerOrderTimes:x=>({...x,orderCompletedAtServerIso:at,orderProcessedAtServerIso:at,orderStatusUpdatedAtServerIso:at})});
 vm.runInContext(['toOrderDate','getCompletedHistoryTimeValue','isCompletedHistoryCurrentCycle','getConfirmedOrderStageCompletions','getCompletedHistoryOrders','appendOrderStageCompletion','reopenLiveOrderByTransaction'].map(fn).join('\n'),c);
 c.window={OrderModule:{getConfirmedStageCompletions:o=>c.getConfirmedOrderStageCompletions(o)}};
 const late=await c.reopenLiveOrderByTransaction({orderId:order.id,expectedCycle:2,expectedRevision:2});
 assert.equal(late.status,'stale-cycle');assert.equal(order.status,'PICKUP_DONE');
 order.completionRequestStatus='retrying';order.completedDocSaved=true;order.completedDocKey='previous';
 const result=await c.reopenLiveOrderByTransaction({orderId:order.id,reopenWorkStage:'MEASURE_WAITING',actor:'synthetic'});assert.equal(result.status,'reopened');assert.equal(order.productionCycle,2);assert.equal(order.stageCompletions.length,1);
 assert.equal(order.completionRequestStatus,'');assert.equal(order.completedDocSaved,false);assert.equal(order.completedDocKey,'');assert.equal(order.productionCompleted,false);
 const past=c.getCompletedHistoryOrders([order],day)[0];assert.equal(past.historyCycle,null);assert(past.historyPastCycle);assert(!c.isCompletedHistoryCurrentCycle(past));assert.equal(past.historyStages[0].stage,'PRODUCTION');assert.equal(past.historyStages[0].completedAt,'');assert.equal(past.quantity,1);
 const changed={...order,status:'PICKUP_DONE',quantity:3,items:[{menuName:'B',quantity:3}],processedAt:at};changed.stageCompletions=c.appendOrderStageCompletion(changed,'PRODUCTION',at,'fresh');const rows=c.getCompletedHistoryOrders([changed],day);assert.equal(rows.length,2);assert.equal(rows.find(x=>x.historyCycle===null).quantity,1);assert.equal(rows.find(x=>x.historyCycle===2).quantity,3);pass('reopening materializes only proven legacy final stage and preserves unknown cycle/time through the next completion');
 const clientTime='2026-12-10T00:00:00Z';order={id:'clock-reopen',businessDate:day,status:'PICKUP_DONE',productionCycle:1,statusRevision:2,stageRevision:2,quantity:3,items:[{menuName:'B',quantity:3}],processedAt:clientTime,processedAtServer:{seconds:Date.parse(at)/1000,nanoseconds:0},stageCompletions:[{productionCycle:1,stage:'PRODUCTION',completedAt:clientTime,orderSnapshot:{quantity:1}}]};
 await c.reopenLiveOrderByTransaction({orderId:order.id,reopenWorkStage:'PRODUCTION_WAITING',actor:'synthetic'});assert.equal(c.getCompletedHistoryTimeValue(order.stageCompletions[0].completedAt),Date.parse(at));assert.equal(order.stageCompletions[0].originalRecordedAt,clientTime);assert.equal(order.stageCompletions[0].orderSnapshot.quantity,3);assert.equal(c.getCompletedHistoryTimeValue(c.getCompletedHistoryOrders([order],day)[0].historyTimestamp),Date.parse(at));pass('reopening persists resolved terminal server time and final snapshot while preserving the original recorded clock');
 order={...order,status:'DELIVERY_DONE',deliveryType:'DELIVERY',processedAt:at,productionCycle:1,stageCompletions:[]};
 let slotStatus='COMPLETED';c.getDeliveryRecordRef=()=> 'delivery';
 c.runTransaction=async(_db,run)=>run({get:async ref=>({exists:()=>true,data:()=>({data:ref==='delivery'?{orderId:order.id,status:slotStatus,productionCycle:1,completedAt:at}:{order}})}),set:()=>assert.fail('do not advance a cycle that cannot be produced')});
 for(const stageCompletions of [[],[{stage:'DELIVERY',productionCycle:1,completedAt:at,confirmed:false}],[{stage:'DELIVERY',productionCycle:1,completedAt:'2026-01-01T00:00:00.000Z',confirmed:true}]]){
  order.stageCompletions=stageCompletions;
  const blocked=await c.reopenLiveOrderByTransaction({orderId:order.id,reopenWorkStage:'PRODUCTION_WAITING'});
  assert.equal(blocked.status,'delivery-record-mismatch');assert.equal(blocked.needsCheck,true);assert.equal(order.productionCycle,1);
 }
 for(slotStatus of ['WAITING','DELIVERING']){
   const blocked=await c.reopenLiveOrderByTransaction({orderId:order.id});
   assert.equal(blocked.status,'delivery-record-mismatch');
 }
 pass('legacy or mismatched delivery slot remains closed when the previous receipt is not proven');
}
(async()=>{stages();await archives();await transaction();await legacyReopen();await historicalCaller();console.log(JSON.stringify({scope:'actual source functions and synthetic dependencies; not SDK/browser evidence',baseline,tests:results.length,results},null,2));})().catch(error=>{console.error(error);process.exitCode=1;});
