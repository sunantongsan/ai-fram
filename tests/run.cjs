// Headless tests: runs the bundled game in a fake DOM and plays a full rice cycle.
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const root = path.resolve(__dirname, '..');
require('../scripts/bundle.cjs').bundle();
function fake() { const f = function () { return fake(); }; return new Proxy(f, { get(t, k) { if (k === Symbol.toPrimitive) return () => 0; if (k === 'classList') return { add() {}, remove() {}, toggle() {}, contains() { return false; } }; if (k in t) return t[k]; return t[k] = fake(); }, set(t, k, v) { t[k] = v; return true; }, apply() { return fake(); } }); }
const els = {}, store = {};
let clock = 1_800_000_000_000;
const FakeDate = class extends Date { constructor(...a) { a.length ? super(...a) : super(clock); } static now() { return clock; } };
const ctx = { console, Math, Date: FakeDate, JSON, Map, Set, Object, Array, Number, String, Boolean, Promise, setTimeout: (f) => f(), clearTimeout() {}, isNaN, parseInt, parseFloat, Infinity,
  location: { search: '?test' }, localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); } },
  requestAnimationFrame: () => 0, Image: undefined, devicePixelRatio: 1, innerWidth: 390, innerHeight: 800,
  document: { getElementById: id => els[id] || (els[id] = fake()), createElement: () => fake(), addEventListener() {}, querySelectorAll: () => [], hidden: false } };
ctx.window = ctx; ctx.addEventListener = () => {};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'web/game.js'), 'utf8'), ctx, { filename: 'game.js' });
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
const g = s => vm.runInContext(s, ctx);
const run = ms => { const end = clock + ms; while (clock < end) { const dt = Math.min(250, end - clock); clock += dt; g(`tick(${clock},${dt})`); } };
g('Math.random=(function(){var s=7;return function(){s=(s*16807)%2147483647;return s/2147483647;};})()');

ok(g('window.farmReady===true'), 'boot finished');
ok(g('D.plots.filter(p=>p.owned).length===3 && D.inv.seed===3'), 'starts with 3 rai and 3 seedling sets');
ok(g('order("plant",0)') !== '', 'cannot plant before ploughing');
ok(g('order("plow",0)') === '' && g('order("plow",1)') === '', 'buffalo takes two ploughing orders');
run(120000);
ok(g('D.plots[0].st==="plowed" && D.plots[1].st==="plowed"'), 'buffalo walks over and ploughs both plots');
ok(g('order("plant",0)') === '' && g('D.inv.seed===2'), 'planting reserves a seedling set');
run(60000);
ok(g('D.plots[0].st==="grow"'), 'farmer plants the plot');
// keep the paddy watered while it grows
for (let i = 0; i < 20 && g('D.plots[0].st') === 'grow'; i++) { g('if(D.plots[0].water<60)order("water",0)'); g('if(D.plots[0].weeds)order("weed",0)'); run(30000); }
ok(g('D.plots[0].st==="ripe"'), 'rice ripens');
const est = g('plotYield(D.plots[0],Date.now())');
ok(est > 350 && est <= 450, 'expected yield is near 450 kg/rai (' + Math.round(est) + ')');
ok(g('order("harvest",0)') === '', 'harvest ordered');
run(60000);
ok(g('D.barn.kg>300 && D.barn.moist>=24 && D.plots[0].st==="stubble"'), 'harvest lands in the barn, wet (' + g('Math.round(D.barn.kg)') + ' kg @ ' + g('Math.round(D.barn.moist)') + '%)');
// moisture deduction and drying
const wetQuote = g('millQuote(100)/100'), price = g('millPrice()');
ok(wetQuote < price * 0.85, 'wet paddy is docked at the mill');
g('var _dayStart=dayStart;dayStart=function(){};D.rain=0;D.rainWarn=0;toYard()'); run(200000); g('dayStart=_dayStart');
ok(g('D.yard.moist<=16 || D.rain>Date.now()'), 'drying yard lowers moisture');
g('D.rain=0;D.yard.moist=14;toBarn()');
ok(Math.abs(g('millQuote(100)/100-millPrice()')) < 0.01, 'dry paddy gets the full price');
// mill sale goes through the queue
const money0 = g('D.money'), kg = g('Math.floor(D.barn.kg/2)');
ok(g(`sellMill(${kg},Date.now())`) === true && g('!!D.mill.queue'), 'cart joins the mill queue');
ok(g(`sellMill(10,Date.now())`) === false, 'only one cart at a time');
run(130000);
ok(g('D.mill.queue===null') && g('D.money') > money0 + kg * 7, 'mill pays after the queue');
// co-op: locked at level 1, loan needs the ad flow
g('D.lvl=2');
ok(g('takeLoan(99999)') === true && g('D.coop.loan.amt===loanLimit() && D.coop.loan.owed===Math.round(loanLimit()*1.1)'), 'loan capped at the limit with 10% interest');
ok(g('takeLoan(1)') === false, 'only one loan at a time');
g('D.coop.loan.dueDay=D.day-1;var before=D.money;var got=pay(1000);');
ok(g('got===500 && D.money===before+500'), 'overdue loan withholds half of sales');
g('D.money+=100000;repayLoan(D.money)');
ok(g('D.coop.loan===null'), 'loan repaid');
const coopKg = g('Math.floor(D.barn.kg)');
ok(g(`sellCoop(${coopKg},Date.now())`) && g('D.coop.pending.length===1'), 'co-op pays tomorrow');
run(310000);
ok(g('D.coop.pending.length===0'), 'co-op payment arrives the next day');
// offline catch-up
g('order("plow",2)'); const t0 = clock; clock += 3600000;
const rep = g(`catchUp(${t0},${clock})`);
ok(g('D.plots[2].st==="plowed"') && rep.ms === 3600000, 'offline hour is simulated');
ok(g('D.market.day===dayIndex(Date.now())'), 'market day follows the clock after offline time');
// rewarded ads in the browser build are simulated and grant the reward
g('D.market.peek=false;ACT.adPeek()');
ok(g('D.market.peek===true'), 'peek-tomorrow ad reveals the price');
// rendering code runs without a canvas error
g('cv={width:390,height:800};g=new Proxy({}, {get:(t,k)=>k==="measureText"?()=>({width:10}):k==="createLinearGradient"?()=>({addColorStop(){}}):()=>{} , set:()=>true});VIEW={s:1,ox:0,oy:0,dpr:1}');
let rendered = true; try { g('render(Date.now(),16,0)'); } catch (e) { rendered = false; console.log(e); }
ok(rendered, 'renderer runs');
for (const v of ['intro', 'plot', 'barn', 'mill', 'coop', 'shop', 'news', 'tui']) {
  let fine = true; try { g(`VIEWS.${v}(0,Date.now())`); } catch (e) { fine = false; console.log(e); }
  ok(fine, 'sheet ' + v + ' builds');
}
// Upgrade from 0.1.3, which allowed robot orders at every level.
g(`D=freshSave();D.fieldHand='robot';D.plots[0].st='plowed';D.inv.seed=1;
   D.tasks.robot=[{kind:'plant',plot:0,done:400},{kind:'fert',plot:1,dung:true,done:0}];save();boot()`);
ok(g("!robotReady() && D.fieldHand==='farmer' && !D.tasks.robot.length && D.inv.seed===2 && D.inv.dung===2"), 'locked robot releases legacy orders and refunds their supplies');
g('boot();ACT.useRobot();ACT.fieldHand("robot")');
ok(g("D.inv.seed===2 && D.inv.dung===2 && D.fieldHand==='farmer' && order('plant',0,'robot')!=='' && !VIEWS.robot()"), 'locked robot rejects direct selection and orders without another refund');
g("D.lvl=2;var savedMoney=D.money;gainXp(xpNeed(2))");
ok(g("robotReady() && D.money===savedMoney && VIEWS.level().body.includes('ได้รับเจ้าหัวมันฟรี') && !grantRobotReward()"), 'level three grants one free robot and announces it');
g("save();ROBOT_LAUNCH_PROMO=false;boot()");
ok(g("robotReady() && !buyUpgrade('robot') && D.money===savedMoney"), 'earned robot survives end of offer and reload');
g("D=freshSave();D.lvl=2;D.money=20000");
ok(!g("buyUpgrade('robot')"), 'paid robot requires level three');
g("gainXp(xpNeed(2));D.money=14999");
ok(g("!robotReady() && !buyUpgrade('robot') && D.money===14999"), 'post-promotion level three requires full price');
g("D.money=15000");
ok(g("buyUpgrade('robot') && robotReady() && D.money===0 && !buyUpgrade('robot')"), 'paid robot costs exactly 15000 once');
g("ROBOT_LAUNCH_PROMO=true;D=freshSave();D.lvl=4;save();boot()");
ok(g("robotReady() && D.money===1500"), 'existing higher-level farm receives launch reward at boot');
ok(g("jobTime('plow')===36000 && jobTime('plant')===28800 && jobTime('water')===9600 && jobTime('fert')===9600 && jobTime('weed')===12000 && jobTime('harvest')===36000"), 'field work takes 20 percent longer');
ok(g("robotSlots()===1 && D.up.robot===1 && !buyUpgrade('robot')"), 'starter house has one robot berth');
g("D.money=34500;ACT.facility('house');ACT.upg('robot');ACT.upg('robot')");
ok(g("D.up.robot===2 && D.money===15000 && !grantRobotReward()"), 'launch gift plus one paid robot caps the farm at two');
g("D.plots[0].st=D.plots[1].st='plowed';ACT.fieldHand('robot');ACT.job('plant:0');ACT.useRobot('robot2');ACT.job('plant:1');save();boot()");
ok(g("D.fieldHand==='robot2' && VIEWS.robot('robot2').body.includes('แปลง 2') && D.tasks.robot.length===1 && D.tasks.robot2.length===1 && D.inv.seed===1"), 'independent robot orders survive reload');
ok(g("hitTest(L.home.robot2.x,L.home.robot2.y).i==='robot2' && VIEWS.shop(0,now()).body.includes('ครบ 2 ตัวแล้ว')"), 'second robot is selectable and the shop displays the limit');
run(16000);
ok(g("D.tasks.robot[0].done>0 && D.tasks.robot2[0].done>0"), 'both robots work at the same time');
run(24000);
ok(g("D.plots[0].st==='grow' && D.plots[1].st==='grow'"), 'both plots finish independently');
g("ROBOT_LAUNCH_PROMO=false;D=freshSave();D.lvl=3;D.money=34500;upgradeFacility('house')");
ok(g("buyUpgrade('robot') && buyUpgrade('robot') && !buyUpgrade('robot') && D.up.robot===2 && D.money===0"), 'two robots cost 30000 after the launch offer');
g("delete D.tasks.robot2;D.up.robot=1;save();boot()");
ok(g("robotReady() && !robotReady('robot2') && D.tasks.robot2.length===0"), 'a pre-update save keeps its one robot');
g("D=freshSave();ensureMarket(now());ACT.start();openLessonTarget();refreshSheet(true)");
ok(g("sheetView==='plot' && sheetArg===0 && sheetHtml.includes('lesson-target') && farmLesson().number===1"), 'first lesson opens a real field and points to the plough button');
g("ACT.job('plow:0')");
ok(g("!farmLesson().action && farmLesson().number===1"), 'queued work has a waiting instruction');
g("D.plots[0].st='plowed';D.tasks.buffalo=[];D.inv.seed=0");
ok(g("farmLesson().view==='shop' && farmLesson().number===2"), 'lesson explains how to recover when seedlings run out');
g("D.plots[0].st='grow';D.plots[0].water=40");
ok(g("farmLesson().action==='water' && farmLesson().number===3"), 'growing rice teaches irrigation');
g("D.plots[0].st='ripe'");
ok(g("farmLesson().action==='harvest' && farmLesson().number===4"), 'ripe rice teaches harvesting');
g("D.barn.kg=400;D.barn.moist=24");
ok(g("farmLesson().action==='toYard' && farmLesson().number===5"), 'wet rice teaches drying');
g("ACT.toYard();D.yard.moist=15;ACT.toBarn();save();boot()");
ok(g("farmLesson().action==='sellMill' && farmLesson().number===6"), 'returned rice resumes the selling lesson after reload');
g("ACT.sellMill('1');finishMill(false)");
ok(g("!farmLesson()"), 'first completed sale ends the tutorial');
g("ROBOT_LAUNCH_PROMO=true;D=freshSave();gainXp(xpNeed(1)+xpNeed(2));save();boot();openLevelNotice()");
ok(g("sheetView==='level' && D.levelNotice.from===2 && D.levelNotice.lvl===3 && sheetHtml.includes(baht(UPGRADES.plow.price)) && sheetHtml.includes(baht(PLOT_BUY[4].cost)) && sheetHtml.includes('ได้รับเจ้าหัวมันฟรี')"), 'multiple level unlocks retain accurate item prices and can be read after restart');
g("ACT.visitUnlock(unlocksFor(2,3,true).links.findIndex(l=>l.view==='plot' && l.arg===4))");
ok(g("sheetView==='plot' && sheetArg===4 && !D.levelNotice && !D.plots[4].owned"), 'unlock shortcut opens the correct purchase screen without spending');
g("D=freshSave();D.lvl=3;D.up.robot=2;D.plots[1].st='ripe';D.plots[2].st='plowed';delete D.starterGemsGranted;delete D.gems;delete D.clockFrom;delete D.clockUntil;save();boot()");
ok(g("D.gems===100 && D.clockUntil===0 && D.money===1500"), 'legacy farms receive starting gems, keep cash and retain an idle clock');
g("window.FarmAds={showRewarded:function(){}};ACT.clockAd();farmAdResult('closed');ACT.clockAd();farmAdResult('unavailable')");
ok(g("D.clockUntil===0"), 'dismissed or unavailable video grants no time');
g("ACT.clockAd();farmAdResult('earned');var videoEnd=D.clockUntil;ACT.clockAd();farmAdResult('earned')");
ok(g("videoEnd===now()+15*60000 && D.clockUntil===videoEnd+15*60000"), 'earned videos add fifteen minutes and extend an active shift');
g("D.gems=100;openSheet('clock');ACT.clockOffer();ACT.clockBuy();ACT.clockBuy()");
ok(g("D.gems===0 && D.clockUntil===videoEnd+45*60000"), 'confirmed gem purchase extends time once');
g("runWorkClock(now())");
ok(g("D.tasks.buffalo[0].kind==='plow' && D.tasks.farmer[0].kind==='harvest' && D.tasks.robot[0].kind==='plant' && !D.tasks.robot2.length && D.inv.seed===2"), 'workers split jobs across owned plots and reserve materials once');
g("var reserved=D.inv.seed;runWorkClock(now()+3000)");
ok(g("D.inv.seed===reserved && D.tasks.farmer.length===1 && D.tasks.robot.length===1"), 'automatic orders preserve existing queues');
g("D=freshSave();D.clockFrom=now()-2000;D.clockUntil=now();runWorkClock(now())");
ok(g("!D.tasks.buffalo.length"), 'no new jobs at expiry');
g("extendWorkClock(1,now());save();boot();var startTime=now()");
clock += 24000; g("boot()");
ok(g("D.clockUntil===startTime+60000 && D.tasks.buffalo.length===1 && D.tasks.buffalo[0].done>0"), 'short offline shifts progress and keep their expiry across restart');
g("D=freshSave();D.clockFrom=now();D.clockUntil=now()+60000;var longStart=now();");
clock += 9*3600000; g("catchUp(longStart,now())");
ok(g("D.stats.plowed>0 && D.stats.plowed<=2 && now()>D.clockUntil"), 'a short shift is simulated before expiration during a long absence');
g("D=freshSave();D.plots[0].st='plowed';D.inv.seed=0;D.money=900;var m=D.money;extendWorkClock(1,now());runWorkClock(now())");
ok(g("D.money===m && !D.tasks.farmer.length && !D.plots[3].owned && !D.tasks.robot.length"), 'no automatic purchases or locked helpers');
g("D=freshSave();var cash=D.money;var gift=D.gems;buyClockTime(now());save();boot()");
ok(g("cash===1500 && gift===100 && D.gems===0 && !buyClockTime(now())"), 'one starting grant buys one clock and stays spent after reload');
g("D=freshSave();delete D.starterGemsGranted;D.gems=35;D.up.robot=2;D.lvl=3;save();boot();boot()");
ok(g("D.gems===135 && robotSlots()===2 && D.up.robot===2 && D.money===1500"), 'two existing robots keep their berths and legacy gem balances migrate once');
g("D.money=20000;var initial=D.money;var kg=plotYield(D.plots[0],now());");
ok(g("!upgradeFacility('field',3) && upgradeFacility('field',0) && !upgradeFacility('field',0) && Math.abs(plotYield(D.plots[0],now())/kg-1.1)<1e-8 && !D.plots[1].improved && D.money===initial-FACILITIES.field.price"), 'field improvement affects and charges only one owned plot');
ok(g("upgradeFacility('barn') && barnLossRate()===0.005 && !upgradeFacility('barn')"), 'upgraded granary halves daily spoilage');
g("D.up.cat=1;D.barn.kg=3000");
ok(g("barnLossRate()===0.001 && !upgradeFacility('yard') && yardCapacity()===1500"), 'cat stacks with granary and drying-yard unlock checks level');
g("D.lvl=4;upgradeFacility('yard')");
ok(g("toYard()===2250 && D.barn.kg===750 && D.yard.kg===2250"), 'upgraded drying yard accepts its full increased capacity');
g("D=freshSave();ensureMarket(now());hud(now());var land4=plotCenter(3)");
ok(g("$('coop-button').hidden && !hitTest(L.coop.x,L.coop.y) && !hitTest(land4.x,land4.y) && !VIEWS.shop(0,now()).body.includes('data-act=\"upg\"')"), 'first farm hides unopened map destinations and prevents locked purchases');
g("gainXp(xpNeed(1));hud(now())");
ok(g("!$('coop-button').hidden && hitTest(L.coop.x,L.coop.y).k==='coop' && hitTest(land4.x,land4.y).i===3 && VIEWS.shop(0,now()).body.includes(UPGRADES.plow.name)"), 'level two reveals matching map and shop destinations');
g("D.levelNotice=null;gainXp(xpNeed(2))");
ok(g("VIEWS.level().body.includes('เข้าสู่เฟส 2') && VIEWS.shop(0,now()).body.includes(FACILITIES.house.name) && !VIEWS.barn(0,now()).body.includes(FACILITIES.yard.name)"), 'phase two announces and shows only currently unlocked facilities');
g("D.lvl=16");
ok(g("phaseAt(D.lvl).lvl===10 && VIEWS.phases().body.includes('อยู่ในแผน') && VIEWS.shop(0,now()).body.includes('เครื่องนวด') && !buyMachine('thresher')"), 'future equipment is preview-only even on a high-level save');
g("D=freshSave();D.money=3000000;var width1=L.plot(0).w");
ok(g("VIEWS.shop(0,now()).body.includes(MACHINES.tractor.name) && !buyMachine('tractor') && !expandPlot(0,2)"), 'starting shop previews tractors and guards levels');
g("D.lvl=10;var cash=D.money;order('plow',0)");
ok(g("!expandPlot(0,2) && !expandPlot(3,2) && !expandPlot(1,3) && D.money===cash"), 'queued, unowned, and skipped land tiers are rejected');
g("cancelTask('buffalo',0);expandPlot(0,2);var width2=L.plot(0).w");
ok(g("!expandPlot(0,2) && expandPlot(0,3) && !expandPlot(0,4) && D.money===cash-18000 && width1<width2 && width2<L.plot(0).w && L.plot(1).w===width1"), 'existing parcel expands on screen twice and charges once per tier');
g("var large=D.plots[0];large.st='ripe';large.ripeAt=now();");
ok(g("plotYield(large,now())===1350 && jobTime('harvest',0)===3*T.harvest && !canResize(large)"), 'three rai give three times base harvest and field work');
g("large.st='plowed';D.inv.seed=2");
ok(g("order('plant',0)!=='' && D.inv.seed===2"), 'large plots require enough seedlings');
g("D.inv.seed=3;order('plant',0)");
ok(g("D.inv.seed===0 && D.tasks.farmer[0].seeds===3"), 'plant orders reserve one seed set per rai');
g("cancelTask('farmer',0);D.plots[1].st='dry';order('plow',1);var funds=D.money");
ok(g("D.inv.seed===3 && buyMachine('tiller') && !activeMachine() && !choosePlower('tiller') && !buyMachine('tiller') && D.money===funds-450000"), 'buying once preserves the current queued plower');
g("cancelTask('buffalo',0);choosePlower('tiller')");
ok(g("workerSpeed('buffalo',now())===2 && buyMachine('tractor') && workerSpeed('buffalo',now())===3"), 'owned tractors apply their actual field speeds');
g("save();boot();D.money=0");
ok(g("D.plower==='tractor' && plotRai(D.plots[0])===3 && !expandPlot(1,2) && choosePlower('buffalo') && !activeMachine()"), 'sizes and selection persist, insufficient money is safe, buffalo can return');
g("D=freshSave();ensureMarket(now());D.lvl=6;D.barn={kg:2700,moist:15};D.market.price=10;D.mill.promo=0;D.money=0;var adViews=0;delete window.FarmAds;ACT.videoSale('mill')");
ok(g("D.barn.kg===2700 && !D.mill.queue && !window.farmAdResult && VIEWS.mill(null,now()).body.includes('ดูได้ในแอป Android')"), 'public browser cannot simulate a paid sale bonus');
g("window.FarmAds={showRewarded:function(){adViews++}};ACT.videoSale('mill');ACT.videoSale('coop');farmAdResult('closed');ACT.videoSale('mill');farmAdResult('unavailable')");
ok(g("adViews===2 && D.money===0 && D.barn.kg===2700 && !D.mill.queue && !D.coop.pending.length"), 'closed, unavailable and overlapping rewarded sales spend no rice');
g("ACT.videoSale('mill');var earned=window.farmAdResult;D.market.price=8;earned('earned');earned('earned')");
ok(g("D.barn.kg===1350 && D.mill.queue.value===40500 && D.money===0 && D.mill.queue.video"), 'one completed video reserves only the advertised lot at its original price');
g("save();boot();economyTick(D.mill.queue.at);economyTick(now());");
ok(g("D.money===40500 && D.stats.sold===1350 && !D.mill.queue"), 'boosted mill receipt settles exactly once after restart');
g("var coBase=coopQuote(1350);ACT.videoSale('coop');farmAdResult('earned');save();boot();");
ok(g("D.coop.pending[0].amt===3*Math.round(coBase) && D.barn.kg===0 && D.coop.yearSales===coBase && D.money===40500"), 'co-op grants bonus on sale proceeds alone and respects normal payout timing');
g("economyTick(D.coop.pending[0].at);economyTick(now());");
ok(g("D.money===40500+3*Math.round(coBase) && D.coop.pending.length===0"), 'co-op pays boosted saved receipt only once');
g("D.barn={kg:100,moist:25};var ordinary=Math.round(coopQuote(100));sellCoop(100,now())");
ok(g("D.coop.pending[0].amt===ordinary && !D.coop.pending[0].video"), 'ordinary sales still get the moisture-adjusted base amount');
g("D.barn={kg:100,moist:25};ACT.videoSale('coop');D.barn.kg=99;farmAdResult('earned')");
ok(g("D.barn.kg===0 && D.coop.pending[1].amt===3*Math.round(99*COOP_PRICE*moistFactor(25))"), 'stock lost during a video never sells twice');
ok(!g('window.farmError'), 'no runtime error');
if (fail) { console.log(fail + ' failed'); process.exit(1); }
console.log('all passed');
