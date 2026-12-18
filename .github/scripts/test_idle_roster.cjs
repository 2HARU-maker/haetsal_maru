const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),crypto=require('node:crypto'),path=require('node:path');
const root=path.dirname(process.argv[2]||'index.html');
const source=fs.readFileSync(process.argv[2]||'index.html','utf8');
const extract=(text,start,end)=>{const i=text.indexOf(start),j=text.indexOf(end,i);assert(i>=0&&j>i,start);return text.slice(i,j)};
const existing=fs.readFileSync(path.join(root,'.github/scripts/test_connection_recovery.cjs'),'utf8');
const setup=Function('source','vm','assert',extract(existing,'const start=source.indexOf(\'  const connectionFailures','async function policyOwnershipCases')+';return setup')(source,vm,assert);
const guard=extract(source,'window.HaetsalRuntimeGuard = (function(){','</script>');
async function exercise(mode){
 const h=setup(null),c=h.context,w=c.window;
 let gets=0,sync=0,confirmed=0;
 Object.assign(c,{navigator:{onLine:mode!=='offline'},cloudDocRefs:{shared:{}},CustomEvent:class{constructor(t,o){this.type=t;this.detail=o?.detail}},getDocFromServer:async()=>{gets++;return {exists:()=>true,metadata:{fromCache:mode==='cache',hasPendingWrites:mode==='pending'},data:()=>({data:{users:[{id:'x',coupons:7}]}})}}});
 w.setInterval=c.setInterval;
 w.dispatchEvent=e=>h.events[e.type]?.(e);
 w.HaetsalCloudStore.applyRemote=(k,v)=>{assert.equal(k,'shared');assert.equal(v.users[0].coupons,7);confirmed++;w.HaetsalRuntimeGuard.confirmRoster()};
 w.HaetsalRealtimeScope.sync=()=>sync++;
 vm.runInContext(guard,c);
 const g=w.HaetsalRuntimeGuard;
 const start=c.Date.now();c.Date.now=()=>start+10800001;
 if(mode==='policy')g.applyRuntimePolicy({writeEnabled:false});
 else assert(!g.canWrite('idle'));
 assert(g.isStopped());
 g.touch();assert(g.isStopped());
 h.events.pointerdown({isTrusted:true});h.events.click({isTrusted:true});
 assert(!g.canWrite('pre-confirm'));
 if(mode==='offline'){await h.advance(0);assert.equal(gets,0);c.navigator.onLine=true;h.events.online({isTrusted:true})}
 await h.advance(1);
 if(mode==='policy'){assert(g.isStopped());assert.equal(gets,0);return}
 assert.equal(gets,1,JSON.stringify(h.api.getState()));
 if(mode==='cache'||mode==='pending'){assert.equal(confirmed,0);assert(!g.canWrite('pending'));return}
 assert.equal(confirmed,1);assert.equal(sync,1);assert(g.canWrite('done'));
 assert.equal(h.api.getState().state,'ready');
}
async function protection(){
 const c={db:{},getPayloadData:x=>x,normalizeCouponBalanceVersionValue:n=>Number(n||0),buildPayload:x=>x};
 let saved;
 const server={users:[{id:'one',coupons:22},{id:'two',coupons:-3}],deletedUserIds:{gone:true}};
 c.runTransaction=(_,f)=>f({get:async()=>({exists:()=>true,data:()=>server}),set:(_,v)=>saved=v});
 vm.runInNewContext(extract(source,'  function mergeServerCouponVersionsIntoSharedWrite','  // Explicit customer profile')+extract(source,'  async function saveSharedWithCouponVersionProtection','  runtimePolicyReadyPromise.then'),c);
 for(const users of [[{id:'one'}],[{id:'one'},{id:'gone'}],[{id:'one'},{id:'one'}]])await assert.rejects(c.saveSharedWithCouponVersionProtection({}, {users}));
 assert(!saved);
 await c.saveSharedWithCouponVersionProtection({}, {users:[{id:'one',coupons:23},{id:'two',coupons:15}]});
 assert.equal(saved.users[0].coupons,22);assert.equal(saved.users[1].coupons,-3);assert(saved.deletedUserIds.gone);
}
(async()=>{for(const mode of ['normal','cache','pending','policy','offline']){await exercise(mode);console.log('PASS',mode)}await protection();console.log('PASS stale roster + wallet')})().catch(e=>{console.error(e);process.exitCode=1});
function rosterTest(){
 const wrap={scrollLeft:9,scrollTop:422,set innerHTML(v){this.scrollTop=0;this.scrollLeft=0;this.text=v}};
 const state={users:[{id:'removed',name:'old',coupons:12}],selectedUserIds:['removed'],currentView:'ADMIN_DASHBOARD',adminUserSearch:'sample'};
 const c={state,window:{addEventListener(){}},console,app:{querySelector:()=>wrap},adminUserSearchIsComposing:false,dashboardTouchInteraction:null,updateAdminUserSelection(){},renderAdminUsersTableContent:()=>state.users.map(x=>x.coupons).join(','),refreshFromShared(){},applyVerifiedCouponBalancesToStateUsers(){},isAdminUserSearchActiveForRemoteRender:()=>true,captureAdminUsersListScrollPosition(){},restoreAdminUsersListScrollPosition(){}};
 vm.createContext(c);
 for(const key of ['HaetsalCloudStore','HaetsalSharedStore'])vm.runInContext(extract(source,'window.'+key+' = (function(){','</script>'),c);
 vm.runInContext(extract(source,'    let hasServerRoster','    let statusReadGeneration')+extract(source,'    function updateAdminUsersSearchResults','    function formatCouponRecalcConfirmedDate')+extract(source,'    if(window.HaetsalCloudStore && window.HaetsalCloudStore.subscribeShared){','    if(window.HaetsalCloudStore && window.HaetsalCloudStore.subscribeSyncStatus){'),c);
 const apply=(users,fromCache=false)=>c.window.HaetsalCloudStore.applyRemote('shared',{users},{fromCache,hasPendingWrites:false});
 const users=Array.from({length:140},(_,i)=>({id:'id'+i,name:'sample'+i,coupons:23}));
 apply(users);apply(users.map(x=>({...x,coupons:22})));apply(users,true);
 assert.throws(()=>apply([users[0],users[0]]));assert.throws(()=>apply([]));
 assert.equal(state.users.length,140);assert.equal(state.users[0].coupons,22);assert.equal(state.selectedUserIds.length,0);
 assert.equal(state.adminUserSearch,'sample');assert.equal(wrap.scrollTop,422);assert.equal(wrap.scrollLeft,9);assert(wrap.text.startsWith('22,'));
 console.log('PASS server roster, removal, stale cache, search and scroll (synthetic DOM)');
}
rosterTest();

async function staffCases(){
 let last,fail=true,id=0,adds=0,saves=0;
 const tState={data:{staff:[{id:'one'}]},addStaffName:'alpha',addStaffBulk:'beta,gamma'};
 const w={OrderModule:{deleteTumblerStaff:async()=>{if(fail)throw Error('failed');return true}},
 HaetsalNewUserInitialCouponAtomic:{createUsers:async users=>{if(fail)throw Error('failed');adds+=users.length;return {sharedData:{users}}}},
 HaetsalCloudStore:{applyRemote(){}}};
 const c={window:w,tState,uid:()=>String(++id),findStaff:()=>tState.data.staff[0],tumblerList:()=>[],render(){},refreshFromShared(){},saveData:async opts=>{assert(opts.inventoryOnly);saves++},showAlert:x=>last=x};
 vm.runInNewContext(extract(source,'  let staffWritePending','  function addHoliday()'),c);
 await c.deleteStaff('one');assert.equal(last,'삭제 확인 필요');assert.equal(tState.data.staff.length,1);
 await c.addStaffSingle();assert.equal(tState.addStaffName,'alpha');assert.equal(saves,0);
 fail=false;await c.addStaffSingle();await c.addStaffBulk();assert.equal(adds,3);
 await c.deleteStaff('one');assert.equal(last,'삭제 완료');assert.equal(tState.data.staff.length,0);assert.equal(saves,3);
 console.log('PASS staff create single/bulk and delete success/failure');
}
staffCases().catch(e=>{console.error(e);process.exitCode=1});

async function deleteCacheCase(){
 const old={id:'old',name:'sample',dept:'team',coupons:0}, keeper={id:'keep',name:'fixture',coupons:2};
 let data={users:[old,keeper]},status={};
 const c={window:{},db:{},console,assertAdminRecordsAccess(){},auth:{currentUser:{uid:'admin'}},sanitizeCouponRecalcDocPart:x=>x,doc:(_,col)=>col,cloudDocRefs:{shared:'shared'},unwrapCouponRecalcDocData:x=>x.data(),buildPayload:x=>x,serverTimestamp:()=>1};
 c.getDocFromServer=async ref=>({exists:()=>true,data:()=>ref==='shared'?data:status,metadata:{fromCache:false,hasPendingWrites:false}});
 c.runTransaction=(_,f)=>f({get:c.getDocFromServer,set:(ref,value)=>{if(ref==='shared')data=value;if(ref==='haetsalUserAccountStatus')status=value}});
 vm.createContext(c);
 for(const key of ['HaetsalCloudStore','HaetsalSharedStore'])vm.runInContext(extract(source,'window.'+key+' = (function(){','</script>'),c);
 vm.runInContext(extract(source,'  async function deleteAdminUser(','  async function readMaterialSupportRecords('),c);
 const store=c.window.HaetsalCloudStore;
 store.applyRemote('order',{users:[old,keeper]});
 const result=await c.deleteAdminUser('old','fixture','sample',{expectedCoupons:0});
 store.applyRemote('shared',result.sharedData,result.sharedMetadata);
 const sync=()=>c.window.HaetsalSharedStore.syncTumblerData({staff:[old],tumblers:[]},{saveShared:false}).staff.map(x=>x.id).join(',');
 assert.equal(sync(),'keep');
 assert(data.deletedUserIds.old);assert(data.deletedUserKeys['sample\x01team']);
 data.users.push({...old,id:'new'});store.applyRemote('shared',data,result.sharedMetadata);
 assert.equal(sync(),'keep,new');
 console.log('PASS real deletion transaction + stale order and staff cache + distinct re-registration ID');
}
deleteCacheCase().catch(e=>{console.error(e);process.exitCode=1});
