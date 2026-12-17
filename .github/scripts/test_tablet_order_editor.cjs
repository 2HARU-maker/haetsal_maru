const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '..', '..', 'index.html'), 'utf8');
function extract(name) {
  const start = source.indexOf(`    function ${name}(`);
  assert(start >= 0, `Missing ${name}`);
  const end = source.indexOf('\n    }', start + 1) + 6;
  assert(end > start, `Missing end of ${name}`);
  return source.slice(start, end);
}
const items = [
  {menuName:'라테',temp:'HOT',quantity:1,cupType:'TUMBLER',assignedTumblerLabel:'빨간 컵',itemMemo:''},
  {menuName:'라테',temp:'ICE',quantity:2,cupType:'TUMBLER',itemMemo:'얼음 적게',unitChoices:[{cupType:'TUMBLER',assignedTumblerLabel:'파란 컵'},{cupType:'DISPOSABLE'}]},
  {menuName:'유자차',temp:'HOT',quantity:1,cupType:'DISPOSABLE',itemMemo:''}
];
let rendered = 0, focused = '', sectionHTML = '', currentTop = 140;
const state = {editOrderData:{items:structuredClone(items)},editOrderActiveIndex:0,editOrderSaveInFlight:false};
const context = vm.createContext({
  state,
  escapeHtml:value => String(value).replace(/[&<>"']/g, character => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character])),
  orderCupLabel:type => type === 'DISPOSABLE' ? '일회용컵' : '매장용 컵',
  normalizeOrderUnitChoicesForItem:item => item.unitChoices,
  createEditOrderUnitChoicesFromSource:item => structuredClone(item.unitChoices || Array.from({length:item.quantity},()=>({cupType:item.cupType,assignedTumblerLabel:item.assignedTumblerLabel||''}))),
  ensureEditOrderItemsRuntime:() => {},
  getOrderTotalQuantityFromItems:rows => rows.reduce((count,item)=>count+item.quantity,0),
  orderTempLabel:temp => temp,
  getMenuNameForWorkDisplay:item => item.menuName,
  getMenuNameWithWhippedCream:item => item.menuName,
  getOrderItemsForDisplay:order => order.items,
  renderEditOrderItemInputSet:(item,index)=>`<input data-edit-index="${index}" value="${item.itemMemo}">`,
  render:()=>{rendered++;},
  focusOrderEditValidationTarget:()=>{focused=`validation:${state.editOrderActiveIndex}`;},
  getOrderEditModalScrollContainer:()=>({get scrollTop(){return currentTop;},set scrollTop(value){currentTop=value;}}),
  modalRoot:{querySelector:selector=>selector === '.edit-order-items-section'
    ? {set outerHTML(value){sectionHTML=value;currentTop=0;}}
    : {focus:options=>{assert.equal(options.preventScroll,true);focused=selector;}}}
});
for (const name of ['normalizeWinterDrinkOptions','winterDrinkOptionsKey','getWinterDrinkOptionLabels','getOrderItemCupSummary','groupAdjacentOrderDisplayItems','renderOrderItemLines','renderEditOrderItemsSection','selectEditOrderItem','showOrderEditValidation']) vm.runInContext(extract(name),context);

assert.equal(context.getOrderItemCupSummary(items[1]),'1잔째 파란 컵 · 2잔째 일회용컵');
const work = context.renderOrderItemLines({items},'work');
assert.equal((work.match(/class="order-item-request-info"/g)||[]).length,1);
assert(work.includes('1잔째 파란 컵 · 2잔째 일회용컵'));
assert(work.indexOf('ICE') < work.indexOf('음료 요청: 얼음 적게'));
assert(!work.includes('주문 전체 요청'));
assert.equal((source.match(/class="order-row-memo-large">주문 전체 요청:/g)||[]).length,2);
console.log('PASS: saved per-cup assignment, item request placement and separate whole-order request');

const stored=[items[0],...items[1].unitChoices.map(unit=>({...items[1],...unit,quantity:1,unitChoices:undefined})),items[2]];
const storedBefore=JSON.stringify(stored);
const grouped=context.groupAdjacentOrderDisplayItems(stored);
assert.equal(grouped.length,3);
assert.equal(grouped[1].quantity,2);
assert.equal(context.getOrderItemCupSummary(grouped[1]),'1잔째 파란 컵 · 2잔째 일회용컵');
assert.equal(JSON.stringify(stored),storedBefore);
for(const change of [{itemMemo:'다른 요청'},{whippedCreamAdded:true},{shotCount:2},{couponPolicyVersion:99}]){
  assert.equal(context.groupAdjacentOrderDisplayItems([stored[1],{...stored[2],...change}]).length,2);
}
assert.equal(context.groupAdjacentOrderDisplayItems([stored[1],stored[0],stored[2]]).length,3);
console.log('PASS: adjacent stored cups form one drink without merging different options/requests/policy or reordering');

let html = context.renderEditOrderItemsSection();
assert(html.includes('음료 항목 3개 · 총 4잔'));
assert.equal((html.match(/class="edit-order-item-summary"/g)||[]).length,3);
assert.equal((html.match(/data-edit-index=/g)||[]).length,1);
assert(html.includes('data-edit-index="0"'));
assert(html.indexOf('HOT 라테') < html.indexOf('ICE 라테'));
assert(html.includes('aria-pressed="true"'));
console.log('PASS: overview preserves order and counts, exactly one editor');

const before = JSON.stringify(state.editOrderData);
context.selectEditOrderItem(1);
assert.equal(state.editOrderActiveIndex,1);
assert(sectionHTML.includes('data-edit-index="1"'));
assert.equal(JSON.stringify(state.editOrderData),before);
assert.equal(rendered,0);
assert.equal(currentTop,140);
assert(focused.includes('data-index="1"'));
const previousHTML = sectionHTML;
context.selectEditOrderItem(-1);
context.selectEditOrderItem(50);
context.selectEditOrderItem(1.5);
state.editOrderSaveInFlight = true;
context.selectEditOrderItem(2);
assert.equal(state.editOrderActiveIndex,1);
assert.equal(sectionHTML,previousHTML);
console.log('PASS: local selection preserves drafts/cups/scroll and rejects invalid or saving selections');

state.editOrderSaveInFlight = false;
context.showOrderEditValidation('잘못된 메뉴','menu',2);
assert.equal(state.editOrderActiveIndex,2);
assert.equal(rendered,1);
assert.equal(focused,'validation:2');
state.editOrderData.items = [structuredClone(items[0])];
html = context.renderEditOrderItemsSection();
assert.equal(state.editOrderActiveIndex,0);
assert(html.includes('음료 항목 1개 · 총 1잔'));
assert(html.includes('data-edit-index="0"'));
state.editOrderData.items[0].itemMemo='<img src=x onerror=alert(1)>';
html = context.renderEditOrderItemsSection();
assert(html.includes('&lt;img src=x onerror=alert(1)&gt;'));
console.log('PASS: hidden validation opens correct item, single item clamps selection, summary escapes requests');

const sequence=[];
const remote = vm.createContext({
  state:{editingOrderId:'synthetic-order'}, document:{activeElement:null}, window:{},
  deferredOrderSearchRemoteRender:true,adminUserSearchRemoteRenderPending:false,
  searchTermIsComposing:false,orderEntryInputIsComposing:false,orderEditInputIsComposing:false,orderUserSearchSelecting:false,
  isLoginModalInputActiveForRemoteRender:()=>false,isDashboardDateInputFocusedForRemoteRender:()=>false,
  isOrderEditInputFocusedForRemoteRender:()=>false,isAdminUserSearchActiveForRemoteRender:()=>false,
  isOrderInputFocusedForRemoteRender:()=>false,isOrderSubmitInteractionActiveForRemoteRender:()=>false,
  getActiveOrderLifecycleScrollSnapshot:()=>null,
  requestOrderEditModalScrollRestore:()=>sequence.push('modal-scroll'),
  requestOrderScrollRestore:()=>sequence.push('page-scroll'),render:()=>sequence.push('render')
});
for(const name of ['renderAfterRemoteOrderSync','flushDeferredOrderSearchRemoteRender'])vm.runInContext(extract(name),remote);
remote.renderAfterRemoteOrderSync('synthetic-update');
assert.deepEqual(sequence,['modal-scroll','render']);
sequence.length=0;
remote.flushDeferredOrderSearchRemoteRender('synthetic-blur');
assert.deepEqual(sequence,['page-scroll','modal-scroll','render']);
sequence.length=0;
remote.state.editingOrderId=null;
remote.renderAfterRemoteOrderSync('no-editor');
assert.deepEqual(sequence,['render']);
console.log('PASS: immediate and deferred remote refresh preserve modal scroll only while editor open');

const mapping=vm.createContext({
  state:{editOrderData:{items:[{unitChoices:[{cupType:'DISPOSABLE'},{cupType:'TUMBLER'}]},{unitChoices:[{cupType:'TUMBLER',assignedTumblerLabel:'다른 컵'}]}]}},
  safeJsonClone:structuredClone,
  normalizeOrderItemsForStorage:items=>items.flatMap(item=>item.unitChoices),
  createEditOrderUnitChoicesFromSource:item=>structuredClone(item.unitChoices),
  getOrderItemsForDisplay:order=>order.items,
  hasItemTumblerAssignment:item=>!!item.assignedTumblerLabel,
  isRentalTumblerAssignment:item=>!!item.assignedTumblerId
});
for(const name of ['getOrderTumblerAssignmentIssue','getEditOrderTumblerValidationIndex'])vm.runInContext(extract(name),mapping);
assert.equal(mapping.getEditOrderTumblerValidationIndex(mapping.state.editOrderData.items.flatMap(item=>item.unitChoices)),0);
mapping.state.editOrderData.items[0].unitChoices=[{cupType:'DISPOSABLE'},{cupType:'DISPOSABLE'}];
mapping.state.editOrderData.items[1].unitChoices=[{cupType:'TUMBLER'}];
assert.equal(mapping.getEditOrderTumblerValidationIndex(mapping.state.editOrderData.items.flatMap(item=>item.unitChoices)),1);
mapping.state.editOrderData.items=[
  {unitChoices:[{cupType:'TUMBLER',assignedTumblerLabel:'개인 컵'}]},
  {unitChoices:[{cupType:'TUMBLER',assignedTumblerLabel:'대여 1',assignedTumblerId:'rent-1'}]},
  {unitChoices:[{cupType:'TUMBLER',assignedTumblerLabel:'대여 1',assignedTumblerId:'rent-1'}]}
];
assert.equal(mapping.getEditOrderTumblerValidationIndex(mapping.state.editOrderData.items.flatMap(item=>item.unitChoices)),1);
mapping.state.editOrderData.items[2].unitChoices[0].assignedTumblerLabel='';
assert.equal(mapping.getEditOrderTumblerValidationIndex(mapping.state.editOrderData.items.flatMap(item=>item.unitChoices)),2);
console.log('PASS: per-cup validation maps to the owning draft item before and after preceding quantity expansion');

const linkedState={pendingOrderSource:'',editOrderData:{items:[]}};
const linked=vm.createContext({state:linkedState,ORDER_COUPON_POLICY_VERSION:2,
  syncOrderItemWhippedCreamAvailability:()=>{},getOrderItemShotData:()=>({allowed:false,defaultShotCount:0,shotCount:0}),
  isOrderItemShotCountTouched:()=>false,isMenuWhippedCreamAllowed:()=>false,isMenuUsesMilk:()=>false,
  normalizeShotCount:(value,fallback=0)=>Number(value==null?fallback:value)
});
for(const name of ['normalizeWinterDrinkOptions','winterDrinkOptionsKey','safeJsonClone','createDefaultOrderItem','normalizeOrderTumblerAssignment','getValidOrderCupType','createOrderUnitChoiceFromItem','normalizeOrderUnitChoice','hasExplicitOrderUnitTumblerAssignment','normalizeOrderUnitChoiceForGroupedMode','normalizeOrderUnitChoicesForItem','createEmptyOrderTumblerUnitChoice','clearOrderItemTumblerAssignment','isOrderUnitCupChoiceFilled','getOrderUnitTumblerAssignmentKey','normalizeOrderItemsForStorage','getTumblerAssignmentKey','hasItemTumblerAssignment','isRentalTumblerAssignment','getOrderTumblerAssignmentIssue','getEditOrderTumblerValidationIndex','createEditOrderUnitChoicesFromSource','groupAdjacentOrderDisplayItems','getOrderItemsForDisplay','cloneOrderItemsForEdit'])vm.runInContext(extract(name),linked);
const rentalRow=(name,label,id='')=>({temp:'ICE',menuName:name,cupType:'TUMBLER',quantity:1,itemMemo:'',couponPolicyVersion:2,couponMenuNameSnapshot:name,usesMilkSnapshot:false,couponCostPerCup:1,couponCostTotal:1,assignedTumblerLabel:label,assignedTumblerKind:id?'rent':'personal',assignedTumblerId:id});
const duplicateRows=[rentalRow('다른 음료','개인 컵'),rentalRow('라테','대여 1','r1'),rentalRow('라테','대여 1','r1')];
const duplicateBefore=JSON.stringify(duplicateRows);
linkedState.editOrderData.items=linked.cloneOrderItemsForEdit({items:duplicateRows});
assert.equal(linkedState.editOrderData.items.length,2);
assert(linked.getOrderTumblerAssignmentIssue(duplicateRows,1).includes('중복'));
assert.equal(linked.getEditOrderTumblerValidationIndex(duplicateRows),1);
assert.equal(JSON.stringify(duplicateRows),duplicateBefore);
console.log('PASS: actual factory/serializer preserve duplicate rental ownership after grouping and original-row validation');
const distinctDuplicate=[{...rentalRow('무관한 음료','대여 0','r0'),quantity:2,couponCostTotal:2},rentalRow('라테','대여 1','r1'),rentalRow('차','대여 1','r1')];
linkedState.editOrderData.items=linked.cloneOrderItemsForEdit({items:distinctDuplicate});
assert(linked.getOrderTumblerAssignmentIssue(distinctDuplicate,1).includes('중복'));
assert.equal(linked.getEditOrderTumblerValidationIndex(distinctDuplicate),2);
console.log('PASS: conflicting IDs come from validated rows; expanding an unrelated quantity-2 cup does not select it');
