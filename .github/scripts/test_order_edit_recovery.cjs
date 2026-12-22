// Node only. Real save, transaction, timeout, normalization and coupon mutation functions.
// Synthetic data, virtual timers, in-memory transaction adapter. No credentials, SDK or DOM.
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const html=fs.readFileSync(require('node:path').join(__dirname,'../../index.html'),'utf8');
function extract(name){
  const m=html.match(new RegExp('^( +)(async )?function '+name+'\\(','m'));
  assert(m,name);
  const end=html.indexOf('\n'+m[1]+'}\n',m.index);
  assert(end>0,name);
  return html.slice(m.index,end+2+m[1].length);
}
const code=(`
setEditOrderItemCupType clearOrderItemTumblerAssignment
getOrderCouponCost getOrderCouponCostFromItems getOrderTotalQuantityFromItems getOrderTotalQuantity
getOrderEditComparableSnapshot getOrderEditInitialComparableData ensureOrderEditOperationIdentity
getOrderEditSaveErrorMessage isOrderEditResultUnconfirmed clearPendingOrderEdit currentOrderEditAttempt
scheduleOrderEditCheck handleSaveOrderEdit runOrderEditAttempt editLiveOrderByTransaction matchesSavedOrderEdit
getPayloadData getOfficialLiveOrderFromData getOrderEditCouponCost normalizeLifecycleCycle normalizeLifecycleRevision
normalizeDeliveryRecordCloudStatus normalizeDeliveryRecordCloudPayload makeOrderEditDeliveryRecordFromOrder
getOrderEditRentedTumblerAssignments verifyOrderEditRentedTumblerAssignments isOrderEditSamePhysicalTumbler
prepareVersionedCouponMutation normalizeCouponBalanceVersionValue runArchiveCloudPromiseWithTimeout
isLiveOrderDoneStatus getValidOrderCupType normalizeOrderTumblerAssignment createOrderUnitChoiceFromItem
normalizeOrderUnitChoice normalizeOrderUnitChoicesForItem copyOrderUnitChoiceToItem createEditOrderUnitChoicesFromSource
ensureEditOrderItemsRuntime normalizeOrderItemsForStorage getOrderTumblerAssignmentIssue isRentalTumblerAssignment
hasItemTumblerAssignment getTumblerAssignmentKey getEditOrderTumblerOptions autoAssignEditOrderItemTumblers
applyEditOrderItemTumblerAssignment applyTumblerSelectionToItem normalizeOrderUnitChoiceForGroupedMode hasExplicitOrderUnitTumblerAssignment
`).trim().split(/\s+/).map(extract).join('\n');
const temp=html.split("else if(action === 'edit-order-set-temp'){")[1].split("else if(action === 'edit-order-set-cup')")[0];
const turn=()=>new Promise(setImmediate),noop=()=>{},clone=structuredClone;
function setup(mode='normal'){
  const o={id:'A',userId:'U',orderNumber:'01',deliveryType:mode==='delivery'?'DELIVERY':'PICKUP',
    deliveryLocation:'desk',items:[{menuName:'coffee',quantity:1,cupType:'DISPOSABLE',temp:'ICE',couponCostTotal:1}],
    quantity:1,couponPolicyVersion:2,couponCostTotal:1,stageRevision:1};
  const state={appRole:'MANAGER',editingOrderId:'A',editOrderData:clone(o),editOrderAwaitingConfirmation:false};
  const user={id:'U',coupons:9,couponBalanceVersion:1};
  const docs={live:{liveOrderDocId:'live_order_A',order:clone(o),isOpen:true,status:'PENDING'},shared:{users:[clone(user)]}};
  const writes=[],events=[],timers=new Map();
  let resolveReady,release,requests=0,clock=0;
  const win={setTimeout(fn,ms){timers.set(++clock,{fn,ms});return clock},clearTimeout:id=>timers.delete(id),alert:x=>events.push(x)};
  win.HaetsalManagerAuth={isVerified:()=>true};
  const c={state,window:win,getIdTokenResult:async()=>({claims:{manager:true}}),auth:{currentUser:{uid:'staff'}},console:{error:noop},getOrderById:()=>o,getUserById:()=>user,
    isOrderOpenStatus:()=>true,isOrderItemMenuSelectionValid:()=>true,normalizeShotCount:x=>x||0,isOrderItemShotCountTouched:()=>false,
    syncOrderItemWhippedCreamAvailability:noop,getOrderItemShotData:()=>({shotCount:1,defaultShotCount:1}),
    normalizeWinterDrinkOptions:()=>({}),isMenuUsesMilk:()=>false,ORDER_COUPON_POLICY_VERSION:2,findUnavailableOrderMenu:noop,
    editOrderItemHasStoreCup:()=>false,getOrderTumblerInfoSummary:()=>'',getCurrentActorLabel:()=>'staff',safeJsonClone:clone,
    clearOrderEditValidation:noop,render:()=>{if(mode==='render' && state.editOrderSaveInFlight)throw Error('simulated')},
    getLiveOrderRef:()=>'live',getDeliveryRecordRef:()=>'delivery',db:{},cloudDocRefs:{shared:'shared',tumbler:'tumbler'},
    firebaseReadyPromise:mode==='auth'?new Promise(r=>resolveReady=r):Promise.resolve(),
    runTransaction:async(_,fn)=>{
      requests++;
      const staged={};
      if(mode==='offline' && requests===1)throw Object.assign(Error('offline'),{code:'unavailable'});
      const result=await fn({get:key=>({exists:()=>!!docs[key],data:()=>docs[key]?.data ? clone(docs[key]) : ({data:clone(docs[key])})}),set:(key,v)=>staged[key]=clone(v)});
      Object.assign(docs,staged);writes.push(...Object.keys(staged));
      if(mode==='late' && requests===1)await new Promise(r=>release=r);
      return result;
    },
    markFirestoreQuotaExceeded:noop,buildPayloadWithServerOrderTimes:x=>x,buildPayload:x=>({data:x}),serverTimestamp:()=>1,
    rememberLiveOrderDocumentWriteSignature:noop,setLocalDeliveryRecord:noop,addAuditLog:noop,saveData:noop,
    saveOrderEditDiagnosticRecord:r=>events.push(r.status),getCouponBalanceVersion:()=>1,
    resetOrderEditRuntime:()=>{c.clearPendingOrderEdit();state.editingOrderId=null;state.editOrderAwaitingConfirmation=false},
    showMessage:x=>events.push(x),showOrderEditValidation:x=>events.push(x),getEditOrderTumblerValidationIndex:()=>0,
    getOrderUserBaseTumblerInfo:()=>'',getOrderTumblerOptions:()=>[],makeOrderTumblerLabel:x=>x.label,
    ORDER_DIRECT_INPUT_VALUE:'direct',ORDER_PERSONAL_DEFAULT_VALUE:'personal',
    prepareCouponEventCloudEntry:r=>({eventRef:'event',docId:'event',finalPayload:r}),
    recordManualCouponHistory:(_u,type,amount,before,after,opts)=>({...opts,type,amount,userId:'U'}),
    unwrapCouponRecalcDocData:s=>s.data().data,getCouponRecalcSharedUserFromData:d=>d.users[0],
    applyAuthoritativeCouponUser:Object.assign,applyAuthoritativeSharedCouponData:noop,rememberCommittedCouponHistoryRecord:noop};
  vm.runInNewContext(code+'\nfunction setTemp(value){const btn={dataset:{value}};'+temp,c);
  win.HaetsalLiveOrderDocs={editActor:()=>c.auth.currentUser?.uid || '',editOrder:c.editLiveOrderByTransaction};
  c.ensureEditOrderItemsRuntime();state.editOrderInitialSnapshot=c.getOrderEditComparableSnapshot(state.editOrderData);
  c.setTemp('HOT');
  return {c,docs,state,writes,events,save:c.handleSaveOrderEdit,ready:()=>resolveReady(),release:()=>release(),
    requests:()=>requests,fire:async(min,max=min)=>{
      const entry=[...timers].find(([,t])=>t.ms>=min&&t.ms<=max);
      assert(entry,JSON.stringify({min,events,ms:[...timers.values()].map(x=>x.ms)}));
      timers.delete(entry[0]);entry[1].fn();await turn();
    }};
}
(async()=>{
  for(const mode of ['normal','delivery']){
    const t=setup(mode);await t.save();assert.equal(t.docs.live.order.items[0].temp,'HOT');
    if(mode==='delivery')assert.equal(t.docs.delivery.data.items[0].temp,'HOT');
    assert.equal(t.state.editOrderSaveInFlight,false);assert.equal(t.docs.shared.users[0].coupons,9);
  }
  let t=setup('auth'),p=t.save();await t.fire(8000);await p;t.ready();await turn();
  assert.equal(t.requests(),0);assert.equal(t.state.editOrderSaveInFlight,false);assert.equal(t.state.editOrderData.items[0].temp,'HOT');
  await t.save();assert.equal(t.requests(),1);
  t=setup('render');await t.save();assert.equal(t.state.editOrderSaveInFlight,false);assert.equal(t.requests(),0);
  t=setup();t.docs.live.order.stageRevision++;await t.save();assert.equal(t.writes.length,0);assert.match(t.events.at(-1),/먼저 변경/);
  t=setup('offline');await t.save();await t.fire(1500);assert.equal(t.writes.length,0);assert(t.state.editOrderAwaitingConfirmation);
  t.state.editOrderData.items[0].temp='ICE';await t.save();assert.equal(t.docs.live.order.items[0].temp,'HOT');
  t=setup('late');p=t.save();await turn();await t.save();assert.equal(t.requests(),1);
  await t.fire(20000,30000);await p;assert(t.state.editOrderAwaitingConfirmation);assert.equal(t.state.editOrderSaveInFlight,false);
  t.release();await turn();await t.fire(0);assert.equal(t.state.editingOrderId,null);assert.deepEqual(t.writes,['live']);
  t=setup('offline');await t.save();t.state.selectedUserId='changed';await t.fire(1500);assert.equal(t.requests(),1);
  t=setup();const hot={temp:'HOT',cupType:'TUMBLER',assignedTumblerId:'I',assignedTumblerType:'ice',assignedTumblerKind:'rent',assignedTumblerLabel:'ICE1'};
  t.c.getOrderTumblerOptions=()=>[{id:'I',kind:'rent',type:'ice',label:'ICE1'},{id:'H',kind:'rent',type:'hot',label:'HOT1'}];
  Object.assign(t.state.editOrderData.items[0],hot,{unitChoices:[hot]});
  await t.save();assert.equal(t.requests(),0);assert.match(t.events.at(-1),/온도/);
  t.c.applyEditOrderItemTumblerAssignment(0,'H');t.c.ensureEditOrderItemsRuntime();assert.equal(t.state.editOrderData.items[0].assignedTumblerId,'H');
  assert.equal(t.c.verifyOrderEditRentedTumblerAssignments({tumblers:[{id:'I',type:'ice',currentUserId:'U',status:'rented'}]},t.docs.live.order,{items:[hot]}).ok,false);
  for(const delta of [-1,1]){
    t=setup();const order=t.docs.live.order;order.couponCostTotal=2;
    const req={editorRole:'MANAGER',bindActor:uid=>uid==='staff',orderId:'A',editedAt:'today',operationId:'same',couponDelta:delta,couponRecord:{sourceLogId:'same'},
      nextOrder:{...clone(order),couponCostTotal:2-delta,deliveryLocation:'',cupType:'DISPOSABLE',tumblerInfo:'',memo:'',editedAt:'today'}};
    await t.c.editLiveOrderByTransaction(req);
    const replay=await t.c.editLiveOrderByTransaction({...req,checkOnly:true});assert(replay.idempotent);
    await t.c.editLiveOrderByTransaction(req);
    assert.equal(t.docs.shared.data.users[0].coupons,9+delta);
    assert.deepEqual(t.writes,['live','shared','event']);
    req.nextOrder.memo='conflict';await assert.rejects(t.c.editLiveOrderByTransaction(req),/request-conflict/);
  }
  {
    const t=setup();t.c.getOrderTumblerOptions=()=>[{id:'H',kind:'rent',type:'hot',label:'HOT1'},{id:'I',kind:'rent',type:'ice',label:'ICE1'}];
    t.c.setEditOrderItemCupType(0,'TUMBLER');t.c.ensureEditOrderItemsRuntime();assert.equal(t.state.editOrderData.items[0].cupType,'TUMBLER');
    assert.equal(t.state.editOrderData.items[0].assignedTumblerId,'H');
    const x={...t.state.editOrderData.items[0],quantity:2,unitChoices:[{cupType:'TUMBLER',assignedTumblerId:'I'},{cupType:'DISPOSABLE'}]};
    assert.deepEqual(Array.from(t.c.getEditOrderTumblerOptions(t.docs.live.order,x),o=>o.id).sort(),['H','I']);x.unitChoices.shift();assert.deepEqual(Array.from(t.c.getEditOrderTumblerOptions(t.docs.live.order,x),o=>o.id),['H']);
    for(const [owner,returned,ok] of [['U',false,true],['V',false,false],['U',true,false]]){
    const d={tumblers:[{id:'H',type:'hot',number:'1',status:'rented',currentUserId:'U'}],rentalHistory:[{tumblerId:'H',type:'hot',number:'1',status:'rented',userId:owner,returnedAt:returned?'now':''}]};
    assert.equal(t.c.verifyOrderEditRentedTumblerAssignments(d,t.docs.live.order,t.state.editOrderData).ok,ok)}
    const u=setup('auth'),p=u.save();u.c.auth.currentUser=null;u.ready();await p;assert.equal(u.writes.length,0);assert.equal(u.requests(),0);
    const v=setup('auth'),z=v.save();v.state.clientSessionId='other';v.ready();await z;assert.equal(v.writes.length,0);
    const w=setup('late'),r=w.save();await turn();w.release();await r;assert(!w.state.editingOrderId);assert.deepEqual(w.writes,['live']);
    const l=setup('late');let manual,original=l.c.window.HaetsalLiveOrderDocs.editOrder,checks=0;
    l.c.window.HaetsalLiveOrderDocs.editOrder=async req=>{if(req.checkOnly&&++checks===1){await new Promise(r=>manual=r);throw Object.assign(new Error('offline'),{code:'unavailable'})}return original(req)};
    const s=l.save();await turn();await l.fire(20000,30000);await s;await l.fire(1500);assert(l.state.pendingOrderEdit.checking);await l.save();assert.equal(l.requests(),1);l.release();await turn();assert(l.state.pendingOrderEdit.checkRequested);manual();await turn();await l.fire(0);assert.equal(l.state.editingOrderId,null);assert.deepEqual(l.writes,['live']);assert.equal(checks,2);
  }
  {
    const denied=setup();denied.c.getIdTokenResult=async()=>({claims:{}});
    await denied.save();assert.equal(denied.requests(),0);
    const owner=setup('auth');owner.c.auth.currentUser=null;
    const request=owner.save();owner.c.auth.currentUser={uid:'role-one'};owner.ready();
    await request;assert.equal(owner.requests(),1);
    const switched=setup('offline');await switched.save();
    switched.c.auth.currentUser={uid:'other'};await switched.save();
    assert.equal(switched.requests(),1);assert.equal(switched.writes.length,0);
    const grouped=setup(),cup={...hot,assignedTumblerId:'H',assignedTumblerType:'hot',quantity:1};
    Object.assign(grouped.state.editOrderData.items[0],cup,{quantity:2,unitChoices:[cup,cup]});
    grouped.c.getOrderTumblerOptions=()=>[{id:'H',kind:'rent',type:'hot',label:'HOT1'}];
    await grouped.save();assert.equal(grouped.requests(),0);assert.match(grouped.events.at(-1),/중복/);
    const merged=grouped.c.verifyOrderEditRentedTumblerAssignments({},grouped.docs.live.order,{items:[{...cup,quantity:2}]});
    assert.equal(merged.reason,'invalid-or-duplicate-assignment');
  }
  console.log('PASS isolated order edit: temperature, delivery, timeout, late resolution, retry, conflict, rental, coupon debit/refund');
})().catch(e=>{console.error(e);process.exitCode=1});
