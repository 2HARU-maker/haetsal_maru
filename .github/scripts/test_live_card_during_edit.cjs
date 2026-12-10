const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert/strict');const source=fs.readFileSync(process.argv[2]||path.join(__dirname,'../../index.html'),'utf8').replace(/\r\n/g,'\n'),baseline=process.argv.includes('--baseline');
function fn(name){const m=new RegExp('^( *)(?:async )?function '+name+'\\(','m').exec(source);assert(m,name);const end=source.indexOf('\n'+m[1]+'}',m.index);assert(end>m.index);return source.slice(m.index,end+m[1].length+2);}
let passed=0;function check(name,f){f();passed++;console.log('PASS '+name);}
function setup(role='ADMIN'){
 let renders=0,preserved='',focused=true,composing=true,login=false,date=false,urgent=[],newCount=1,changed=1;const state={appRole:role,currentView:role+'_DASHBOARD',dashboardTab:'ORDERS',editingOrderId:'A',orders:[]};
 const c=vm.createContext({state,console:{info:()=>{}},window:{console:{info:()=>{}}},document:{activeElement:null},orderEditInputIsComposing:composing,preserveRemoteOrderEditModalId:'',deferredOrderSearchRemoteRender:false,searchTermIsComposing:false,orderEntryInputIsComposing:false,orderUserSearchSelecting:false,render:()=>{renders++;preserved=c.preserveRemoteOrderEditModalId;},isDashboardView:()=>state.currentView.endsWith('_DASHBOARD'),isOrderEditInputFocusedForRemoteRender:()=>focused,isLoginModalInputActiveForRemoteRender:()=>login,isDashboardDateInputFocusedForRemoteRender:()=>date,isAdminUserSearchActiveForRemoteRender:()=>false,isOrderInputFocusedForRemoteRender:()=>false,isOrderSubmitInteractionActiveForRemoteRender:()=>false,getActiveOrderLifecycleScrollSnapshot:()=>null,requestOrderEditModalScrollRestore:()=>{},requestOrderLifecycleRender:()=>{},prepareRemoteOrderLifecycleScrollPreservation:()=>urgent.map(orderId=>({orderId})),mergeOrderLiveDocumentIntoState:()=>({added:newCount,updated:changed&&!newCount?1:0}),getOrderFromLiveDocument:x=>x,normalizeReceiptStatisticsLive:x=>x,rememberReceiptStatisticsOrders:()=>false,runRevivedOrderSafetySweep:()=>{},addAuditLog:()=>{},persistOrderLocalSafetyPayloads:()=>{},applyVerifiedCouponBalancesToStateUsers:()=>{}});
 for(const n of ['renderAfterRemoteOrderSync','receiveOrderLiveDocuments','finishCurrentDayLiveOrderSnapshot'])vm.runInContext(fn(n),c);
 return{c,state,received:()=>c.receiveOrderLiveDocuments([{id:'B'}],'test',{remoteSnapshot:true,fromCache:false,hasPendingWrites:false}),finished:()=>c.finishCurrentDayLiveOrderSnapshot([{id:'B'}],'test',{remoteSnapshot:true,fromCache:false,hasPendingWrites:false}),renders:()=>renders,preserved:()=>preserved,urgent:v=>urgent=v,noChange:()=>{changed=0;newCount=0;},updateOnly:()=>{newCount=0;},login:()=>login=true,date:()=>date=true};
}
for(const role of ['ADMIN','MANAGER'])for(const path of ['received','finished'])check(role+' '+path+' new card renders once without ending IME or replacing edit owner',()=>{const t=setup(role);t[path]();assert.equal(t.renders(),baseline?0:1);assert.equal(t.preserved(),baseline?'':'A');assert.equal(t.c.orderEditInputIsComposing,true);assert.equal(t.state.editingOrderId,'A');});
check('same-order lifecycle remains urgent even when a new order arrives in the same batch',()=>{const t=setup();t.urgent(['A']);t.received();assert.equal(t.renders(),1);assert.equal(t.c.orderEditInputIsComposing,false);assert.equal(t.preserved(),'');});
check('other-order completion preserves the existing editor',()=>{const t=setup();t.updateOnly();t.urgent(['B']);t.received();assert.equal(t.renders(),1);assert.equal(t.preserved(),'A');assert(t.c.orderEditInputIsComposing);});
check('unchanged duplicate replay does not schedule a new render',()=>{const t=setup();t.noChange();t.received();t.finished();assert.equal(t.renders(),0);});
check('unrelated edit update without an added card retains original deferred policy',()=>{const t=setup();t.updateOnly();t.received();assert.equal(t.renders(),0);assert(t.c.deferredOrderSearchRemoteRender);});
for(const kind of ['login','date'])check(kind+' input guard is not bypassed by the added-card signal',()=>{const t=setup();t[kind]();t.received();assert.equal(t.renders(),0);});
check('non-order tab retains its composition deferral',()=>{const t=setup();t.state.dashboardTab='USERS';t.received();assert.equal(t.renders(),0);});
async function confirmedSnapshot(){
 const harness=fs.readFileSync(path.join(__dirname,'test_completion_receive.cjs'),'utf8'),cut=harness.indexOf('async function mixed(){');assert(cut>0);
 const factory=new Function('require','process',harness.slice(0,cut)+'\nreturn {pipeline,fn};');
 const target=process.argv[2]||path.join(__dirname,'../../index.html'),helpers=factory(require,{argv:['node','source-model',target]}),h=helpers.pipeline(),c=h.c,visible=[];
 c.state={appRole:'ADMIN',currentView:'ADMIN_DASHBOARD',dashboardTab:'ORDERS',editingOrderId:'old',orders:[h.row('old','PRODUCTION_WAITING',1)],users:[],logs:[],couponHistory:[],deliveryRecords:[],registrationRequests:[],sysSettings:{}};
 Object.assign(c,{console:{info(){}},document:{activeElement:null},orderEditInputIsComposing:true,preserveRemoteOrderEditModalId:'',deferredOrderSearchRemoteRender:false,isDashboardView:()=>true,isOrderEditInputFocusedForRemoteRender:()=>true,isLoginModalInputActiveForRemoteRender:()=>false,isDashboardDateInputFocusedForRemoteRender:()=>false,isAdminUserSearchActiveForRemoteRender:()=>false,isOrderInputFocusedForRemoteRender:()=>false,isOrderSubmitInteractionActiveForRemoteRender:()=>false,searchTermIsComposing:false,orderEntryInputIsComposing:false,orderUserSearchSelecting:false,prepareRemoteOrderLifecycleScrollPreservation:()=>[],getActiveOrderLifecycleScrollSnapshot:()=>null,isDetachedCarryoverOrder:()=>false,shouldRejectOpenOrderByClosedLiveGuard:()=>false,isOrderClosedStatus:o=>o.workStage==='DONE',safeJsonClone:o=>JSON.parse(JSON.stringify(o)),getOrderLiveQueueTimestamp:()=>0,orderTimestamp:()=>0,normalizeReceiptStatisticsLive:o=>o,rememberReceiptStatisticsOrders:()=>false,runRevivedOrderSafetySweep(){},addAuditLog(){},persistOrderLocalSafetyPayloads(){},applyVerifiedCouponBalancesToStateUsers(){},shouldIncludeOrderInProductionQueue:()=>true,isCarryoverOrderApproved:()=>false,isCurrentBusinessDayOrder:()=>true,getOrderById:id=>c.state.orders.find(o=>o.id===id)});
 for(const n of ['setCurrentDayLiveOrderAuthority','shouldIncludeOrderInCurrentDayProductionQueue','mergeOrderLiveDocumentIntoState','receiveOrderLiveDocuments','finishCurrentDayLiveOrderSnapshot','renderAfterRemoteOrderSync'])vm.runInContext(helpers.fn(n),c);
 c.render=()=>visible.push(c.state.orders.filter(c.shouldIncludeOrderInCurrentDayProductionQueue).map(o=>o.id));
 c.window.OrderModule.setCurrentDayLiveOrderAuthority=c.setCurrentDayLiveOrderAuthority;c.window.OrderModule.finishCurrentDayLiveOrderSnapshot=c.finishCurrentDayLiveOrderSnapshot;c.window.HaetsalOrderLiveQueue.receiveLiveOrderDocs=c.receiveOrderLiveDocuments;
 Object.assign(c.currentDayLiveOrderAuthority,{dateKey:'2026-12-08',complete:true,status:'confirmed',ids:new Set(['old']),hiddenIds:new Set()});
 await h.receive([h.row('old','PRODUCTION_WAITING',1),h.row('new','PRODUCTION_WAITING',1)]);
 assert(c.state.orders.some(o=>o.id==='new'));assert(c.currentDayLiveOrderAuthority.ids.has('new'));assert.equal(visible.some(ids=>ids.includes('new')), !baseline);assert.equal(c.orderEditInputIsComposing,true);if(!baseline)assert.equal(c.preserveRemoteOrderEditModalId,'old');
 let release;
 const slow=new Promise(resolve=>{release=resolve;});
 h.pending.set('slow-neighbor',{promise:slow});
 const counter={...h.row('counter-27','PRODUCTION_WAITING',1),seq:27,items:[{menuName:'아메리카노',quantity:2,temp:'ICE',cupType:'DISPOSABLE'}]};
 const all=h.receive([h.row('old','PRODUCTION_WAITING',1),h.row('new','PRODUCTION_WAITING',1),counter,h.row('slow-neighbor','PRODUCTION_WAITING',1)]);
 await new Promise(resolve=>setImmediate(resolve));
 const ready=c.state.orders.find(row=>row.id==='counter-27');
 assert(ready);
 assert.equal(c.shouldIncludeOrderInCurrentDayProductionQueue(ready),!baseline);
 assert.equal(visible.some(ids=>ids.includes('counter-27')),!baseline);
 assert.equal(ready.seq,27);
 assert.deepEqual(Array.from(ready.items,item=>[item.menuName,item.quantity]),[['아메리카노',2]]);
 Object.assign(c,{
   getOrderDelayStartTime:()=>null,getOrderDelayDisplayNow:()=>0,getOrderDelayDisplayState:()=>({minutes:0,isDelayed:false}),
   getOrderBusinessTimestamp:()=>'',formatDateTime:()=>'',getProductionCompletionControl:()=>({completeAction:'complete',completeButtonLabel:'제작완료',completionStatusHtml:''}),
   reuseDashboardOrderCard:(_id,html)=>html,getProductionCompletionFeedbackKey:()=>'',escapeHtml:value=>String(value??''),
   normalizeShotCount:()=>0,isOrderItemShotCountTouched:()=>false,normalizeOrderTumblerAssignment:()=>({}),
   groupAdjacentOrderDisplayItems:items=>items,orderTempLabel:()=> '아이스',orderCupLabel:()=> '일회용컵',
   getOrderItemCupSummary:()=> '일회용컵',getWorkShotTotalLabel:()=> ''
 });
 for(const name of ['getOrderTotalQuantityFromItems','getOrderTotalQuantity','getOrderItemsForDisplay','getMenuNameForWorkDisplay','renderOrderItemLines','renderPendingOrderCard']) vm.runInContext(helpers.fn(name),c);
 const html=c.renderPendingOrderCard(ready);
 assert.match(html,/order-work-left-seq">#27<\/div>/);
 assert.match(html,/class="line-qty">2잔<\/span> 아이스 아메리카노/);
 assert.match(html,/class="order-complete-count">총 2잔<\/span>/);
 assert(!visible.some(ids=>ids.includes('slow-neighbor')));
 release(true);await all;
 assert.equal(c.state.orders.filter(order=>order.id==='counter-27').length,1);
 assert.equal(c.state.editingOrderId,'old');assert.equal(c.orderEditInputIsComposing,true);
 passed++;console.log('PASS verified counter receipt number, menu and quantity become eligible before unrelated verification settles');
 passed++;console.log('PASS actual snapshot callback retains added-card signal after two-phase authority confirmation');
}
confirmedSnapshot().then(()=>console.log('PASS live-card-during-edit '+passed+' actual-source synthetic cases; native SDK/browser is separate')).catch(e=>{console.error(e);process.exitCode=1;});
