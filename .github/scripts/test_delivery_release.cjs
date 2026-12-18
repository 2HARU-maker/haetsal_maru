const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
const s=fs.readFileSync(process.argv[2]||'index.html','utf8');
function cut(a,b){let i=s.indexOf(a),j=s.indexOf(b,i);assert(i>=0&&j>i,a);return s.slice(i,j)}
function fn(name){return cut('    function '+name+'(', '\n    }')+'\n    }\n'}
async function run(mode){
let order={id:'a',deliveryType:'DELIVERY',workStage:'DELIVERY_WAITING',productionCompleted:true,statusRevision:1,stageRevision:1,quantity:1};
let runClick,button,handler,calls=0,refreshes=0,notices=[],scroll={scrollTop:10,scrollHeight:500,clientHeight:200};
const c={window:{getComputedStyle:()=>({overflowY:'scroll'}),firebaseAuthUser:{uid:'operator'},HaetsalRuntimeGuard:{isStopped:()=>false,needsRoster:()=>false}},state:{currentView:'MANAGER_DASHBOARD',dashboardTab:'ORDERS',appRole:'MANAGER',orderQueueFilter:'DELIVERY',orders:[order],sysSettings:{}},document:{addEventListener:(n,h)=>handler=h,elementFromPoint:()=>button},app:{contains:b=>b===button,querySelector:()=>scroll},modalRoot:{contains:()=>false},getOrderDelayStartTime:()=>null,getOrderDelayDisplayState:()=>({}),getOrderDelayDisplayNow:()=>0,getOrderTotalQuantity:o=>o.quantity,formatDateTime:()=>'',getOrderBusinessTimestamp:()=>1,isProductionCompletionInteractionBusy:()=>false,renderOrderItemLines:()=>'',isOrderClosedStatus:()=>false,isFirebaseManagerVerified:()=>true,getTodayString:()=>'20261218',observeTabletRuntime(){},showMessage:m=>notices.push(m),requestOrderLifecycleRender:()=>refreshes++,handleCompleteOrder:id=>{assert.equal(id,'a');calls++},winterFinalSubmissionBusy:false,removingDrink:false,winterCupRecoveryBlocked:false,winterCupAssignmentBusy:false,winterCupRegistrationBusy:false};
vm.createContext(c);vm.runInContext(['normalizeOrderWorkStage','getOrderWorkStage','hasConfirmedDeliveryProductionCompletion','getDeliveryDashboardStageLabel','isDeliveryDashboardOrderReady','renderDeliveryRecordCard','getProductionCompletionFeedbackKey','completionActionKey','getOrderQueueFilterValue','normalizeOrderProductionCycle','normalizeOrderStatusRevision','normalizeOrderStageRevision','getOrderById','escapeHtml','handleDeliveryRecordComplete'].map(fn).join('')+cut('    const COMPLETION_SCROLL_GUARD_ACTIONS','    if(window.PointerEvent){')+cut("    document.addEventListener('click', async (event) => {","    // [7] 브라우저 상태 표시용 이벤트"),c);
const make=()=>{let html=c.renderDeliveryRecordCard(order);assert(html.includes('배달 가능')&&html.includes('배달 완료')&&!html.includes('disabled'));let b={closest:q=>q==='[data-action]'?b:null,hasAttribute:()=>true,dataset:{action:'delivery-record-complete',orderId:'a',completionFeedbackKey:c.getProductionCompletionFeedbackKey(order)},isConnected:true,click:()=>{runClick=click(b,0)}};return b};
function click(target,detail){let stop=false;const ev={target,detail,preventDefault(){},stopImmediatePropagation(){stop=true}};c.handleCompletionGuardClick(ev);if(!stop)return handler(ev)}
button=make();let ev={target:button,pointerId:1,pointerType:'touch',button:0,clientX:100,clientY:100};const legacy=mode.startsWith('legacy');
if(mode==='mouse')ev.pointerType='mouse';
if(mode==='keyboard'){await click(button,0);return {mode,calls}}
if(mode==='offline')c.window.HaetsalRuntimeGuard.needsRoster=()=>true;
const touch={...ev,identifier:5};
if(legacy)c.startCompletionTouchGesture({...ev,changedTouches:[touch],touches:[touch]});
else c.startCompletionPointerGesture(ev);
if(mode==='stale')order.stageRevision++;
if(mode==='revoked')c.isFirebaseManagerVerified=()=>false;
if(mode==='scroll')scroll.scrollTop++;
if(mode==='drag')ev.clientX+=20;
if(mode==='replace')button=make();
if(mode==='cancel')c.cancelCompletionPointerGesture(ev);
if(mode==='long')c.cancelDeliveryHold();
if(mode==='multi')c.startCompletionPointerGesture({...ev,pointerId:2,isPrimary:false});
if(legacy)c.endCompletionTouchGesture({...ev,changedTouches:[touch]});
else c.endCompletionPointerGesture(ev);
await runClick;
if(mode==='between'||mode==='retarget'){button.isConnected=false;button=make()}
if(!['between','no-click','legacy-no-click'].includes(mode))await click(button,1);
return {mode,calls,refreshes,notices};
}
(async()=>{
for(const mode of ['normal','no-click','between','replace','retarget','mouse','keyboard','legacy','legacy-no-click','scroll','drag','stale','revoked','multi','cancel','long','offline']){
 const r=await run(mode);
 const expected=['normal','no-click','between','replace','retarget','mouse','keyboard','legacy','legacy-no-click'].includes(mode)?1:0;
 assert.equal(r.calls,expected,mode);
 if(['stale','revoked','offline'].includes(mode))assert.equal(r.notices.length,1,mode);
 console.log('PASS',mode,r.calls);
}
})().catch(e=>{console.error(e);process.exitCode=1});
