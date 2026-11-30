"use strict";
// ---- src/01-core.js ----
// ทุยฟาร์ม — core: constants, save data, helpers.
// Time is real time (ms). One in-game day = DAY_MS, one farming year = YEAR_DAYS days.
var TEST = /[?&]test\b/.test((window.location && window.location.search) || '');
var SAVE_KEY = 'aifram-save-v1';
var DAY_MS = 300000;              // 5 minutes = 1 day
var YEAR_DAYS = 12;
var OFFLINE_CAP = 8 * 3600000;    // at most 8 hours simulated while away

// Work times (ms) before speed bonuses.
var T = { plow: 36000, plant: 28800, water: 9600, fert: 9600, weed: 12000, harvest: 36000 };
var GROW_MS = 360000;             // seedling to ripe with enough water
var BASE_YIELD = 450;             // kg paddy per rai (ไร่), a typical Thai yield
var YARD_CAP = 1500;              // drying yard (ลานตาก) capacity, kg
var DRY_STEP_MS = 15000;          // drying yard: -1% moisture every 15 s
var DRY_MIN = 14;
var MILL_BASE = 10;               // ฿ per kg paddy at 15% moisture
var SALE_VIDEO = { multiplier: 3, maxKg: 1350 };
var COOP_PRICE = 9.6;             // co-op guaranteed price
var SEASON = [1.05, 1.08, 1.1, 1.08, 1.04, 1.0, 0.98, 0.96, 0.92, 0.88, 0.9, 0.98];
var SEASON_NAME = ['ต้นฝน', 'ต้นฝน', 'ข้าวขาดตลาด', 'ข้าวขาดตลาด', 'กลางฤดู', 'กลางฤดู', 'ข้าวตั้งท้อง', 'ข้าวตั้งท้อง', 'หน้าเกี่ยว', 'หน้าเกี่ยว', 'หน้าเกี่ยว', 'ปลายปี'];

// Field plots: 2 columns x 3 rows. The first 3 rai are owned at the start.
var PLOT_BUY = [0, 0, 0, { cost: 4000, lvl: 2 }, { cost: 7000, lvl: 3 }, { cost: 12000, lvl: 4 }];

var LAND_EXPANSION = {
  2: { lvl: 4, price: 6000 },
  3: { lvl: 6, price: 12000 }
};
function plotRai(p) { return p.rai || 1; }
var MACHINES = {
  tiller: { name: 'ควายเหล็ก (รถไถเดินตาม)', lvl: 6, price: 450000, plow: true, speed: 2, desc: 'ไถเร็ว 2 เท่าของเวลาไถมาตรฐาน' },
  tractor: { name: 'รถไถใหญ่', lvl: 10, price: 1800000, plow: true, speed: 3, desc: 'ไถเร็ว 3 เท่าของเวลาไถมาตรฐาน' },
  thresher: { name: 'เครื่องนวดข้าว', icon: '🌾', lvl: 7, price: 700000, desc: 'นวดรวงที่คนหรือหุ่นเกี่ยว กู้เมล็ดเพิ่ม 10% · 20 วินาทีต่อไร่' },
  planter: { name: 'หุ่นดำนา', icon: '🤖', lvl: 10, price: 2200000, jobs: ['plant'], speed: 3, desc: 'ลงกล้าตามแถวเร็ว 3 เท่า ใช้กล้าจากคลัง 1 ชุดต่อไร่' },
  drone: { name: 'โดรนเกษตร', icon: '🛸', lvl: 12, price: 2600000, jobs: ['weed', 'fert'], speed: 3, desc: 'บินหว่านปุ๋ยและกำจัดวัชพืชเร็ว 3 เท่า หว่านปุ๋ยใช้ปุ๋ยจากคลัง' },
  dryer: { name: 'เครื่องอบข้าว', icon: '♨️', lvl: 12, price: 2800000, desc: 'อบข้าวจากยุ้งได้แม้ฝนตก สูงสุด 1,350 กก. ต่อรอบ ลดความชื้นเหลือ 15%' },
  harvester: { name: 'รถเกี่ยวข้าว', icon: '🌾', lvl: 12, price: 3200000, jobs: ['harvest'], speed: 4, desc: 'เกี่ยวเร็ว 4 เท่า พร้อมนวดในตัว ได้เมล็ดเพิ่ม 10% แล้วส่งเข้ายุ้ง' }
};
var FIELD_MACHINES = Object.keys(MACHINES).filter(function (key) { return MACHINES[key].jobs; });
var DRYER_CAPACITY = 1350;
var THRESH_RECOVERY = 1.10;
// Thai reference prices match Nova's current six catalogue tiers. Tui grants five
// gems per Nova unit so the first pack contains 5,000. These are preview values.
var GEM_PACKS = {
  tui_gems_5000:   { name: 'ถุงเพชรเล็ก', gems: 5000, priceThb: 30 },
  tui_gems_10500:  { name: 'ถุงเพชรใหญ่', gems: 10500, priceThb: 59 },
  tui_gems_18000:  { name: 'กล่องเพชรเล็ก', gems: 18000, priceThb: 99 },
  tui_gems_38000:  { name: 'กล่องเพชรใหญ่', gems: 38000, priceThb: 199 },
  tui_gems_80000:  { name: 'หีบเพชรเล็ก', gems: 80000, priceThb: 399 },
  tui_gems_170000: { name: 'หีบเพชรใหญ่', gems: 170000, priceThb: 799 }
};
var FARM_MONEY_PER_GEM = 6;
// Items. price = normal shop price; coop members pay 20% less at the co-op.
var ITEMS = {
  seed:  { name: 'กล้าข้าว (1 ไร่)', icon: '🌱', price: 300, desc: 'ใช้ดำนา 1 ไร่' },
  fert:  { name: 'ปุ๋ยเคมี', icon: '🧪', price: 250, desc: 'ผลผลิต +25% ต่อรอบ' },
};
// The launch promotion stays open until a content patch switches this flag off.
var ROBOT_LAUNCH_PROMO = true;
var UPGRADES = {
  robot:  { name: 'เจ้าหัวมัน', icon: '🤖', price: 15000, lvl: 3, desc: 'ผู้ช่วยทำนาที่รับงานพร้อมลุงมีได้' },
  plow:   { name: 'คันไถเหล็กใหม่', icon: '⚙️', price: 1500, lvl: 2, desc: 'ควายไถเร็วขึ้น 50%' },
  sickle: { name: 'เคียวคม', icon: '🔪', price: 1200, lvl: 2, desc: 'เกี่ยวข้าวเร็วขึ้น 50%' },
  scare:  { name: 'หุ่นไล่กา', icon: '🎎', price: 800, lvl: 2, desc: 'กันนกกินข้าวสุก' },
  cat:    { name: 'แมวเฝ้ายุ้ง', icon: '🐈', price: 1500, lvl: 3, desc: 'ลดหนูและมอดในยุ้งฉาง' },
  pump:   { name: 'เครื่องสูบน้ำ', icon: '🚿', price: 3500, lvl: 4, desc: 'ไขน้ำเร็ว + หน้าแล้งน้ำลดช้าลง' },
};
// One purchase upgrades a facility from tier 1 to tier 2.
var FACILITIES = {
  house: { name: 'ต่อเติมบ้านลุงมี', lvl: 3, price: 4500, benefit: 'เพิ่มที่พักหุ่นจาก 1 เป็น 2 ตัว' },
  field: { name: 'ปรับคันนาและบำรุงดิน', lvl: 3, price: 2200, benefit: 'ผลผลิตพื้นฐานแปลงนี้เพิ่ม 10%' },
  barn: { name: 'เสริมพื้นและผนังยุ้ง', lvl: 3, price: 3500, benefit: 'ลดข้าวที่เสียจากหนูและมอดลงครึ่งหนึ่ง' },
  yard: { name: 'ขยายลานตาก', lvl: 4, price: 4000, benefit: 'เพิ่มพื้นที่ตากจาก 1,500 เป็น 2,250 กก.' }
};
// Future phases stay in the plan until their gameplay ships.
var FARM_PHASES = [
  { lvl: 1, name: 'นาสามไร่', live: true, detail: 'ไถ ดำนา เกี่ยว ตาก และขายข้าวล็อตแรก' },
  { lvl: 3, name: 'ตั้งหลัก', live: true, detail: 'เลี้ยงหุ่นช่วยงาน ต่อเติมบ้าน ปรับคันนา เสริมยุ้ง และขยายลานตาก' },
  { lvl: 6, name: 'เครื่องทุ่นแรง', live: true, detail: 'ใช้ควายเหล็กไถนาและขยายแปลงเดิมได้ถึง 3 ไร่ • เริ่มใช้เครื่องนวดข้าวที่เลเวล 7' },
  { lvl: 10, name: 'ลุงมีเป็นผู้จัดการ', live: true, detail: 'ใช้รถไถใหญ่แทนเจ้าทุย • ใช้หุ่นดำนาเฉพาะทางลงกล้าตามแถว' },
  { lvl: 12, name: 'เครื่องจักรครบวงจร', live: true, detail: 'โดรนดูแลข้าว รถเกี่ยวพร้อมนวด และเครื่องอบข้าวพร้อมขาย' },
  { lvl: 16, name: 'ฟาร์มอัตโนมัติ', detail: 'แผนงานรายแปลง เซ็นเซอร์น้ำ และแนวคิดให้ลุงมีสร้างโรงสีของตัวเอง' }
];
function phaseAt(level) {
  var current = FARM_PHASES[0];
  for (var phase of FARM_PHASES) if (phase.live && level >= phase.lvl) current = phase;
  return current;
}
function plotVisible(p) { return p.owned || D.lvl >= PLOT_BUY[p.id].lvl; }
function coopOpen() { return D.lvl >= 2; }

function xpNeed(lvl) { return Math.round(120 * Math.pow(lvl, 1.5)); }
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function rnd(a, b) { return a + Math.random() * (b - a); }
function fmt(n) { return Math.round(n).toLocaleString('en-US'); }
function baht(n) { return '฿' + fmt(n); }
function now() { return Date.now(); }

function newPlot(i) { return { id: i, owned: i < 3, st: 'dry', p: 0, water: 0, weeds: 0, fert: 0, stress: 0, ripeAt: 0, birds: 0 }; }

function freshSave() {
  var t = now();
  return {
    v: 1, start: t, last: t, money: 1500, gems: 100, starterGemsGranted: true, clockFrom: 0, clockUntil: 0, xp: 0, lvl: 1,
    plower: 'buffalo', inv: { seed: 3, fert: 0, dung: 1 }, up: {},
    plots: [0, 1, 2, 3, 4, 5].map(newPlot),
    barn: { kg: 0, moist: 0 }, yard: { kg: 0, moist: 0, dryT: 0 },
    threshLots: [], dryerLot: null,
    tasks: { farmer: [], buffalo: [], robot: [], robot2: [], planter: [], drone: [], harvester: [] }, fieldHand: 'farmer',
    tui: { happy: 60, dungT: 0 },               // เจ้าทุย the buffalo
    day: -1, market: null, events: [], news: [],
    rain: 0, rainWarn: 0, drought: false, fertCost: 1,
    mill: { rel: 0, queue: null, promo: 0 },
    coop: { pending: [], loan: null, sales: 0, yearSales: 0, everLoan: false },
    help: { until: 0, ready: 0, owe: false, awayUntil: 0 },   // ลงแขก
    stats: { harvests: 0, plowed: 0, planted: 0, sold: 0, earned: 0 },
    seen: {}, intro: false,
  };
}

var D = null;
// Visual-effect hooks, filled in by the renderer (no-ops in tests and while catching up offline time).
var SIM_QUIET = false;
var fxHarvest = function () {}, fxCoins = function () {}, fxConfetti = function () {};
function loadSave() {
  try {
    var raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      var s = JSON.parse(raw);
      if (s && s.v === 1) {
        // Existing farms get the welcome gems once, including farms with a zero balance.
        if (!s.starterGemsGranted) {
          s.gems = (Number(s.gems) || 0) + 100;
          s.starterGemsGranted = true;
        }
        if (s.up && s.up.robot >= 2) s.up.house = 1;
        var f = freshSave();
        for (var k in f) if (s[k] === undefined) s[k] = f[k];
        Object.keys(f.tasks).forEach(function (key) { if (!Array.isArray(s.tasks[key])) s.tasks[key] = []; });
        if (s.fieldHand !== 'robot' && s.fieldHand !== 'robot2') s.fieldHand = 'farmer';
        return s;
      }
    }
  } catch (e) {}
  return freshSave();
}
function save() { try { D.last = now(); localStorage.setItem(SAVE_KEY, JSON.stringify(D)); } catch (e) {} }

// The in-game day number since the save started.
function dayIndex(t) { return Math.floor((t - D.start) / DAY_MS); }
function seasonOf(day) { return ((day % YEAR_DAYS) + YEAR_DAYS) % YEAR_DAYS; }

// ---- src/02-econ.js ----
// Economy: rice prices, daily events, the rice mill (โรงสี) and the co-op (สหกรณ์).
var onToast = function () {};      // set by the UI
var onLevelUp = function () {};

function isRobot(who) { return who === 'robot' || who === 'robot2'; }
function robotReady(who) { return D.lvl >= UPGRADES.robot.lvl && D.up.robot >= (who === 'robot2' ? 2 : 1); }
function grantRobotReward() {
  if (!ROBOT_LAUNCH_PROMO || D.lvl < UPGRADES.robot.lvl || D.up.robot) return false;
  D.up.robot = 1;
  return true;
}

function gainXp(n) {
  D.xp += n;
  while (D.xp >= xpNeed(D.lvl)) { D.xp -= xpNeed(D.lvl); D.lvl++; var robotGift = grantRobotReward(); onLevelUp(D.lvl, robotGift); }
}

// A day's base mill price: season x news x noise. Rolled one day ahead so "peek tomorrow" is honest.
function rollPrice(day, newsBias) {
  var p = MILL_BASE * SEASON[seasonOf(day)] * (1 + (newsBias || 0)) * rnd(0.95, 1.05);
  return Math.round(p * 20) / 20;
}
function ensureMarket(t) {
  var day = dayIndex(t);
  if (D.day === day && D.market) return;
  var first = !D.market;
  // Fast-forward every day that passed (offline), firing one day-start per day.
  while (D.day < day) {
    D.day++;
    var bias = D.market ? D.market.nextBias : 0;
    var today = D.market ? D.market.tomorrow : rollPrice(D.day, 0);
    var nextBias = 0;
    D.market = { day: D.day, price: today, tomorrow: 0, nextBias: 0, peek: false };
    if (!first) dayStart(t, D.day === day);
    nextBias = D.market.nextBias;
    D.market.tomorrow = rollPrice(D.day + 1, nextBias);
    first = false;
  }
}

function addNews(text, icon) {
  D.news.unshift({ text: text, icon: icon || '📰', day: D.day });
  if (D.news.length > 12) D.news.length = 12;
}

// Things that happen at the start of each day. `live` = the player is watching (warnings make sense).
function dayStart(t, live) {
  D.drought = false; D.mill.promo = 0; D.fertCost = Math.max(1, D.fertCost - 0.25);
  var s = seasonOf(D.day);
  if (s === 0 && D.day > 0) yearEnd();
  // barn losses: rats and weevils (หนู, มอด)
  if (D.barn.kg > 0) {
    var lost = D.barn.kg * barnLossRate();
    D.barn.kg -= lost;
    if (lost >= 5) addNews('หนูกับมอดกินข้าวในยุ้งไป ' + fmt(lost) + ' กก.' + (D.up.cat ? '' : ' (มีแมวเฝ้ายุ้งจะลดลงมาก)'), '🐀');
  }
  // the barn slowly dries stored paddy
  if (D.barn.kg > 0 && D.barn.moist > 16) D.barn.moist = Math.max(16, D.barn.moist - 1);
  // co-op loan interest when overdue
  var L = D.coop.loan;
  if (L && D.day > L.dueDay) { L.owed = Math.round(L.owed * 1.05); addNews('หนี้สหกรณ์เลยกำหนด! ดอกเบี้ยปรับเพิ่ม 5% และหัก 50% จากเงินขายข้าว', '⚠️'); }
  // neighbours ask for the favour back (ลงแขก)
  if (D.help.owe && Math.random() < 0.6) {
    D.help.owe = false; D.help.awayUntil = t + 40000;
    addNews('เพื่อนบ้านขอแรงคืน ลุงมีไปช่วยดำนาบ้านข้าง ๆ สักพัก', '🤝');
  }
  var r = Math.random();
  if (r < 0.2) { D.rainWarn = live ? t + 12000 : t; addNews('เมฆฝนตั้งเค้า! ถ้ามีข้าวตากอยู่ รีบเก็บเข้ายุ้ง', '🌧️'); }
  else if (r < 0.3) { D.drought = true; addNews('วันนี้แดดจัด ฝนทิ้งช่วง น้ำในนาลดเร็วเป็น 2 เท่า', '☀️'); }
  else if (r < 0.42) { D.market.nextBias = rnd(0.08, 0.15); addNews('ข่าวส่งออกข้าวพุ่ง! ราคาข้าวพรุ่งนี้มีแนวโน้มขึ้น', '📈'); }
  else if (r < 0.54) { D.market.nextBias = -rnd(0.08, 0.15); addNews('ข่าวข้าวล้นตลาด ราคาพรุ่งนี้มีแนวโน้มลง', '📉'); }
  else if (r < 0.62) { D.fertCost = 1.5; addNews('ปุ๋ยขึ้นราคา 50%! ลองใช้ปุ๋ยคอกจากเจ้าทุยแทน', '🧪'); }
  else if (r < 0.72) { D.mill.promo = 0.12; addNews('เถ้าแก่โรงสีเปิดโปร รับซื้อเพิ่ม 12% เฉพาะวันนี้!', '🎉'); }
  else if (r < 0.8) { D.mill.promo = -0.1; addNews('เถ้าแก่โรงสีกดราคา -10% วันนี้ ขายสหกรณ์อาจคุ้มกว่า', '😤'); }
}

function yearEnd() {
  var div = Math.round(D.coop.yearSales * 0.03);
  if (div > 0 && D.lvl >= 2) { pay(div, true); addNews('สหกรณ์ปันผลปลายปี ' + baht(div) + ' (3% ของยอดขายผ่านสหกรณ์)', '💰'); onToast('ได้เงินปันผลสหกรณ์ ' + baht(div), 'gold'); }
  D.coop.yearSales = 0;
}

// Money in. While a co-op loan is overdue, half of every payment goes to the debt.
function pay(amount, noWithhold) {
  amount = Math.round(amount);
  var L = D.coop.loan;
  if (!noWithhold && L && D.day > L.dueDay) {
    var take = Math.min(L.owed, Math.round(amount * 0.5));
    L.owed -= take; amount -= take;
    if (L.owed <= 0) { D.coop.loan = null; onToast('ปลดหนี้สหกรณ์แล้ว!', 'green'); }
    else onToast('สหกรณ์หักหนี้ ' + baht(take), 'red');
  }
  D.money += amount; D.stats.earned += amount;
  return amount;
}
function spend(amount) { amount = Math.round(amount); if (D.money < amount) return false; D.money -= amount; return true; }

function itemPrice(key, atCoop) {
  var p = ITEMS[key].price * (key === 'fert' ? D.fertCost : 1);
  if (atCoop && D.lvl >= 2) p *= 0.8;
  return Math.round(p);
}
function buyItem(key, atCoop) {
  if (!spend(itemPrice(key, atCoop))) return false;
  D.inv[key] = (D.inv[key] || 0) + 1; return true;
}
function exchangeCredit(gems) {
  var credit = gems * FARM_MONEY_PER_GEM;
  if (!Number.isSafeInteger(gems) || gems < 1 || !Number.isSafeInteger(D.gems) || gems > D.gems ||
      !Number.isSafeInteger(credit) || !Number.isSafeInteger(D.money + credit)) return 0;
  return credit;
}
function exchangeGems(gems) {
  var credit = exchangeCredit(gems);
  if (!credit) return false;
  D.gems -= gems;
  D.money += credit;
  return true;
}

function activeMachine() {
  var m = MACHINES[D.plower];
  return m && m.plow && D.up[D.plower] ? m : null;
}
function workerName(who) {
  if (MACHINES[who]) return MACHINES[who].name;
  return who === 'buffalo' && activeMachine() ? activeMachine().name : WORKER_NAME[who];
}
function choosePlower(key) {
  if (D.tasks.buffalo.length) return false;
  if (key !== 'buffalo' && !(MACHINES[key] && MACHINES[key].plow && D.up[key])) return false;
  D.plower = key;
  return true;
}
function buyMachine(key) {
  var m = MACHINES[key];
  if (!Object.prototype.hasOwnProperty.call(MACHINES, key) || D.up[key] || D.lvl < m.lvl || !spend(m.price)) return false;
  D.up[key] = 1;
  if (m.plow) choosePlower(key);
  return true;
}
function canResize(p) {
  return p && p.owned && (p.st === 'dry' || p.st === 'stubble') &&
    !Object.keys(D.tasks).some(function (who) { return D.tasks[who].some(function (q) { return q.plot === p.id; }); });
}
function expandPlot(i, target) {
  var p = D.plots[i], offer = LAND_EXPANSION[target];
  if (!offer || !canResize(p) || plotRai(p) + 1 !== target || D.lvl < offer.lvl || !spend(offer.price)) return false;
  p.rai = target;
  return true;
}
function robotSlots() { return D.up.house ? 2 : 1; }
function yardCapacity() { return D.up.yard ? 2250 : YARD_CAP; }
function barnLossRate() { return (D.up.cat ? 0.002 : 0.01) * (D.up.barn ? 0.5 : 1); }
function upgradeFacility(key, plotId) {
  var facility = FACILITIES[key];
  if (!facility || D.lvl < facility.lvl) return false;
  if (key === 'field') {
    var plot = D.plots[plotId];
    if (!plot || !plot.owned || plot.improved || !spend(facility.price)) return false;
    plot.improved = true;
  } else {
    if (D.up[key] || !spend(facility.price)) return false;
    D.up[key] = 1;
  }
  return true;
}
function buyUpgrade(key) {
  var u = UPGRADES[key];
  var count = Number(D.up[key]) || 0;
  if (key === 'robot' && ROBOT_LAUNCH_PROMO && !count) return false;
  if (count >= (key === 'robot' ? robotSlots() : 1) || D.lvl < u.lvl || !spend(u.price)) return false;
  D.up[key] = count + 1; gainXp(20); return true;
}

// Moisture deduction (หักความชื้น): every point over 15% costs 2% of the price.
function moistFactor(m) { return Math.max(0.7, 1 - Math.max(0, m - 15) * 0.02); }
function millPrice() { return D.market.price * (1 + D.mill.promo) * (1 + Math.min(0.05, D.mill.rel * 0.0005)); }
function harvestSeason() { return SEASON[seasonOf(D.day)] < 0.95; }
function millQueueMs() { return harvestSeason() ? 120000 : 45000; }
function millQuote(kg) { return kg * millPrice() * moistFactor(D.barn.moist); }

// Selling at the mill: the cart joins the queue in front of the mill, paid when it reaches the scale.
function sellMill(kg, t, videoOffer) {
  kg = Math.min(kg, D.barn.kg);
  if (videoOffer) kg = Math.min(Math.floor(kg), videoOffer.kg, SALE_VIDEO.maxKg);
  if (kg < 1 || D.mill.queue) return false;
  var value = videoOffer ? videoSaleValue(kg, videoOffer.unitPrice) : millQuote(kg);
  D.barn.kg -= kg; if (D.barn.kg < 0.5) { D.barn.kg = 0; D.barn.moist = 0; }
  D.mill.queue = { kg: kg, value: value, video: !!videoOffer, moist: D.barn.moist, at: t + millQueueMs(), from: t };
  return true;
}
function finishMill(skipped) {
  var q = D.mill.queue; if (!q) return;
  D.mill.queue = null;
  var got = pay(q.value);
  D.mill.rel += q.kg / 100; D.stats.sold += q.kg;
  gainXp(Math.round(q.kg / 50));
  if (!SIM_QUIET) fxCoins(L.mill, got);
  onToast('โรงสีจ่าย ' + baht(got) + ' (' + fmt(q.kg) + ' กก.)' + (skipped ? ' — แซงคิวแล้ว!' : ''), 'gold');
}

// Selling to the co-op: stable price, money arrives the next day.
function coopQuote(kg) { return kg * COOP_PRICE * moistFactor(D.barn.moist); }
function sellCoop(kg, t, videoOffer) {
  kg = Math.min(kg, D.barn.kg);
  if (videoOffer) kg = Math.min(Math.floor(kg), videoOffer.kg, SALE_VIDEO.maxKg);
  if (kg < 1 || D.lvl < 2) return false;
  var value = videoOffer ? kg * videoOffer.unitPrice : coopQuote(kg);
  D.barn.kg -= kg; if (D.barn.kg < 0.5) { D.barn.kg = 0; D.barn.moist = 0; }
  D.coop.pending.push({ amt: videoOffer ? videoSaleValue(kg, videoOffer.unitPrice) : Math.round(value), video: !!videoOffer, at: t + DAY_MS });
  D.coop.sales += value; D.coop.yearSales += value; D.stats.sold += kg;
  gainXp(Math.round(kg / 50));
  return true;
}

// Freeze the price and maximum quantity shown at the start of a rewarded sale.
function videoSaleOffer(market) {
  if (market !== 'mill' && market !== 'coop') return null;
  if (market === 'mill' && D.mill.queue) return null;
  if (market === 'coop' && !coopOpen()) return null;
  var kg = Math.min(SALE_VIDEO.maxKg, Math.floor(D.barn.kg));
  if (kg < 1) return null;
  var unitPrice = market === 'mill' ? millQuote(1) : coopQuote(1);
  return { market: market, kg: kg, unitPrice: unitPrice };
}
function videoSaleValue(kg, unitPrice) { return Math.round(kg * unitPrice) * SALE_VIDEO.multiplier; }

// Co-op loans: approval needs a video (the caller shows the rewarded ad first).
function loanLimit() { return 3000 + 2000 * Math.max(0, D.lvl - 2); }
function takeLoan(amount) {
  if (D.coop.loan || D.lvl < 2) return false;
  amount = Math.min(amount, loanLimit());
  D.coop.loan = { amt: amount, owed: Math.round(amount * 1.1), dueDay: D.day + 3 };
  D.coop.everLoan = true;
  D.money += amount;
  return true;
}
function repayLoan(amount) {
  var L = D.coop.loan; if (!L) return 0;
  amount = Math.min(amount, L.owed, D.money);
  if (amount <= 0) return 0;
  D.money -= amount; L.owed -= amount;
  if (L.owed <= 0) { D.coop.loan = null; gainXp(30); }
  return amount;
}
function extendLoan() {    // after a video: one more day, +2% interest
  var L = D.coop.loan; if (!L) return false;
  L.dueDay += 1; L.owed = Math.round(L.owed * 1.02); return true;
}

function economyTick(t) {
  ensureMarket(t);
  if (D.mill.queue && t >= D.mill.queue.at) finishMill(false);
  var pend = D.coop.pending;
  for (var i = pend.length - 1; i >= 0; i--) if (t >= pend[i].at) receiveCoop(i);
}
function receiveCoop(index) {
  var sale = D.coop.pending[index];
  if (!sale) return;
  D.coop.pending.splice(index, 1);
  var got = pay(sale.amt);
  if (!SIM_QUIET) fxCoins(L.coop, got);
  onToast('สหกรณ์โอนค่าข้าว ' + baht(got), 'gold');
}

// ---- src/03-sim.js ----
// Simulation: field plots, the two workers (ลุงมี the farmer, เจ้าทุย the buffalo), the drying yard and barn.
// Everything runs from tick(t, dt) so offline time is simulated with the same rules.

// World layout (logical units, 400 x 760). Shared with the renderer.
var L = {
  house: { x: 72, y: 150 }, yard: { x: 200, y: 162, w: 112, h: 58 }, barn: { x: 336, y: 148 },
  home: { farmer: { x: 92, y: 200 }, buffalo: { x: 138, y: 204 }, robot: { x: 269, y: 218 }, robot2: { x: 317, y: 224 },
    planter: { x: 85, y: 618 }, drone: { x: 200, y: 618 }, harvester: { x: 315, y: 618 } },
  plot: function (i) { var scale = 0.76 + (plotRai(D.plots[i]) - 1) * 0.12;
    var w = 174 * scale, h = 110 * scale;
    return { x: 109 + i % 2 * 182 - w / 2, y: 305 + Math.floor(i / 2) * 122 - h / 2, w: w, h: h }; },
  wallow: { x: 46, y: 213 },   // the mud wallow (ปลัก) beside the house
  mill: { x: 92, y: 668 }, coop: { x: 310, y: 668 }, road: 612,
};
function plotCenter(i) { var r = L.plot(i); return { x: r.x + r.w / 2, y: r.y + r.h / 2 }; }

// Which worker does which job.
var JOB = {
  plow: { who: 'buffalo', name: 'ไถนา', icon: '🐃', xp: 6 },
  plant: { who: 'farmer', name: 'ดำนา', icon: '🌱', xp: 6 },
  water: { who: 'farmer', name: 'ไขน้ำเข้านา', icon: '💧', xp: 2 },
  fert: { who: 'farmer', name: 'ใส่ปุ๋ย', icon: '🧪', xp: 3 },
  weed: { who: 'farmer', name: 'ถอนหญ้า', icon: '🌿', xp: 3 },
  harvest: { who: 'farmer', name: 'เกี่ยวข้าว', icon: '🌾', xp: 16 },
};

// Live (non-saved) worker positions for walking.
var WORKER_NAME = { farmer: 'ลุงมี', buffalo: 'เจ้าทุย', robot: 'เจ้าหัวมัน 1', robot2: 'เจ้าหัวมัน 2' };
var W = {};
Object.keys(L.home).forEach(function (who) {
  W[who] = { x: L.home[who].x, y: L.home[who].y, face: 1, moving: false, working: false };
});
var WALK = 70; // units per second

function workerSpeed(who, t) {
  if (MACHINES[who] && MACHINES[who].jobs) return MACHINES[who].speed;
  var s = 1;
  if (t < D.help.until) s *= 3;                                     // ลงแขก: neighbours help
  if (who === 'buffalo') s *= activeMachine() ? activeMachine().speed : 0.8 + D.tui.happy / 250;              // a happy buffalo works faster
  return s;
}
function jobTime(kind, plotId, who) {
  var ms = T[kind];
  if (rowWork(kind) && plotId != null) ms *= plotRai(D.plots[plotId]);
  if (kind === 'plow' && D.up.plow && !activeMachine()) ms /= 1.5;
  if (kind === 'harvest' && D.up.sickle && who !== 'harvester') ms /= 1.5;
  if (kind === 'water' && D.up.pump) ms /= 2;
  return ms;
}

// Can this job be done on the plot right now (ignoring queues)? Returns '' or a reason.
function canDo(kind, p) {
  if (!p.owned) return 'ยังไม่ได้ซื้อที่ดินแปลงนี้';
  if (queuedOn(p.id, kind)) return 'สั่งงานนี้ไว้แล้ว';
  switch (kind) {
    case 'plow': return p.st === 'dry' || p.st === 'stubble' ? '' : 'แปลงนี้ไถแล้ว';
    case 'plant': if (p.st !== 'plowed') return 'ต้องไถก่อน'; return D.inv.seed >= plotRai(p) ? '' : 'กล้าไม่พอ ต้องใช้ ' + plotRai(p) + ' ชุด ซื้อเพิ่มที่ร้านค้า';
    case 'water': return p.st === 'grow' ? (p.water > 85 ? 'น้ำเต็มแล้ว' : '') : 'ยังไม่มีข้าวในแปลง';
    case 'fert': if (p.st !== 'grow') return 'ยังไม่มีข้าวในแปลง'; if (p.fert) return 'ใส่ปุ๋ยรอบนี้แล้ว'; return D.inv.fert > 0 || D.inv.dung > 0 ? '' : 'ไม่มีปุ๋ย';
    case 'weed': return p.st === 'grow' && p.weeds > 0 ? '' : 'ไม่มีวัชพืช';
    case 'harvest': return p.st === 'ripe' ? '' : 'ข้าวยังไม่สุก';
  }
  return 'ทำไม่ได้';
}
function queuedOn(plotId, kind) {
  for (var w in D.tasks) for (var i = 0; i < D.tasks[w].length; i++) { var q = D.tasks[w][i]; if (q.plot === plotId && q.kind === kind) return true; }
  return false;
}
function order(kind, plotId, fieldHand) {
  var p = D.plots[plotId], why = canDo(kind, p);
  if (why) return why;
  var who = JOB[kind].who;
  var machine = MACHINES[fieldHand];
  if (machine) {
    if (!machine.jobs || !D.up[fieldHand] || machine.jobs.indexOf(kind) < 0) return 'เครื่องนี้รับงานดังกล่าวไม่ได้';
    who = fieldHand;
  }
  if (who === 'farmer' && isRobot(fieldHand)) who = fieldHand;
  if (isRobot(who) && !robotReady(who)) return 'ยังไม่ได้ปลดล็อกเจ้าหัวมัน';
  var q = D.tasks[who];
  if (q.length >= 4) return workerName(who) + 'มีงานเต็มคิวแล้ว (4 งาน)';
  var seeds = kind === 'plant' ? plotRai(p) : 0;
  D.inv.seed -= seeds;                     // reserve materials when ordering
  var useDung = false;
  if (kind === 'fert') { if (D.inv.fert > 0) D.inv.fert--; else { D.inv.dung--; useDung = true; } }
  q.push({ kind: kind, plot: plotId, done: 0, dung: useDung, seeds: seeds });
  return '';
}
function cancelTask(who, idx) {
  var q = D.tasks[who][idx]; if (!q) return;
  refund(q);
  D.tasks[who].splice(idx, 1);
}

function finishJob(q, t, who) {
  var p = D.plots[q.plot];
  gainXp(JOB[q.kind].xp);
  switch (q.kind) {
    case 'plow': p.st = 'plowed'; p.water = 80; D.stats.plowed++; break;
    case 'plant': waitIds.delete(p); p.st = 'grow'; p.p = 0; p.water = Math.max(p.water, 70); p.weeds = 0; p.fert = 0; p.stress = 0; p.birds = 0; D.stats.planted++; break;
    case 'water': p.water = 100; break;
    case 'fert': p.fert = q.dung ? 0.15 : 0.25; break;
    case 'weed': p.weeds = 0; break;
    case 'harvest': harvestPlot(p, t, who); break;
  }
}
function plotYield(p, t) {
  var y = BASE_YIELD * plotRai(p) * (p.improved ? 1.1 : 1) * (1 + p.fert) * (1 - 0.08 * p.weeds);
  y *= Math.max(0.6, 1 - (p.stress / GROW_MS) * 0.6);
  var late = Math.max(0, t - p.ripeAt - DAY_MS);              // grains shatter if left too long
  y *= Math.max(0.6, 1 - late / 60000 * 0.02);
  y *= 1 - p.birds;
  return Math.max(0, y);
}
function harvestPlot(p, t, who) {
  var kg = Math.round(plotYield(p, t)), moist = Math.round(rnd(24, 27));
  var thresh = D.up.thresher && who !== 'harvester';
  if (thresh || who === 'harvester') kg = Math.round(kg * THRESH_RECOVERY);
  if (thresh) {
    var queue = D.threshLots;
    var start = queue.length ? Math.max(t, queue[queue.length - 1].at) : t;
    queue.push({ kg: kg, moist: moist, at: start + 20000 * plotRai(p) });
  } else storeGrain(kg, moist);
  p.st = 'stubble'; p.p = 0; p.water = 0; p.weeds = 0; p.fert = 0; p.birds = 0;
  D.stats.harvests++;
  if (!SIM_QUIET) fxHarvest(p.id, kg);
  if (thresh) { onToast('ส่งรวงข้าวเข้าเครื่องนวด · รอรับ ' + fmt(kg) + ' กก.', 'green'); return; }
  onToast('เกี่ยวได้ข้าวเปลือก ' + fmt(kg) + ' กก. เข้ายุ้งฉาง (ความชื้น ' + moist + '%)', 'green');
}

// Four passes follow the same planting order as the clumps drawn in the field.
function rowWork(kind) { return kind === 'plow' || kind === 'plant' || kind === 'harvest'; }
function fieldPosition(plot, progress, kind) {
  var r = L.plot(plot), pass = Math.min(progress, 0.999999) * 4;
  var row = Math.floor(pass), part = pass - row, dir = row % 2 ? -1 : 1;
  var along = Math.min(1, part / 0.86);
  var turn = row < 3 ? Math.max(0, (part - 0.86) / 0.14) : 0;
  var x;
  if (kind === 'plow') {
    x = r.x + 20 + (r.w - 40) * (dir > 0 ? along : 1 - along);
  } else {
    // Strike each of seven hills before stepping to the next one.
    var cycle = along * 7, hill = Math.min(6, Math.floor(cycle));
    var step = clamp((cycle - hill - .6) / .4, 0, 1);
    var pos = Math.min(6, hill + step * step * (3 - 2 * step));
    x = r.x + r.w / 174 * (12 + 24 * (dir > 0 ? pos : 6 - pos) - dir * 9 * (1 - 2 * turn));
  }
  return { x: x, y: r.y + r.h / 110 * (28 + (row + turn) * 24), face: dir };
}
function workerTick(who, t, dt) {
  var w = W[who], q = D.tasks[who][0];
  if (who === 'farmer' && t < D.help.awayUntil) q = null;
  w.moving = false; w.working = false;
  var target = L.home[who], length = q ? jobTime(q.kind, q.plot, who) : 0;
  // An idle buffalo wanders off to soak in the mud wallow (แช่ปลัก).
  if (who === 'buffalo') {
    w.idleMs = q ? 0 : (w.idleMs || 0) + dt;
    w.wallowing = false;
    if (!activeMachine() && !q && w.idleMs > 8000) {
      target = { x: L.wallow.x + 4, y: L.wallow.y + 2 };
      if (Math.hypot(target.x - w.x, target.y - w.y) <= 2) { w.wallowing = true; w.face = 1; }
    }
    if (q && w.wasWallowing) { w.muddyUntil = t + 7000; }
    w.wasWallowing = w.wallowing;
  }
  if (q) {
    target = rowWork(q.kind) ? fieldPosition(q.plot, q.done / length, q.kind) : plotCenter(q.plot);
    if (!rowWork(q.kind)) { target.x += who === 'robot2' ? 0 : who === 'robot' ? -22 : 22; target.y += 6; }
  }
  if (!q || w.job !== q) {
    w.job = null;
    var dx = target.x - w.x, dy = target.y - w.y, dist = Math.hypot(dx, dy);
    if (dist > 2) {
      var step = Math.min(dist, WALK * dt / 1000 * (t < D.help.until ? 1.5 : 1));
      w.x += dx / dist * step; w.y += dy / dist * step;
      w.distance = (w.distance || 0) + step; w.back = dy < -0.15 * dist; w.moving = true;
      if (Math.abs(dx) > 1) w.face = dx > 0 ? 1 : -1;
      return;
    }
  }
  if (!q) return;
  if (canDoAtWork(q)) { D.tasks[who].shift(); w.job = null; refund(q); return; }
  w.job = q; w.working = true;
  q.done += dt * workerSpeed(who, t);
  if (rowWork(q.kind)) {
    var at = fieldPosition(q.plot, q.done / length, q.kind);
    w.x = at.x; w.y = at.y; w.face = at.face;
  }
  if (q.done >= length) { D.tasks[who].shift(); finishJob(q, t, who); w.job = null; w.working = false; }
}
function canDoAtWork(q) {          // returns true when the job no longer makes sense
  var p = D.plots[q.plot];
  switch (q.kind) {
    case 'plow': return !(p.st === 'dry' || p.st === 'stubble');
    case 'plant': return p.st !== 'plowed';
    case 'water': case 'weed': return p.st !== 'grow';
    case 'fert': return p.st !== 'grow' || p.fert > 0;
    case 'harvest': return p.st !== 'ripe';
  }
  return true;
}
function refund(q) { if (q.kind === 'plant') D.inv.seed += q.seeds || 1; if (q.kind === 'fert') { if (q.dung) D.inv.dung++; else D.inv.fert++; } }

var weedClock = 0, birdClock = 0;
function plotTick(p, t, dt) {
  if (!p.owned) return;
  if (p.st === 'grow') {
    var decay = 100 / 240000 * (D.drought ? (D.up.pump ? 1.4 : 2) : 1);
    if (t < D.rain) decay = -0.002;                          // rain fills the paddy
    p.water = clamp(p.water - decay * dt, 0, 100);
    var ok = p.water > 25;
    if (!ok) p.stress += dt;
    p.p += dt / GROW_MS * (ok ? 1 : 0.4);
    if (p.p >= 1) { p.p = 1; p.st = 'ripe'; p.ripeAt = t; }
  } else if (p.st === 'plowed') {
    p.water = clamp(p.water - 100 / 600000 * dt, 0, 100);
  }
}
function fieldEvents(t, dt) {
  weedClock += dt; birdClock += dt;
  if (weedClock >= 30000) {
    weedClock -= 30000;
    D.plots.forEach(function (p) { if (p.owned && p.st === 'grow' && p.p > 0.1 && p.p < 0.85 && p.weeds < 3 && Math.random() < 0.15) p.weeds++; });
  }
  if (birdClock >= 20000) {
    birdClock -= 20000;
    D.plots.forEach(function (p) { if (p.st === 'ripe' && !D.up.scare && p.birds < 0.2) p.birds = Math.min(0.2, p.birds + 0.005); });
  }
}

function storeGrain(kg, moist) {
  var b = D.barn, total = b.kg + kg;
  if (!total) return;
  b.moist = (b.moist * b.kg + moist * kg) / total;
  b.kg = total;
}
function dryerOffer() {
  var kg = Math.min(DRYER_CAPACITY, Math.floor(D.barn.kg));
  if (!D.up.dryer || D.dryerLot || kg < 1 || D.barn.moist <= 15) return null;
  return { kg: kg, cost: Math.ceil(kg / 5), ms: Math.ceil(D.barn.moist - 15) * 3000 };
}
function startDryer(t) {
  var batch = dryerOffer();
  if (!batch || !spend(batch.cost)) return false;
  D.barn.kg -= batch.kg;
  if (!D.barn.kg) D.barn.moist = 0;
  D.dryerLot = { kg: batch.kg, at: t + batch.ms };
  return true;
}
function finishGrainLots(t) {
  while (D.threshLots.length && D.threshLots[0].at <= t) {
    var lot = D.threshLots.shift();
    storeGrain(lot.kg, lot.moist);
    if (!SIM_QUIET) onToast('นวดเสร็จ ข้าวเข้ายุ้ง ' + fmt(lot.kg) + ' กก.', 'green');
  }
  if (D.dryerLot && D.dryerLot.at <= t) {
    var dry = D.dryerLot;
    D.dryerLot = null;
    storeGrain(dry.kg, 15);
    if (!SIM_QUIET) onToast('อบเสร็จ ข้าวความชื้น 15% กลับเข้ายุ้ง ' + fmt(dry.kg) + ' กก.', 'green');
  }
}
function yardTick(t, dt) {
  var y = D.yard;
  if (y.kg <= 0) { y.dryT = 0; return; }
  if (t < D.rain) { if (!y.wet) { y.wet = true; y.moist = Math.min(28, y.moist + 4); onToast('ฝนตกใส่ข้าวที่ลานตาก! ความชื้นเพิ่มขึ้น', 'red'); } return; }
  y.wet = false;
  if (y.moist <= DRY_MIN) return;
  y.dryT += dt * (D.drought ? 1.5 : 1);
  while (y.dryT >= DRY_STEP_MS && y.moist > DRY_MIN) { y.dryT -= DRY_STEP_MS; y.moist = Math.max(DRY_MIN, y.moist - 1); }
}
function toYard() {
  var room = yardCapacity() - D.yard.kg, kg = Math.min(room, D.barn.kg);
  if (kg < 1) return 0;
  var y = D.yard, tot = y.kg + kg;
  waitIds.delete(y);
  y.moist = (y.moist * y.kg + D.barn.moist * kg) / tot; y.kg = tot;
  D.barn.kg -= kg; if (D.barn.kg < 0.5) { D.barn.kg = 0; D.barn.moist = 0; }
  return kg;
}
function toBarn() {
  var y = D.yard, kg = y.kg; if (kg < 1) return 0;
  storeGrain(kg, y.moist);
  y.kg = 0; y.moist = 0; y.dryT = 0;
  return kg;
}

function buffaloTick(t, dt) {
  var b = D.tui;
  b.happy += (55 - b.happy) * dt / 600000;                 // drifts back toward normal
  b.dungT += dt;
  if (b.dungT >= 900000) { b.dungT -= 900000; if (D.inv.dung < 6) D.inv.dung++; }   // ปุ๋ยคอก every 15 min
}
function petBuffalo() { D.tui.happy = Math.min(100, D.tui.happy + 12); }

function weatherTick(t) {
  if (D.rainWarn && t >= D.rainWarn) { D.rainWarn = 0; D.rain = t + 60000; }
}

function tick(t, dt) {
  economyTick(t);
  weatherTick(t);
  for (var i = 0; i < D.plots.length; i++) plotTick(D.plots[i], t, dt);
  fieldEvents(t, dt);
  runWorkClock(t);
  workerTick('farmer', t, dt);
  workerTick('buffalo', t, dt);
  if (robotReady()) workerTick('robot', t, dt);
  if (robotReady('robot2')) workerTick('robot2', t, dt);
  FIELD_MACHINES.forEach(function (key) { if (D.up[key]) workerTick(key, t, dt); });
  finishGrainLots(t);
  yardTick(t, dt);
  buffaloTick(t, dt);
}

// Simulate time spent away in 1-second steps (same rules as live play).
function catchUp(from, to) {
  var span = Math.min(to - from, OFFLINE_CAP);
  // For a long absence keep the paid/earned shift at the start of the gap,
  // then simulate the most recent farm time with the remaining offline budget.
  var shiftStart = Math.max(from, D.clockFrom);
  var shiftMs = Math.min(span, Math.max(0, Math.min(to, D.clockUntil) - shiftStart));
  var before = { barn: D.barn.kg, xp: D.xp, lvl: D.lvl, dung: D.inv.dung, money: D.money };
  var quiet = onToast; onToast = function () {}; SIM_QUIET = true;
  function simulate(start, end) {
    for (var t = start; t < end;) { var dt = Math.min(1000, end - t); t += dt; tick(t, dt); }
  }
  nextClockOrder = 0;
  try {
    if (to - from > OFFLINE_CAP && shiftMs > 0) {
      simulate(shiftStart, shiftStart + shiftMs);
      simulate(Math.max(shiftStart + shiftMs, to - (span - shiftMs)), to);
    } else simulate(to - span, to);
  }
  finally { onToast = quiet; SIM_QUIET = false; }
  return { ms: span, barn: D.barn.kg - before.barn, dung: D.inv.dung - before.dung, money: D.money - before.money };
}

// ลงแขก: neighbours make work 3x faster for 90 s; once a day; they'll ask for help back later.
function callNeighbours(t) {
  if (t < D.help.ready) return false;
  D.help.until = t + 90000; D.help.ready = t + DAY_MS; D.help.owe = true;
  return true;
}
function buyPlot(i) {
  var b = PLOT_BUY[i], p = D.plots[i];
  if (!b || p.owned || D.lvl < b.lvl || !spend(b.cost)) return false;
  p.owned = true; p.st = 'dry'; gainXp(25); return true;
}

// ---- src/035-work-clock.js ----
// Clock times are wall-clock milliseconds. Hiring time extends the same shift.
var WORK_CLOCK = { videoMinutes: 15, gemMinutes: 30, gemPrice: 100 };
var nextClockOrder = 0;

function extendWorkClock(minutes, t) {
  if (D.clockUntil <= t) D.clockFrom = t;
  D.clockUntil = Math.max(t, D.clockUntil) + minutes * 60000;
  nextClockOrder = 0;
}
function buyClockTime(t) {
  if (D.gems < WORK_CLOCK.gemPrice) return false;
  D.gems -= WORK_CLOCK.gemPrice;
  extendWorkClock(WORK_CLOCK.gemMinutes, t);
  return true;
}
function availableClockPlot(kind, p) {
  if (!p.owned || (kind === 'water' && p.water >= 45)) return false;
  // Leave all manually queued work and reserved supplies alone.
  for (var who in D.tasks) {
    if (D.tasks[who].some(function (job) { return job.plot === p.id; })) return false;
  }
  return !canDo(kind, p);
}
function assignClockOrder(who, kinds) {
  if (D.tasks[who].length) return;
  for (var kind of kinds) {
    var p = D.plots.find(function (plot) { return availableClockPlot(kind, plot); });
    if (p) { order(kind, p.id, who); return; }
  }
}
function runWorkClock(t) {
  if (t < D.clockFrom || t >= D.clockUntil || t < nextClockOrder) return;
  nextClockOrder = t + 1000;
  assignClockOrder('buffalo', ['plow']);
  FIELD_MACHINES.forEach(function (key) { if (D.up[key]) assignClockOrder(key, MACHINES[key].jobs); });
  var jobs = ['harvest', 'water', 'plant', 'weed', 'fert'];
  if (t >= D.help.awayUntil) assignClockOrder('farmer', jobs);
  if (robotReady()) assignClockOrder('robot', jobs);
  if (robotReady('robot2')) assignClockOrder('robot2', jobs);
}

// ---- src/036-waits.js ----
// A button belongs to one crop, production batch, sale or work order. Re-resolve
// the live target after confirmation or an asynchronous rewarded video.
var waitIds = new WeakMap(), nextWaitId = 1;
function farmWaits(t) {
  var waits = [];
  function add(target, kind, location, arg, title, remaining, finish, worker) {
    if (!(remaining > 0)) return;
    if (!waitIds.has(target)) waitIds.set(target, nextWaitId++);
    waits.push({ id: kind + '-' + waitIds.get(target), location: location, arg: arg,
      title: title, remaining: remaining, cost: Math.ceil(remaining / 60000), finish: finish, worker: worker });
  }
  Object.keys(D.tasks).forEach(function (who) {
    var q = D.tasks[who][0];
    if (!q || canDoAtWork(q)) return;
    var duration = jobTime(q.kind, q.plot, who);
    var left = (duration - q.done) / workerSpeed(who, t);
    if (who === 'farmer') left += Math.max(0, D.help.awayUntil - t);
    if (W[who].job !== q) {
      var dest = rowWork(q.kind) ? fieldPosition(q.plot, q.done / duration, q.kind) : plotCenter(q.plot);
      left += 1000 * Math.hypot(dest.x - W[who].x, dest.y - W[who].y) / WALK;
    }
    add(q, 'work', 'plot', q.plot, workerName(who) + ' · ' + JOB[q.kind].name + ' แปลง ' + (q.plot + 1), left, function () {
      D.tasks[who].shift();
      W[who].job = null;
      W[who].working = false;
      finishJob(q, t, who);
    }, who);
  });
  D.plots.forEach(function (p) {
    if (p.st !== 'grow') return;
    var left = (1 - p.p) * GROW_MS / (p.water > 25 ? 1 : 0.4);
    add(p, 'crop', 'plot', p.id, 'รอข้าวสุก · แปลง ' + (p.id + 1), left, function () {
      p.p = 1; p.st = 'ripe'; p.ripeAt = t;
    });
  });
  var y = D.yard;
  if (y.kg > 0 && y.moist > DRY_MIN) {
    var dryTime = (Math.ceil(y.moist - DRY_MIN) * DRY_STEP_MS - y.dryT) / (D.drought ? 1.5 : 1);
    add(y, 'yard', 'barn', null, 'ตากข้าว ' + fmt(y.kg) + ' กก.', Math.max(0, D.rain - t) + dryTime, function () {
      y.moist = DRY_MIN; y.dryT = 0;
    });
  }
  var thresh = D.threshLots[0];
  if (thresh) add(thresh, 'thresh', 'barn', null, 'นวดข้าว ' + fmt(thresh.kg) + ' กก.', thresh.at - t, function () {
    // Later loads move forward by exactly the time saved on the first load.
    var saved = thresh.at - t;
    D.threshLots.forEach(function (lot) { lot.at -= saved; });
    finishGrainLots(t);
  });
  var dryer = D.dryerLot;
  if (dryer) add(dryer, 'dryer', 'barn', null, 'อบข้าว ' + fmt(dryer.kg) + ' กก.', dryer.at - t, function () {
    dryer.at = t; finishGrainLots(t);
  });
  var cart = D.mill.queue;
  if (cart) add(cart, 'mill', 'mill', null, 'รอคิวโรงสี · ' + baht(cart.value), cart.at - t, function () { finishMill(true); });
  D.coop.pending.forEach(function (sale) {
    add(sale, 'coop', 'coop', null, 'รอสหกรณ์โอน ' + baht(sale.amt), sale.at - t, function () {
      receiveCoop(D.coop.pending.indexOf(sale));
    });
  });
  return waits;
}
function currentWait(id) { return farmWaits(now()).find(function (w) { return w.id === id; }); }

// ---- src/04-art.js ----
// Art: real pictures from web/assets/<name>.webp (or .png) replace the built-in placeholder drawings.
// To add a picture, drop a file with one of these names into web/assets — no code change needed.
var ART_LIST = [
  // characters (full body, transparent background, standing on the bottom edge)
  'farmer_front', 'farmer_back', 'tui_front', 'tui_back', 'tui_happy',
  'farmer_motion', 'tui_motion', 'tui_tiller', 'robot_motion', 'robot_front', 'rice_clumps', 'rice_ground',
  // paddy field tiles (top-down 3/4 view, fill the whole picture, 3:2)
  'field_dry', 'field_plowed', 'field_seedling', 'field_young', 'field_heading', 'field_ripe', 'field_stubble',
  // buildings
  'house', 'barn', 'yard_empty', 'yard_rice', 'house_2', 'barn_2', 'yard_empty_2', 'yard_rice_2', 'mill', 'coop',
  // props
  'tiller', 'tractor', 'planter', 'harvester', 'drone', 'thresher', 'dryer', 'weed', 'bird', 'scarecrow', 'cat', 'cart', 'palm', 'plow', 'sickle', 'seedlings', 'bucket',
  // ground
  'grass',
];
var IMG = {};
function loadArt() {
  ART_LIST.forEach(function (name) {
    if (typeof Image !== 'function') return;
    var tries = ['assets/' + name + '.webp', 'assets/' + name + '.png'], i = 0;
    var img = new Image();
    img.onload = function () { if (img.naturalWidth > 1) IMG[name] = img; };
    img.onerror = function () { if (++i < tries.length) img.src = tries[i]; };
    img.src = tries[0];
  });
}
// Draws picture `name` with its bottom-centre at (x, y), `h` tall. Returns false when there is no picture.
function sprite(g, name, x, y, h, flip, sx, sy) {
  var img = IMG[name]; if (!img) return false;
  var w = h * img.naturalWidth / img.naturalHeight;
  g.save(); g.translate(x, y); g.scale((flip ? -1 : 1) * (sx || 1), sy || 1);
  g.drawImage(img, -w / 2, -h, w, h); g.restore();
  return true;
}
function tile(g, name, x, y, w, h) {
  var img = IMG[name]; if (!img) return false;
  g.drawImage(img, x, y, w, h); return true;
}

// ---- src/04-motion.js ----
// Each atlas row is a twelve-pose loop rendered from the corresponding Blender timeline marker.
var FARMER_ROWS = ['idle','walk','back','plant','water','fert','weed','harvest'];
var TUI_ROWS = ['idle','walk','back','plow','happy'];
function actorPose(name, row, phase, w, size, fallback) {
  var img = IMG[name], frame = Math.floor((phase % 1) * 12);
  if (!img || row < 0) { sprite(g, fallback, w.x, w.y, size * 0.82, w.face < 0); return; }
  var cell = img.naturalWidth / 12;
  g.save(); g.translate(w.x, w.y); g.scale(w.face, 1);
  g.drawImage(img, frame * cell, row * cell, cell, cell, -size / 2, -size * 0.91, size, size);
  g.restore();
}
function drawFieldHand(t, who) {
  var w = W[who], robot = isRobot(who);
  if (robot ? !robotReady(who) : t < D.help.awayUntil) return;
  var clip = w.moving ? (w.back ? 'back' : 'walk') : 'idle';
  var phase = w.moving ? w.distance / 31 : t / 2500;
  if (w.working && w.job) {
    clip = w.job.kind;
    var span = jobTime(clip, w.job.plot);
    phase = rowWork(clip) ? Math.min(1, (w.job.done / span * 4 % 1) / .86) * 7 : w.job.done / (clip === 'water' ? 1650 : 1250);
    // The hand reaches the crop halfway through each stop.
    if (clip === 'water' || clip === 'fert') {
      var f = phase % 1;
      if (f > .32 && f < .78) {
        for (var i = 0; i < 5; i++) {
          var u = (f * 2.6 + i / 5) % 1;
          var px = w.x + w.face * (13 + u * (clip === 'water' ? 9 : 18));
          var py = w.y - 21 + 23 * u * u - (clip === 'fert' ? Math.sin(u * Math.PI) * 8 : 0);
          ell(px, py, 1.2, clip === 'water' ? 2 : 1, clip === 'water' ? '#92d7dc' : '#a78347');
        }
      }
    }
  }
  shadow(w.x, w.y, 12);
  actorPose(robot ? 'robot_motion' : 'farmer_motion', FARMER_ROWS.indexOf(clip), phase, w,
    robot ? 64 : 68, robot ? 'robot_front' : clip === 'back' ? 'farmer_back' : 'farmer_front');
  if (t < D.help.until) label(w.x, w.y - 65, '🤝 ลงแขก x3', '#fff', '#2f7d3a');
}
function buffaloPosition() {
  return activeMachine() && D.plower !== 'tiller' ? { x: L.wallow.x + 4, y: L.wallow.y + 2, face: 1, wallowing: true } : W.buffalo;
}
var STATION_SITE = { thresher: { x: 366, y: 193 }, dryer: { x: 228, y: 195 } };
function drawGrainStations(t) {
  Object.keys(STATION_SITE).forEach(function (key) {
    if (!D.up[key]) return;
    var spot = STATION_SITE[key], active = key === 'dryer' ? D.dryerLot : D.threshLots.length;
    sprite(g, key, spot.x, spot.y + (active ? Math.sin(t / 54) * .65 : 0), 32);
    if (active) {
      var phase = (t / 790) % 1;
      ell(spot.x + 9, spot.y - (key === 'dryer' ? 28 + 6 * phase : 7 - 5 * phase), 2 + phase, 1.4,
        key === 'dryer' ? 'rgba(230,240,235,.65)' : '#e7ae37');
    }
  });
}
function drawFieldMachine(key, t) {
  if (!D.up[key]) return;
  var w = W[key], air = key === 'drone', active = w.moving || w.working;
  var lift = air && active ? 14 + 2 * Math.sin(t / 210) : 0;
  shadow(w.x, w.y, air ? 12 : 19);
  sprite(g, key, w.x, w.y - lift + (active ? .6 * Math.sin(t / 65) : 0), air ? 27 : 39, w.face < 0);
  if (air && w.working) {
    for (var i = 0; i < 7; i++) {
      var drop = (t / 470 + i / 7) % 1;
      ell(w.x + (i - 3) * (1 + drop), w.y - lift + drop * 15, 1, 1.4, w.job.kind === 'fert' ? '#d4aa54' : '#9cdbd6');
    }
  }
}
// Tui walks upright behind the walk-behind tractor (ควายเหล็ก), hooves on the handles.
// tui_tiller.webp: a 12-frame two-legged walk rendered from Chao-Tui.blend; the feet sit at
// (37.4%, 82.5%) of each cell and the hooves at (61.3%, 55.8%).
var TILLER_H = 30, TUI_UPRIGHT = 78;
function drawTuiAtTiller(c, x, y, face, phase, k) {
  var img = IMG.tui_tiller; if (!img) return false;
  var size = TUI_UPRIGHT * k, cell = img.naturalHeight, frame = Math.floor(((phase % 1) + 1) % 1 * 12);
  var gx = x - face * 42.9 * k, gy = y - 2.6 * k;
  c.fillStyle = 'rgba(40,60,20,.25)'; c.beginPath(); c.ellipse(gx, gy, 12 * k, 4 * k, 0, 0, Math.PI * 2); c.fill();
  c.save(); c.translate(gx, gy); c.scale(face, 1);
  c.drawImage(img, frame * cell, 0, cell, cell, -.374 * size, -.825 * size, size, size);
  c.restore(); return true;
}
function drawMachine(t) {
  var w = W.buffalo, tiller = D.plower === 'tiller';
  var bounce = w.moving || w.working ? Math.sin(t / 55) * .65 : 0;
  shadow(w.x, w.y, 22);
  if (tiller) drawTuiAtTiller(g, w.x, w.y, w.face < 0 ? -1 : 1, w.moving ? (w.distance || 0) / 26 : w.working ? t / 650 : 0, 1);
  sprite(g, D.plower, w.x, w.y + bounce, tiller ? TILLER_H : 48, w.face < 0);
  if (w.working) {
    for (var i = 0; i < 3; i++) {
      var phase = (t / 420 + i / 3) % 1;
      ell(w.x - w.face * (27 + phase * 11), w.y - Math.sin(phase * Math.PI) * 4, 2 - phase, 1.2, '#795936');
    }
  }
}
function drawBuffalo(t) {
  var w = buffaloPosition(), happy = t < (w.heartUntil || 0) || D.tui.happy > 80;
  var clip = w.moving ? (w.back ? 'back' : 'walk') : happy ? 'happy' : 'idle';
  var phase = w.moving ? w.distance / 29 : t / (happy ? 1050 : 2700);
  shadow(w.x, w.y, 20);
  if (w.working && w.job) {
    clip = 'plow'; phase = w.job.done / jobTime('plow', w.job.plot) * 24;
    g.save(); g.translate(w.x, w.y); g.scale(w.face, 1);
    var lift = Math.sin(phase * Math.PI * 4) * 1.2;
    g.strokeStyle = '#80623b'; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(7, -25); g.quadraticCurveTo(-10, -16, -29, -5 + lift); g.stroke();
    g.strokeStyle = '#664129'; g.lineWidth = 3; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-24, -18); g.lineTo(-30, -5 + lift); g.lineTo(-36, 1); g.stroke();
    g.fillStyle = '#696256'; g.beginPath(); g.moveTo(-31,-5+lift); g.lineTo(-40,0); g.lineTo(-34,2); g.closePath(); g.fill();
    for (var j = 0; j < 3; j++) {
      var u = (phase + j / 3) % 1;
      ell(-35 - 7 * u, 1 - Math.sin(Math.PI * u) * (3 + j), 1.8 - u, 1.2, '#806348');
    }
    g.restore();
  }
  if (w.wallowing) {           // sunk to the belly in the mud: draw only what is above the mud line
    var sink = 13 + Math.sin(t / 900) * 1.2;
    g.save(); g.beginPath(); g.rect(w.x - 60, w.y - 90, 120, 90 - 3); g.clip();
    actorPose('tui_motion', TUI_ROWS.indexOf('idle'), t / 3400, { x: w.x, y: w.y + sink, face: w.face }, 65, 'tui_front');
    g.restore();
    wallowFront(t);
    return;
  }
  actorPose('tui_motion', TUI_ROWS.indexOf(clip), phase, w, 65, clip === 'back' ? 'tui_back' : happy ? 'tui_happy' : 'tui_front');
  if (t < (w.muddyUntil || 0) && Math.random() < 0.15) FX.push({ x: w.x + rnd(-14, 14), y: w.y - rnd(8, 22), dirt: true, t: 0, vx: rnd(-4, 4) });
}

function tillProgress(r, progress) {
  var img = IMG.field_plowed;
  if (!img) return;
  for (var row = 0; row < 4; row++) {
    var coverage = clamp((progress * 4 - row) / .86, 0, 1);
    if (!coverage) break;
    var left = row % 2 ? 1 - coverage : 0;
    var ih = img.naturalHeight / 4;
    g.drawImage(img, left * img.naturalWidth, row * ih, coverage * img.naturalWidth, ih,
      r.x + left * r.w, r.y + row * r.h / 4, coverage * r.w, r.h / 4);
  }
}
var PADDY_HANDS = ['farmer', 'robot', 'robot2', 'planter', 'harvester'];
function drawPaddy(p, r, t) {
  var work, hand;
  for (var who of PADDY_HANDS) {
    var job = W[who].job;
    if (job && job.plot === p.id && rowWork(job.kind)) { work = job; hand = who; break; }
  }
  var sow = work && work.plot === p.id && work.kind === 'plant';
  var cut = work && work.plot === p.id && work.kind === 'harvest';
  var crop = p.st === 'grow' || p.st === 'ripe';
  var ground = crop || sow ? (cut ? 'field_stubble' : 'rice_ground') : fieldKey(p);
  if (!tile(g, ground, r.x, r.y, r.w, r.h)) drawFieldPlaceholder(p, r, t);
  var plow = W.buffalo.job;
  if (plow && plow.plot === p.id) tillProgress(r, plow.done / jobTime('plow', p.id));
  if (!crop && !sow) return;
  if (!cut && p.water < 50) {
    g.fillStyle = 'rgba(145,107,61,' + (.32 * (1 - p.water / 50)) + ')'; g.fillRect(r.x,r.y,r.w,r.h);
  }
  var img = IMG.rice_clumps;
  if (!img) return;
  var stage = p.st === 'ripe' ? 3 : p.p < .25 ? 0 : p.p < .62 ? 1 : 2;
  var growth = p.st === 'ripe' ? 1 : p.p || 0;
  var plants = sow || cut ? work.done / jobTime(work.kind, p.id, hand) * 4 : 4;
  for (var row = 0; row < 4; row++) for (var col = 0; col < 7; col++) {
    var order = row + .86 * ((row % 2 ? 6 - col : col) + .5) / 7;
    if ((sow && order > plants) || (cut && order < plants)) continue;
    var n = (row * 17 + col * 13 + p.id * 29);
    var x = r.x + (12 + col * 24 + Math.sin(n * 4.1) * 2) * r.w / 174;
    var y = r.y + (24 + row * 24 + Math.cos(n * 1.71) * 2) * r.h / 110;
    var h = (stage === 0 ? 14 + growth * 32 : stage === 1 ? 20 + growth * 19 : 29 + growth * 8) * (1 + .065 * Math.sin(n)) * r.h / 110;
    var wind = Math.sin(t / 775 - col * .64 + row * .75) * .065 + .033 * Math.sin(t / 1300 + n) + gustAt(x, y, t) * .2;
    var width = h * (stage < 2 ? 1 : 1.1);
    ell(x + 1, y - 1, width * .23, 1.7, 'rgba(43,66,34,.22)');
    g.save(); g.translate(x,y); g.transform(1,0,wind,1,0,0);
    // Mature hills produce side tillers. A shorter, offset fan adds depth to the canopy.
    if (stage > 0) {
      var sideHeight = h * (.63 + .07 * Math.cos(n));
      g.drawImage(img, (n + 1) % 4 * 128, stage * 144, 128, 144,
        -width * .69, -sideHeight - 2, width * .81, sideHeight);
    }
    if (n % 3 === 0) g.scale(-1,1);
    g.drawImage(img, n % 4 * 128, stage * 144, 128, 144, -width / 2, -h * .95, width, h);
    g.restore();
  }  if (stage > 0 && !sow && !cut) windSheen(r, t);
}

// ---- src/05-render.js ----
// Renderer: the farm on a canvas. Each thing uses its picture when one exists, otherwise a placeholder drawing.
var cv, g, VIEW = { s: 1, ox: 0, oy: 0, w: 400, h: 760 };
var FX = [];          // floating texts and hearts
var RAINDROPS = [];

function resize() {
  var dpr = window.devicePixelRatio || 1, cw = window.innerWidth, ch = window.innerHeight;
  cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr);
  var s = Math.min(cw / 400, ch / 760);
  VIEW = { s: s * dpr, ox: (cw - 400 * s) / 2 * dpr, oy: Math.max(0, (ch - 760 * s) / 2) * dpr, w: cw, h: ch, dpr: dpr };
}
function toWorld(px, py) { var d = VIEW.dpr; return { x: (px * d - VIEW.ox) / VIEW.s, y: (py * d - VIEW.oy) / VIEW.s }; }

function rr(x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function ell(x, y, rx, ry, c) { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fillStyle = c; g.fill(); }
function shadow(x, y, rx) { ell(x, y, rx, rx * 0.35, 'rgba(40,60,20,.25)'); }

function floatText(x, y, text, color) { FX.push({ x: x, y: y, text: text, color: color || '#fff', t: 0 }); }

function drawGround(t) {
  g.fillStyle = '#9fd86f'; g.fillRect(-200, -200, 800, 1200);
  if (IMG.grass) { var pat = g.createPattern(IMG.grass, 'repeat'); g.fillStyle = pat; g.fillRect(-200, -200, 800, 1200); }
  else {
    // mown stripes
    for (var i = -4; i < 30; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,.06)' : 'rgba(0,60,0,.04)'; g.fillRect(-200, i * 40, 800, 40); }
  }
  // sky band
  var sky = g.createLinearGradient(0, -200, 0, 70);
  sky.addColorStop(0, t < D.rain ? '#8a9bb0' : '#7cc8f0'); sky.addColorStop(1, t < D.rain ? '#b9c6d3' : '#c9ecff');
  g.fillStyle = sky; g.fillRect(-200, -200, 800, 262);
  // far hills + sugar palms
  g.fillStyle = '#7cc25a'; g.beginPath(); g.moveTo(-200, 70); for (var x = -200; x <= 600; x += 40) g.lineTo(x, 56 + Math.sin(x * 0.03) * 8); g.lineTo(600, 80); g.lineTo(-200, 80); g.fill();
  [[20, 74], [372, 70], [250, 66]].forEach(function (p) { palm(p[0], p[1], 0.7); });
  // canal between the yard and the fields
  g.fillStyle = '#5aa9d6'; rr(-10, 232, 420, 12, 6); g.fill();
  g.fillStyle = 'rgba(255,255,255,.35)'; for (var k = 0; k < 8; k++) { var wx = (k * 60 + t / 60) % 440 - 20; rr(wx, 236, 18, 2, 1); g.fill(); }
  // dirt road to the mill and co-op
  g.fillStyle = '#e0c48c'; rr(-10, L.road, 420, 26, 8); g.fill();
  g.fillStyle = 'rgba(150,110,60,.25)'; for (var j = 0; j < 14; j++) { rr(j * 32 + 4, L.road + 11, 14, 3, 2); g.fill(); }
}
function palm(x, y, s) {
  if (sprite(g, 'palm', x, y, 70 * s)) return;
  g.save(); g.translate(x, y); g.scale(s, s);
  g.fillStyle = '#8a6a44'; rr(-3, -60, 6, 60, 3); g.fill();
  g.fillStyle = '#3f9a3a';
  for (var i = 0; i < 7; i++) { g.save(); g.translate(0, -60); g.rotate(-Math.PI / 2 + (i - 3) * 0.45); ell(16, 0, 18, 6, i % 2 ? '#3f9a3a' : '#4fb046'); g.restore(); }
  g.restore();
}

function drawHouse() {
  var h = L.house;
  if (sprite(g, D.up.house && IMG.house_2 ? 'house_2' : 'house', h.x, h.y + 40, D.up.house ? 105 : 120)) return;
  g.save(); g.translate(h.x, h.y + 40);
  shadow(0, 0, 58);
  g.fillStyle = '#7b5232'; [-40, -14, 14, 40].forEach(function (x) { rr(x - 3, -34, 6, 34, 2); g.fill(); });  // stilts (ใต้ถุนสูง)
  g.fillStyle = '#b07a4a'; rr(-50, -78, 100, 46, 6); g.fill();
  g.fillStyle = '#8f5f35'; for (var i = 0; i < 6; i++) { rr(-50 + i * 17, -78, 2, 46, 1); g.fill(); }
  g.fillStyle = '#e8d6a8'; rr(-16, -70, 20, 22, 3); g.fill(); g.fillStyle = '#6a4424'; rr(14, -66, 22, 30, 3); g.fill();
  g.fillStyle = '#c0412f'; g.beginPath(); g.moveTo(-62, -74); g.lineTo(0, -116); g.lineTo(62, -74); g.closePath(); g.fill();
  g.fillStyle = '#9e2f21'; g.beginPath(); g.moveTo(-62, -74); g.lineTo(0, -116); g.lineTo(0, -108); g.lineTo(-54, -72); g.fill();
  g.restore();
}
function drawBarn() {
  var b = L.barn;
  if (sprite(g, D.up.barn && IMG.barn_2 ? 'barn_2' : 'barn', b.x, b.y + 44, 104)) { barnFill(b); return; }
  g.save(); g.translate(b.x, b.y + 44);
  shadow(0, 0, 44);
  g.fillStyle = '#6d4a2c'; [-30, 0, 30].forEach(function (x) { rr(x - 3, -22, 6, 22, 2); g.fill(); });
  g.fillStyle = '#c79a5c'; rr(-38, -70, 76, 50, 6); g.fill();
  g.fillStyle = '#a97a40'; for (var i = 0; i < 5; i++) { rr(-38, -64 + i * 10, 76, 2, 1); g.fill(); }
  g.fillStyle = '#7a5530'; g.beginPath(); g.moveTo(-48, -66); g.lineTo(0, -100); g.lineTo(48, -66); g.closePath(); g.fill();
  g.restore();
  barnFill(b);
}
function barnFill(b) {
  if (D.barn.kg <= 0) return;
  g.fillStyle = 'rgba(255,255,255,.92)'; rr(b.x - 30, b.y - 74, 60, 18, 9); g.fill();
  g.fillStyle = '#7a5a1a'; g.font = 'bold 11px sans-serif'; g.textAlign = 'center'; g.fillText('🌾 ' + fmt(D.barn.kg) + ' กก.', b.x, b.y - 61);
}
function drawYard(t) {
  var y = L.yard, has = D.yard.kg > 0;
  var art = has ? 'yard_rice' : 'yard_empty';
  if (D.up.yard && IMG[art + '_2']) art += '_2';
  if (!tile(g, art, y.x - y.w / 2, y.y - y.h / 2, y.w, y.h)) {
    g.fillStyle = '#d9d2c3'; rr(y.x - y.w / 2, y.y - y.h / 2, y.w, y.h, 8); g.fill();
    g.strokeStyle = '#bfb6a4'; g.lineWidth = 2; g.stroke();
    if (has) {
      var full = D.yard.kg / yardCapacity();
      g.fillStyle = D.yard.moist > 16 ? '#d8b04a' : '#f0cf5c';
      for (var i = 0; i < 14 * full + 2; i++) { var px = y.x - y.w / 2 + 10 + (i * 37 % (y.w - 20)), py = y.y - y.h / 2 + 10 + (i * 23 % (y.h - 20)); ell(px, py, 12, 6, g.fillStyle); }
      if (t < D.rain) { g.fillStyle = 'rgba(80,120,170,.35)'; rr(y.x - y.w / 2, y.y - y.h / 2, y.w, y.h, 8); g.fill(); }
    }
  }
  g.fillStyle = 'rgba(255,255,255,.9)'; rr(y.x - 38, y.y + y.h / 2 - 2, 76, 16, 8); g.fill();
  g.fillStyle = '#5a4a2a'; g.font = 'bold 10px sans-serif'; g.textAlign = 'center';
  g.fillText(has ? 'ตาก ' + fmt(D.yard.kg) + ' · ชื้น ' + Math.round(D.yard.moist) + '%' : 'ลานตากข้าว', y.x, y.y + y.h / 2 + 10);
}
function drawMill(t) {
  var m = L.mill;
  if (!sprite(g, 'mill', m.x, m.y + 40, 120)) {
    g.save(); g.translate(m.x, m.y + 40); shadow(0, 0, 60);
    g.fillStyle = '#dfe3e6'; rr(-56, -64, 112, 64, 6); g.fill();
    g.fillStyle = '#9aa6ad'; g.beginPath(); g.moveTo(-64, -60); g.lineTo(0, -88); g.lineTo(64, -60); g.fill();
    g.fillStyle = '#c0c8cd'; rr(30, -112, 16, 50, 3); g.fill();            // chimney
    g.fillStyle = '#6c7a82'; rr(-14, -40, 28, 40, 3); g.fill();
    g.fillStyle = '#c0412f'; rr(-44, -58, 88, 14, 4); g.fill();
    g.fillStyle = '#fff'; g.font = 'bold 10px sans-serif'; g.textAlign = 'center'; g.fillText('โรงสีข้าว', 0, -47);
    // smoke
    for (var i = 0; i < 3; i++) { var k = ((t / 1500 + i / 3) % 1); ell(38 + k * 10, -116 - k * 30, 6 + k * 8, 5 + k * 6, 'rgba(255,255,255,' + (0.7 - k * 0.7) + ')'); }
    g.restore();
  }
  var q = D.mill.queue;
  if (q) {               // our cart waiting in the queue
    var k2 = clamp(1 - (q.at - t) / Math.max(1, q.at - q.from), 0, 1);
    drawCart(m.x + 110 - k2 * 60, L.road + 18);
    label(m.x, m.y - 64, '⏳ คิว ' + Math.ceil((q.at - t) / 1000) + ' วิ', '#fff', '#c0412f');
  } else label(m.x, m.y - 64, '฿' + millPrice().toFixed(2) + '/กก.', '#5a3a0a', '#ffe48a');
}
function drawCart(x, y) {
  if (sprite(g, 'cart', x, y, 34)) return;
  g.save(); g.translate(x, y); shadow(0, 0, 18);
  g.fillStyle = '#9a6a3a'; rr(-18, -22, 36, 14, 3); g.fill();
  g.fillStyle = '#f0cf5c'; ell(0, -24, 16, 7, '#f0cf5c');
  g.fillStyle = '#5a3a1a'; [-10, 10].forEach(function (wx) { g.beginPath(); g.arc(wx, -6, 6, 0, 7); g.fill(); });
  g.restore();
}
function drawCoop() {
  if (!coopOpen()) return;
  var c = L.coop;
  if (!sprite(g, 'coop', c.x, c.y + 40, 110)) {
    g.save(); g.translate(c.x, c.y + 40); shadow(0, 0, 56);
    g.fillStyle = '#fff4d6'; rr(-52, -60, 104, 60, 6); g.fill();
    g.fillStyle = '#2f7d3a'; g.beginPath(); g.moveTo(-60, -56); g.lineTo(0, -84); g.lineTo(60, -56); g.fill();
    g.fillStyle = '#2f7d3a'; rr(-42, -52, 84, 14, 4); g.fill();
    g.fillStyle = '#fff'; g.font = 'bold 10px sans-serif'; g.textAlign = 'center'; g.fillText('สหกรณ์การเกษตร', 0, -41);
    g.fillStyle = '#8fb8d0'; rr(-40, -32, 22, 18, 3); g.fill(); rr(18, -32, 22, 18, 3); g.fill();
    g.fillStyle = '#7a5530'; rr(-11, -34, 22, 34, 3); g.fill();
    g.restore();
  }
  if (D.coop.loan) label(c.x, c.y - 56, 'หนี้ ' + baht(D.coop.loan.owed), '#fff', D.day > D.coop.loan.dueDay ? '#c0412f' : '#d0802a');
  else label(c.x, c.y - 56, '฿' + COOP_PRICE.toFixed(2) + ' ราคาประกัน', '#fff', '#2f7d3a');
}
function label(x, y, text, color, bg) {
  g.font = 'bold 11px sans-serif'; var w = g.measureText(text).width + 14;
  g.fillStyle = bg; rr(x - w / 2, y - 10, w, 19, 9.5); g.fill();
  g.fillStyle = color; g.textAlign = 'center'; g.fillText(text, x, y + 4);
}

var FIELD_COLORS = { dry: '#c9a36b', stubble: '#c8a768', plowed: '#7d5a3a' };
function fieldKey(p) {
  if (p.st === 'grow') return p.p < 0.25 ? 'field_seedling' : p.p < 0.6 ? 'field_young' : 'field_heading';
  return 'field_' + p.st;
}
function drawPlot(p, t, selected) {
  var r = L.plot(p.id);
  if (!plotVisible(p)) {
    // Leave unclaimed land as meadow, without a purchase sign until its level opens.
    for (var k = 0; k < 7; k++) {
      var cx = r.x + 16 + ((k * 47 + p.id * 23) % (r.w - 30));
      var cy = r.y + 18 + ((k * 29 + p.id * 11) % (r.h - 35));
      ell(cx, cy, 4.5, 2, '#81b85f');
      ell(cx + 3, cy - 2, 2, 3, '#8fc669');
    }
    return;
  }
  // dike (คันนา)
  g.fillStyle = '#9c7a48'; rr(r.x - 4, r.y - 4, r.w + 8, r.h + 8, 12); g.fill();
  g.fillStyle = '#7fbf52'; rr(r.x - 4, r.y - 4, r.w + 8, 5, 3); g.fill();
  if (!p.owned) {
    g.fillStyle = '#b5d98a'; rr(r.x, r.y, r.w, r.h, 9); g.fill();
    g.fillStyle = 'rgba(0,0,0,.05)'; for (var i = 0; i < 6; i++) { ell(r.x + r.w * (.12 + i * .15), r.y + 30 + (i % 2) * 40, 10, 5, 'rgba(60,120,30,.25)'); }
    var b = PLOT_BUY[p.id];
    label(r.x + r.w / 2, r.y + r.h / 2 - 6, '🪧 ขายที่นา 1 ไร่', '#5a3a0a', '#fff1c4');
    label(r.x + r.w / 2, r.y + r.h / 2 + 18, baht(b.cost), '#fff', '#e08a1e');
    return;
  }
  g.save(); rr(r.x, r.y, r.w, r.h, 9); g.clip();
  drawPaddy(p, r, t);
  g.restore();
  if (p.improved) {
    // Irrigation channel and a timber sluice on the improved field boundary.
    g.fillStyle = '#446e69'; rr(r.x, r.y + r.h - 5, r.w, 6, 3); g.fill();
    g.fillStyle = '#83c3ba'; rr(r.x + 2, r.y + r.h - 4, r.w - 4, 3, 2); g.fill();
    g.fillStyle = '#8a5a34'; g.fillRect(r.x + 10, r.y + r.h - 9, 13, 3);
    g.fillRect(r.x + 11, r.y + r.h - 10, 2, 9); g.fillRect(r.x + 20, r.y + r.h - 10, 2, 9);
  }
  // weeds
  for (var w = 0; w < p.weeds; w++) {
    var wx = r.x + r.w * (.18 + w * .28), wy = r.y + r.h - 22;
    if (!sprite(g, 'weed', wx, wy + 10, 26)) { g.fillStyle = '#4a8a2a'; for (var k = -2; k <= 2; k++) { g.save(); g.translate(wx, wy + 8); g.rotate(k * 0.35); rr(-2, -18, 4, 18, 2); g.fill(); g.restore(); } }
  }
  // birds on ripe rice
  if (p.st === 'ripe' && !D.up.scare) for (var bI = 0; bI < 2; bI++) {
    var bx = r.x + 40 + bI * 80 + Math.sin(t / 300 + bI) * 6, by = r.y + 30 + Math.abs(Math.sin(t / 200 + bI * 2)) * -8;
    if (!sprite(g, 'bird', bx, by, 18, bI)) { ell(bx, by, 7, 5, '#5a4a3a'); ell(bx + 5, by - 3, 3.5, 3.5, '#5a4a3a'); g.fillStyle = '#f0a030'; g.fillRect(bx + 8, by - 3, 4, 2); }
  }
  if (D.up.scare && p.st !== 'dry') {
    var sx = r.x + r.w - 18, sy = r.y + 40;
    if (!sprite(g, 'scarecrow', sx, sy, 40)) { g.fillStyle = '#7a5530'; rr(sx - 1.5, sy - 36, 3, 36, 1); g.fill(); rr(sx - 12, sy - 28, 24, 3, 1); g.fill(); ell(sx, sy - 36, 6, 6, '#f2d6a2'); g.fillStyle = '#c99a4a'; g.beginPath(); g.moveTo(sx - 10, sy - 38); g.lineTo(sx, sy - 48); g.lineTo(sx + 10, sy - 38); g.fill(); }
  }
  // status chip
  var chip = plotChip(p, t);
  if (chip) label(r.x + r.w / 2, r.y + 14, chip[0] + (plotRai(p) > 1 ? ' · ' + plotRai(p) + ' ไร่' : ''), '#fff', chip[1]);
  if (selected) { g.strokeStyle = '#fff'; g.lineWidth = 4; g.setLineDash([10, 6]); rr(r.x - 2, r.y - 2, r.w + 4, r.h + 4, 11); g.stroke(); g.setLineDash([]); }
}
function plotChip(p, t) {
  if (p.st === 'dry') return ['ดินแห้ง · ต้องไถ', '#a07a3a'];
  if (p.st === 'stubble') return ['ตอซัง · ไถใหม่', '#a07a3a'];
  if (p.st === 'plowed') return ['พร้อมดำนา', '#7a5530'];
  if (p.st === 'ripe') return ['🌾 สุกแล้ว! เกี่ยวได้', '#d08a00'];
  if (p.st === 'grow') {
    if (p.water <= 25) return ['💧 น้ำแห้ง! โตช้า', '#c0412f'];
    if (p.weeds > 0) return ['🌿 มีวัชพืช ' + p.weeds, '#5a8a2a'];
    return ['โต ' + Math.floor(p.p * 100) + '% · น้ำ ' + Math.round(p.water) + '%', '#2f7d3a'];
  }
  return null;
}
function drawFieldPlaceholder(p, r, t) {
  if (p.st === 'dry' || p.st === 'stubble' || p.st === 'plowed') {
    g.fillStyle = FIELD_COLORS[p.st]; g.fillRect(r.x, r.y, r.w, r.h);
    g.strokeStyle = 'rgba(0,0,0,.12)'; g.lineWidth = 2;
    if (p.st === 'plowed') for (var i = 1; i < 9; i++) { g.beginPath(); g.moveTo(r.x, r.y + i * 13); g.lineTo(r.x + r.w, r.y + i * 13 + 4); g.stroke(); }
    else if (p.st === 'dry') for (var c = 0; c < 10; c++) { var cx = r.x + (c * 47 % r.w), cy = r.y + (c * 29 % r.h); g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + 10, cy + 6); g.lineTo(cx + 6, cy + 14); g.stroke(); }
    else for (var s = 0; s < 40; s++) { var sx = r.x + 8 + (s * 37 % (r.w - 16)), sy = r.y + 10 + (s * 53 % (r.h - 20)); g.fillStyle = '#b08a4a'; g.fillRect(sx, sy, 2, 7); }
    return;
  }
  g.fillStyle = '#789580'; g.fillRect(r.x, r.y, r.w, r.h);
}

function drawCat(t) {
  if (!D.up.cat) return;
  var x = L.barn.x - 40, y = L.barn.y + 50;
  if (sprite(g, 'cat', x, y, 24)) return;
  ell(x, y - 7, 9, 6, '#f0a040'); ell(x + 8, y - 12, 5.5, 5, '#f0a040');
  g.fillStyle = '#f0a040'; g.beginPath(); g.moveTo(x + 5, y - 16); g.lineTo(x + 6, y - 21); g.lineTo(x + 9, y - 16); g.fill(); g.beginPath(); g.moveTo(x + 9, y - 16); g.lineTo(x + 12, y - 20); g.lineTo(x + 12, y - 14); g.fill();
}
function drawRain(t) {
  if (t >= D.rain) { RAINDROPS.length = 0; return; }
  while (RAINDROPS.length < 90) RAINDROPS.push({ x: rnd(-20, 420), y: rnd(-60, 760), v: rnd(380, 520) });
  g.strokeStyle = 'rgba(200,220,255,.6)'; g.lineWidth = 1.5; g.beginPath();
  RAINDROPS.forEach(function (d) { d.y += d.v / 60; d.x -= 1.5; if (d.y > 770) { d.y = -20; d.x = rnd(-20, 440); } g.moveTo(d.x, d.y); g.lineTo(d.x - 3, d.y + 10); });
  g.stroke();
  g.fillStyle = 'rgba(40,60,90,.12)'; g.fillRect(-200, -200, 800, 1200);
}
function drawFX(dt) {
  for (var i = FX.length - 1; i >= 0; i--) {
    var f = FX[i]; f.t += dt;
    if (f.dirt) { if (f.t > 500) { FX.splice(i, 1); continue; } ell(f.x + f.vx * f.t / 500, f.y - Math.sin(f.t / 500 * Math.PI) * 10, 2.5, 2, '#6a4a2a'); continue; }
    if (f.t > 1400) { FX.splice(i, 1); continue; }
    var a = 1 - f.t / 1400;
    g.globalAlpha = a; g.font = 'bold 16px sans-serif'; g.textAlign = 'center';
    g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.35)'; g.strokeText(f.text, f.x, f.y - f.t / 30);
    g.fillStyle = f.color; g.fillText(f.text, f.x, f.y - f.t / 30);
    g.globalAlpha = 1;
  }
}

var drawOrder = Object.keys(W);
function render(t, dt, selected) {
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = '#9fd86f'; g.fillRect(0, 0, cv.width, cv.height);
  g.setTransform(VIEW.s, 0, 0, VIEW.s, VIEW.ox, VIEW.oy);
  drawGround(t);
  drawHouse(); drawYard(t); drawBarn(); drawCat(t);
  for (var i = 0; i < D.plots.length; i++) drawPlot(D.plots[i], t, selected === i);
  drawMill(t); drawCoop();
  drawGrainStations(t);
  drawWallow(t);
  drawEgrets(t, dt);
  // draw characters back-to-front
  if (activeMachine() && D.plower !== 'tiller') drawBuffalo(t);    // the tractor lets Tui rest in the mud
  drawOrder.sort(function (a, b) { return W[a].y - W[b].y; });
  drawOrder.forEach(function (who) {
    if (MACHINES[who]) drawFieldMachine(who, t);
    else if (who !== 'buffalo') drawFieldHand(t, who);
    else if (activeMachine()) drawMachine(t);
    else drawBuffalo(t);
  });
  drawSleep(t);
  drawFX(dt);
  drawRain(t);
  drawLight(t, dt);
  drawFlyers(t, dt);
}

// ---- src/055-life.js ----
// Life on the farm: day and night, wind over the rice, the mud wallow, egrets, fireflies,
// and the little rewards that fly into the barn and the money counter.

// ---- day and night (one in-game day = DAY_MS) ----
// 0 .. .62 day · .62 .. .80 sunset into night · .80 .. .94 night · .94 .. 1 dawn
function dayFraction(t) { return (((t - D.start) % DAY_MS) + DAY_MS) % DAY_MS / DAY_MS; }
function nightAmount(t) {
  var f = dayFraction(t);
  if (f < .62) return 0;
  if (f < .72) return (f - .62) / .10 * .35;
  if (f < .80) return .35 + (f - .72) / .08 * .65;
  if (f < .94) return 1;
  return 1 - (f - .94) / .06;
}
function duskAmount(t) {
  var f = dayFraction(t);
  if (f > .60 && f < .82) return Math.sin((f - .60) / .22 * Math.PI);
  if (f > .92) return Math.sin((f - .92) / .08 * Math.PI) * .6;   // pink dawn
  return 0;
}

// A soft glow, drawn once and reused (cheaper than a gradient per firefly).
var GLOW = null;
function glowSprite() {
  if (GLOW) return GLOW;
  GLOW = document.createElement('canvas'); GLOW.width = GLOW.height = 64;
  var c = GLOW.getContext('2d'), gr = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.25, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = gr; c.fillRect(0, 0, 64, 64);
  return GLOW;
}
function glow(x, y, r, color, a) {
  var s = glowSprite();
  g.globalAlpha = a; g.fillStyle = color;
  g.drawImage(s, x - r, y - r, r * 2, r * 2);
  g.globalAlpha = 1;
}
// Coloured glows: tint the white glow by drawing it with a colour overlay on a small cache.
var GLOW_TINT = {};
function tintedGlow(color) {
  if (GLOW_TINT[color]) return GLOW_TINT[color];
  var c = document.createElement('canvas'); c.width = c.height = 64;
  var x = c.getContext('2d'); x.drawImage(glowSprite(), 0, 0);
  x.globalCompositeOperation = 'source-in'; x.fillStyle = color; x.fillRect(0, 0, 64, 64);
  return GLOW_TINT[color] = c;
}
function glowC(x, y, r, color, a) { g.globalAlpha = a; g.drawImage(tintedGlow(color), x - r, y - r, r * 2, r * 2); g.globalAlpha = 1; }

var STARS = [], FIREFLIES = [];
for (var si = 0; si < 34; si++) STARS.push({ x: (si * 97.3) % 420 - 10, y: -40 + (si * 53.7) % 100, p: si * 1.7, s: .6 + (si % 3) * .4 });
for (var fi = 0; fi < 22; fi++) FIREFLIES.push({ x: 30 + (fi * 71) % 340, y: 250 + (fi * 113) % 340, p: fi * 2.3, sp: .6 + (fi % 4) * .15 });
var lastRainEnd = 0;

function drawLight(t, dt) {
  var night = nightAmount(t), dusk = duskAmount(t);
  if (D.rain && t >= D.rain && D.rain > lastRainEnd) lastRainEnd = D.rain;
  // rainbow for 45 s after a shower, in daylight
  var since = t - lastRainEnd;
  if (lastRainEnd && since > 0 && since < 45000 && night < .3) {
    var a = Math.min(1, since / 4000, (45000 - since) / 8000) * .32 * (1 - night);
    var cols = ['#ff5a5a', '#ffa24a', '#ffe14a', '#6ad66a', '#5ab4ff', '#8a6aff'];
    g.lineWidth = 4;
    for (var i = 0; i < cols.length; i++) { g.strokeStyle = cols[i]; g.globalAlpha = a; g.beginPath(); g.arc(300, 150, 150 - i * 4, Math.PI * 1.08, Math.PI * 1.92); g.stroke(); }
    g.globalAlpha = 1;
  }
  if (night <= 0 && dusk <= 0) return;
  // colour the whole scene: warm at sunset and dawn, blue at night
  g.globalCompositeOperation = 'multiply';
  if (dusk > 0) { g.fillStyle = 'rgba(255,178,120,' + (dusk * .45) + ')'; g.fillRect(-200, -200, 800, 1200); }
  if (night > 0) { g.fillStyle = 'rgba(70,86,170,' + (night * .62) + ')'; g.fillRect(-200, -200, 800, 1200); }
  g.globalCompositeOperation = 'lighter';
  if (night > .2) {
    var n = (night - .2) / .8;
    STARS.forEach(function (s) { glow(s.x, s.y, 3 * s.s, '#fff', n * (.5 + .5 * Math.sin(t / 600 + s.p))); });
    // lamps: the house window, the mill and the co-op
    var flick = .9 + Math.sin(t / 130) * .05 + Math.sin(t / 47) * .03;
    glowC(66, 131, 34, '#ffb44a', n * .55 * flick); glowC(66, 131, 12, '#ffe6a0', n * .9 * flick);
    glowC(L.mill.x, L.mill.y + 20, 26, '#ffc060', n * .35); glowC(L.coop.x - 19, L.coop.y + 17, 18, '#ffd07a', n * .4); glowC(L.coop.x + 29, L.coop.y + 17, 18, '#ffd07a', n * .4);
    // fireflies (หิ่งห้อย) over the paddies
    FIREFLIES.forEach(function (f) {
      var x = f.x + Math.sin(t / 1900 * f.sp + f.p) * 26, y = f.y + Math.sin(t / 1300 * f.sp + f.p * 1.3) * 14;
      var a2 = n * Math.max(0, Math.sin(t / 420 * f.sp + f.p));
      glowC(x, y, 9, '#c8ff6a', a2 * .55); glowC(x, y, 2.4, '#f4ffd0', a2);
    });
  }
  g.globalCompositeOperation = 'source-over';
}

// ---- wind over the rice ----
// A gust sweeps diagonally across the fields every few seconds; rice clumps lean as it passes.
function gustX(t) { return ((t / 7) % 1100) - 300; }
function gustAt(x, y, t) { var d = (x + y * .4 - gustX(t)) / 60; return Math.exp(-d * d); }
function windSheen(r, t) {
  var cx = gustX(t) - .4 * (r.y + r.h / 2);
  if (cx < r.x - 90 || cx > r.x + r.w + 90) return;
  var gr = g.createLinearGradient(cx - 80, 0, cx + 80, 0);
  gr.addColorStop(0, 'rgba(255,250,210,0)'); gr.addColorStop(.5, 'rgba(255,250,210,.2)'); gr.addColorStop(1, 'rgba(255,250,210,0)');
  g.fillStyle = gr; g.fillRect(r.x, r.y, r.w, r.h);
}

// ---- the mud wallow (ปลัก) ----
function drawWallow(t) {
  var w = L.wallow;
  ell(w.x, w.y + 1, 46, 17, 'rgba(70,110,40,.35)');                // damp grass ring
  ell(w.x, w.y, 42, 15, '#6b4a2b');
  ell(w.x, w.y - 1, 39, 13, '#7d5833');
  ell(w.x - 14, w.y - 6, 13, 2.8, 'rgba(255,240,210,.28)');          // shine
  ell(w.x + 20, w.y + 5, 7, 1.8, 'rgba(255,240,210,.18)');
  // reeds at the edge
  g.strokeStyle = '#5c9a36'; g.lineWidth = 1.6;
  [[-42, 4], [-37, 9], [37, 7], [42, 2]].forEach(function (r, i) {
    g.beginPath(); g.moveTo(w.x + r[0], w.y + r[1]); g.quadraticCurveTo(w.x + r[0] - 2, w.y + r[1] - 8, w.x + r[0] + Math.sin(t / 900 + i) * 2, w.y + r[1] - 14); g.stroke();
  });
}
function wallowFront(t) {
  var w = L.wallow, B = buffaloPosition();
  // wet mud line hugging the buffalo's body, and slow ripples
  ell(B.x - 2, B.y - 3, 25, 4.5, '#6f4d2c');
  ell(B.x - 2, B.y - 4.5, 22, 1.6, 'rgba(255,240,210,.25)');
  for (var i = 0; i < 2; i++) {
    var k = ((t / 2600) + i / 2) % 1;
    g.strokeStyle = 'rgba(255,240,210,' + (.35 * (1 - k)) + ')'; g.lineWidth = 1.2;
    g.beginPath(); g.ellipse(B.x - 2, B.y - 3, 25 + k * 12, 4.5 + k * 4, 0, 0, Math.PI * 2); g.stroke();
  }
  // a bubble now and then, and the tail flicking flies away
  var b = (t / 1700) % 1;
  if (b < .3) { g.strokeStyle = 'rgba(255,240,210,.5)'; g.lineWidth = 1; g.beginPath(); g.arc(w.x + 26, w.y + 3 - b * 6, 1.5 + b * 3, 0, 7); g.stroke(); }
  for (var f = 0; f < 2; f++) {
    var fx = B.x + 10 + Math.sin(t / 160 + f * 3) * 12, fy = B.y - 44 + Math.cos(t / 210 + f) * 7;
    ell(fx, fy, 1.3, 1.1, '#2a2a2a');
  }
}

// ---- egrets (นกกระยาง) follow the plough and wait by the canal ----
var EGRETS = [{ x: 236, y: 229, face: -1, fly: 0, ph: 0 }, { x: 268, y: 230, face: 1, fly: 0, ph: 2 }];
function drawEgrets(t, dt) {
  var B = W.buffalo, plowing = B.working && B.job && B.job.kind === 'plow', night = nightAmount(t) > .55;
  EGRETS.forEach(function (e, i) {
    var tx, ty;
    if (night) { tx = i ? 460 : -60; ty = 40 + i * 20; }
    else if (plowing) { tx = B.x - B.face * (50 + i * 16); ty = B.y + (i ? 9 : -5); }
    else { tx = 236 + i * 32; ty = 229 + i; }
    var dx = tx - e.x, dy = ty - e.y, d = Math.hypot(dx, dy);
    e.fly = d > 36 ? Math.min(1, e.fly + dt / 300) : Math.max(0, e.fly - dt / 400);
    var sp = (e.fly > .5 ? 120 : 22) * dt / 1000;
    if (d > 1.5) { var m = Math.min(d, sp); e.x += dx / d * m; e.y += dy / d * m; if (Math.abs(dx) > 1) e.face = dx > 0 ? 1 : -1; e.walk = (e.walk || 0) + m; }
    if (e.x < -50 || e.x > 450) return;
    drawEgret(e, t, d <= 1.5 && e.fly < .1);
  });
}
function drawEgret(e, t, still) {
  var alt = e.fly * 34, s = 1;
  ell(e.x, e.y, 7 * (1 - e.fly * .4), 2.2, 'rgba(40,60,20,' + (.22 * (1 - e.fly * .5)) + ')');
  g.save(); g.translate(e.x, e.y - alt); g.scale(e.face * s, s);
  if (e.fly > .3) {                                 // flying: wings flap, legs trail
    var flap = Math.sin(t / 70 + e.ph);
    g.strokeStyle = '#2a2a2a'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-5, -12); g.lineTo(-14, -10); g.stroke();
    ell(0, -13, 8, 3.6, '#fbfbf6');
    g.fillStyle = '#f2f2ea';
    g.beginPath(); g.moveTo(-3, -14); g.quadraticCurveTo(0, -14 - 14 * flap, 5, -15 - 16 * flap); g.lineTo(4, -13); g.closePath(); g.fill();
    ell(8, -15, 3, 2.6, '#fbfbf6');
    g.strokeStyle = '#f2b632'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(10, -15); g.lineTo(16, -14.5); g.stroke();
    g.restore(); return;
  }
  var step = Math.sin((e.walk || 0) / 3), peck = still ? Math.max(0, Math.sin(t / 380 + e.ph * 3)) : 0;
  g.strokeStyle = '#2a2a2a'; g.lineWidth = 1.2;                                   // legs
  g.beginPath(); g.moveTo(-1, -9); g.lineTo(-2 + step * 2, 0); g.moveTo(1, -9); g.lineTo(2 - step * 2, 0); g.stroke();
  ell(0, -12, 7, 4.2, '#fbfbf6');                                                  // body
  g.fillStyle = '#ecece2'; g.beginPath(); g.moveTo(-6, -12); g.lineTo(-11, -9); g.lineTo(-5, -10); g.fill();   // tail
  var hx = 5 + peck * 5, hy = -24 + peck * 20;                                    // neck bends down to peck
  g.strokeStyle = '#fbfbf6'; g.lineWidth = 2.4; g.lineCap = 'round';
  g.beginPath(); g.moveTo(4, -14); g.quadraticCurveTo(1 + peck * 4, -20 + peck * 8, hx, hy); g.stroke(); g.lineCap = 'butt';
  ell(hx + .5, hy, 2.6, 2.2, '#fbfbf6');
  g.fillStyle = '#1a1a1a'; g.fillRect(hx + 1, hy - 1.2, 1, 1);
  g.strokeStyle = '#f2b632'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(hx + 2.5, hy + .2); g.lineTo(hx + 8, hy + 1 + peck * 2); g.stroke();
  g.restore();
}

// ---- sleeping buffalo at night ----
function drawSleep(t) {
  var B = buffaloPosition();
  if (nightAmount(t) < .6 || B.moving || B.working) return;
  var hx = B.x + 16 * B.face, hy = B.y - (B.wallowing ? 34 : 50);
  for (var i = 0; i < 3; i++) {
    var k = ((t / 2400) + i / 3) % 1;
    g.globalAlpha = Math.sin(k * Math.PI); g.fillStyle = '#fff';
    g.font = 'bold ' + (8 + k * 8) + 'px sans-serif'; g.textAlign = 'center';
    g.fillText('z', hx + k * 16 + Math.sin(k * 6) * 3, hy - k * 26);
  }
  g.globalAlpha = 1;
}

// ---- rewards that fly: grain into the barn, coins into the money counter ----
var FLY = [], CONFETTI = [];
function hudPoint(id) {
  try { var r = document.getElementById(id).getBoundingClientRect(); if (r.width) return toWorld(r.left + 14, r.top + r.height / 2); } catch (e) {}
  return { x: 120, y: 0 };
}
function bumpPill(id) {
  try { var el = document.getElementById(id); el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); } catch (e) {}
}
fxHarvest = function (plotId, kg) {
  var c = plotCenter(plotId), first = true;
  floatText(c.x, c.y - 10, '+' + fmt(kg) + ' กก.', '#ffe27a');
  for (var i = 0; i < 18; i++) FLY.push({ kind: 'grain', x: c.x + rnd(-40, 40), y: c.y + rnd(-20, 20), vx: rnd(-50, 50), vy: rnd(-150, -70), t: -i * 25, rot: rnd(0, 6),
    to: function () { return { x: L.barn.x, y: L.barn.y - 20 }; },
    done: function () { if (first) { first = false; floatText(L.barn.x, L.barn.y - 70, '🌾+' + fmt(kg), '#ffe27a'); } } });
};
fxCoins = function (from, amount) {
  var n = Math.min(14, 5 + Math.floor(amount / 600)), x = from.x, y = from.y - 20;
  for (var i = 0; i < n; i++) FLY.push({ kind: 'coin', x: x + rnd(-14, 14), y: y + rnd(-6, 6), vx: rnd(-70, 70), vy: rnd(-170, -90), t: -i * 45, rot: rnd(0, 6),
    to: function () { return hudPoint('money-pill'); },
    done: function () { bumpPill('money-pill'); try { if (window.FarmHaptics) window.FarmHaptics.tap('tick'); } catch (e) {} } });
};
fxConfetti = function () {
  var cols = ['#ff5a7a', '#ffd23a', '#5ad66a', '#5ab4ff', '#ff9a3a', '#b46aff'];
  for (var i = 0; i < 80; i++) CONFETTI.push({ x: rnd(0, 400), y: rnd(-120, -10), vx: rnd(-25, 25), vy: rnd(70, 150), r: rnd(0, 6), vr: rnd(-6, 6), c: cols[i % cols.length], t: 0, w: rnd(4, 7) });
  W.buffalo.heartUntil = now() + 3000;     // เจ้าทุย jumps for joy
};
function drawFlyers(t, dt) {
  var s = dt / 1000;
  for (var i = FLY.length - 1; i >= 0; i--) {
    var f = FLY[i]; f.t += dt;
    if (f.t < 0) continue;
    if (f.t < 380) { f.x += f.vx * s; f.y += f.vy * s; f.vy += 420 * s; f.sx = f.x; f.sy = f.y; }
    else {
      var k = Math.min(1, (f.t - 380) / 620), e = k * k * (3 - 2 * k), to = f.to();
      f.x = f.sx + (to.x - f.sx) * e; f.y = f.sy + (to.y - f.sy) * e - Math.sin(k * Math.PI) * 40;
      if (k >= 1) { f.done(); FLY.splice(i, 1); continue; }
    }
    f.rot += s * 8;
    if (f.kind === 'coin') {
      var sx = Math.abs(Math.cos(t / 90 + i)) * .8 + .2;
      g.save(); g.translate(f.x, f.y); g.scale(sx, 1);
      ell(0, 0, 6, 6, '#c98a12'); ell(0, -.4, 5, 5, '#ffd23a'); ell(-1.6, -2, 1.6, 1.2, 'rgba(255,255,255,.8)');
      g.restore();
    } else {
      g.save(); g.translate(f.x, f.y); g.rotate(f.rot);
      ell(0, 0, 3.6, 1.8, '#e6a91e'); ell(-.6, -.5, 1.6, .7, '#fff0a8');
      g.restore();
    }
  }
  for (var j = CONFETTI.length - 1; j >= 0; j--) {
    var c = CONFETTI[j]; c.t += dt;
    if (c.t > 3200) { CONFETTI.splice(j, 1); continue; }
    c.x += (c.vx + Math.sin(c.t / 300 + j) * 30) * s; c.y += c.vy * s; c.r += c.vr * s;
    g.save(); g.translate(c.x, c.y); g.rotate(c.r); g.scale(1, Math.cos(c.t / 120 + j));
    g.globalAlpha = Math.min(1, (3200 - c.t) / 600); g.fillStyle = c.c; g.fillRect(-c.w / 2, -2, c.w, 4);
    g.restore();
  }
  g.globalAlpha = 1;
}

// ---- src/059-guide.js ----
// The lesson follows the actual farm so a returning player can continue from any plot.
function farmLesson() {
  if (!D.intro || D.stats.sold > 0) return null;
  function step(number, text, view, arg, action) {
    return { number: number, text: text, view: view, arg: arg, action: action };
  }
  var p, i;
  if (D.mill.queue) return step(6, 'เกวียนกำลังเข้าคิว ขายเสร็จแล้วเงินจะเข้าฟาร์ม', 'mill');
  if (D.yard.kg > 0) {
    if (D.yard.moist > 15 && !D.rainWarn && now() >= D.rain)
      return step(5, 'กำลังตากข้าว รอให้ความชื้นเหลือ 15% แล้วเก็บเข้ายุ้ง', 'barn');
    return step(5, 'เก็บข้าวจากลานกลับเข้ายุ้งเพื่อเตรียมขาย', 'barn', null, 'toBarn');
  }
  if (D.barn.kg >= 1) {
    if (D.barn.moist > 15 && !D.seen.lessonDried && !D.rainWarn && now() >= D.rain)
      return step(5, 'นำข้าวเปียกจากยุ้งไปตาก จะขายได้ราคาดีขึ้น', 'barn', null, 'toYard');
    return step(6, 'เลือกจำนวนข้าวที่จะขายให้โรงสี แล้วรอรับเงิน', 'mill', null, 'sellMill');
  }
  // Teach the furthest-along crop first, even if the player chose a different plot.
  var states = ['ripe', 'grow', 'plowed', 'dry', 'stubble'];
  for (var state of states) {
    p = D.plots.find(function (plot) { return plot.owned && plot.st === state; });
    if (p) break;
  }
  if (!p) return null;
  i = p.id;
  if (p.st === 'grow') return step(3, p.water > 85 ? 'น้ำเต็มแล้ว รอให้รวงข้าวสุกสีทอง' :
    queuedOn(i, 'water') ? 'ลุงมีกำลังดูแลน้ำ รอให้ข้าวโต' : 'ไขน้ำเข้านาให้ต้นข้าว แล้วรอจนรวงเป็นสีทอง', 'plot', i, p.water > 85 || queuedOn(i, 'water') ? null : 'water');
  if (p.st === 'plowed' && D.inv.seed < plotRai(p) && !queuedOn(i, 'plant')) return step(2, 'ซื้อกล้าข้าวเพิ่มที่บ้านลุงมี แปลงนี้ใช้ ' + plotRai(p) + ' ชุด', 'shop', null, 'buy');
  var kind = p.st === 'ripe' ? 'harvest' : p.st === 'plowed' ? 'plant' : 'plow';
  var number = kind === 'harvest' ? 4 : kind === 'plant' ? 2 : 1;
  if (queuedOn(i, kind)) return step(number, 'สั่ง' + JOB[kind].name + 'แล้ว รอคนงานทำแปลงที่ ' + (i + 1) + ' ให้เสร็จ', 'plot', i);
  var instruction = kind === 'harvest' ? 'ข้าวสุกแล้ว ให้ลุงมีเกี่ยวข้าว' : kind === 'plant' ? 'ให้ลุงมีดำนา ใช้กล้าข้าว ' + plotRai(p) + ' ชุด' : 'ให้' + workerName('buffalo') + 'ไถดิน เตรียมนาสำหรับลงกล้า';
  return step(number, instruction, 'plot', i, kind);
}
function openLessonTarget() {
  var s = farmLesson();
  if (s) openSheet(s.view, s.arg);
}
function lessonMatches(s, act, arg) {
  if (!s || !s.action || sheetView !== s.view) return false;
  if (s.view === 'plot') return act === 'job' && arg === s.action + ':' + s.arg;
  if (s.action === 'buy') return act === 'buy' && arg === 'seed';
  return act === s.action;
}
// Build the notice from the same catalog and prices as the shop and land purchase buttons.
function unlocksFor(from, through, gift) {
  var items = [], links = [];
  function addLink(view, arg, title) { links.push({view:view, arg:arg, title:title}); }
  for (var level = from; level <= through; level++) {
    if (level === 2) {
      items.push('🤝 สหกรณ์เปิดแล้ว ขายข้าวราคาประกันและซื้อของราคาสมาชิกได้');
      addLink('coop', null, 'ไปสหกรณ์');
    }
    Object.keys(UPGRADES).forEach(function (key) {
      var u = UPGRADES[key];
      if (u.lvl !== level) return;
      if (key === 'robot' && gift) items.push('🎁 ได้รับเจ้าหัวมันฟรี 1 ตัว • ต่อเติมบ้านแล้วซื้อตัวที่สองได้ในราคา ' + baht(u.price));
      else items.push(u.icon + ' ' + u.name + ' • ซื้อที่บ้านลุงมี ' + baht(u.price));
      if (!links.some(function (l) { return l.view === 'shop'; })) addLink('shop', null, 'ไปบ้านลุงมี');
    });
    Object.keys(FACILITIES).forEach(function (key) {
      var f = FACILITIES[key];
      if (f.lvl !== level) return;
      var location = key === 'field' ? 'ที่แปลงนาของคุณ' : key === 'house' ? 'ที่บ้านลุงมี' : 'ที่ยุ้งฉางและลานตาก';
      items.push(f.name + ' ' + location + ' • ' + baht(f.price) + ' • ' + f.benefit);
      var view = key === 'field' ? 'plot' : key === 'house' ? 'shop' : 'barn';
      var arg = key === 'field' ? 0 : null;
      if (!links.some(function (l) { return l.view === view && l.arg === arg; })) addLink(view, arg, location);
    });
    Object.keys(MACHINES).forEach(function (key) {
      var m = MACHINES[key];
      if (m.lvl !== level) return;
      items.push('🚜 ' + m.name + ' • ' + baht(m.price) + ' • ' + m.desc);
      if (!links.some(function (l) { return l.view === 'shop'; })) addLink('shop', null, 'ดูเครื่องจักรในร้าน');
    });
    Object.keys(LAND_EXPANSION).forEach(function (size) {
      var e = LAND_EXPANSION[size];
      if (e.lvl !== level) return;
      items.push('🌾 ขยายแปลงเดิมเป็น ' + size + ' ไร่ • ' + baht(e.price) + ' ต่อแปลง');
      if (!links.some(function (l) { return l.view === 'plot' && l.arg === 0; })) addLink('plot', 0, 'ดูการขยายแปลง');
    });
    PLOT_BUY.forEach(function (offer, index) {
      if (offer && offer.lvl === level) {
        var name = 'ที่นาแปลงที่ ' + (index + 1);
        items.push('🌾 ' + name + ' • ซื้อที่ป้ายแปลง ' + baht(offer.cost));
        addLink('plot', index, 'ไปแปลงที่ ' + (index + 1));
      }
    });
  }
  return { un:items, links:links };
}

// ---- src/06-ui.js ----
// UI: top bar, goal hint, bottom dock, sheets, toasts and rewarded ads.
function $(id) { return document.getElementById(id); }
var sheetView = null, sheetArg = null, sheetHtml = '', selectedPlot = -1;

function toast(text, kind) {
  var box = $('toasts'), el = document.createElement('div');
  el.className = 'toast ' + (kind || ''); el.textContent = text;
  box.appendChild(el);
  setTimeout(function () { el.classList.add('out'); }, 2600);
  setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 3100);
  while (box.children.length > 3) box.removeChild(box.firstChild);
}
onToast = toast;
onLevelUp = function (lvl, robotGift) {
  var prev = D.levelNotice;
  D.levelNotice = { from: prev ? prev.from : lvl, lvl: lvl, gift: robotGift || !!(prev && prev.gift) };
  if (!SIM_QUIET) {
    fxConfetti();
    if (sheetView) toast('เลเวล ' + lvl + '! แตะดาวเลเวลเพื่อดูของที่ปลดล็อก', 'gold');
  }
};
function openLevelNotice() {
  if (!D.levelNotice || stageOpen()) return;
  if (!D.levelNotice.shown) {          // present each new tool on stage first, then the summary
    D.levelNotice.shown = true; save();
    startShowcase(D.levelNotice, function () { openSheet('level'); });
    return;
  }
  openSheet('level');
}
function acknowledgeLevel() {
  if (sheetView === 'level') { D.levelNotice = null; save(); }
}

// ---- rewarded ads ----
// Android: the app's FarmAds bridge shows an AdMob rewarded video. Browser builds simulate one.
function watchAd(onEarned) {
  if (window.farmAdResult) return;
  var ads = window.FarmAds;
  function finish(status) {
    if (window.farmAdResult !== finish) return;
    window.farmAdResult = null;
    if (status === 'earned') { onEarned(); save(); refreshSheet(true); }
    else if (status === 'closed') toast('ต้องดูวิดีโอจนจบจึงจะได้รางวัล', 'red');
    else toast('ยังไม่มีวิดีโอตอนนี้ ลองใหม่อีกครั้งนะ', 'red');
  }
  window.farmAdResult = finish;
  if (ads && ads.showRewarded) {
    try { ads.showRewarded(); } catch (e) { finish('unavailable'); }
    return;
  }
  var o = $('adsim'); o.hidden = false;
  setTimeout(function () { o.hidden = true; finish('earned'); }, TEST ? 10 : 1400);
}

// ---- top bar ----
function hud(t) {
  $('lvl').textContent = D.lvl;
  $('coop-button').hidden = !coopOpen();
  $('xpfill').style.width = Math.min(100, D.xp / xpNeed(D.lvl) * 100) + '%';
  $('money').textContent = fmt(D.money);
  $('gems').textContent = fmt(D.gems);
  var clock = $('work-clock'), minutes = Math.max(0, Math.ceil((D.clockUntil - t) / 60000));
  var label = minutes ? '⏱ ' + minutes + ' นาที' : '⏱ นาฬิกา';
  if (clock.textContent !== label) clock.textContent = label;
  $('inv-seed').textContent = D.inv.seed; $('inv-fert').textContent = D.inv.fert; $('inv-dung').textContent = D.inv.dung;
  var s = seasonOf(D.day);
  $('day').textContent = (nightAmount(t) > 0.5 ? '🌙 ' : '') + 'วันที่ ' + (D.day + 1) + ' · ' + SEASON_NAME[s] + (t < D.rain ? ' · 🌧️' : D.drought ? ' · ☀️แล้ง' : '');
  var tm = DAY_MS - ((t - D.start) % DAY_MS);
  $('price').textContent = 'โรงสี ฿' + millPrice().toFixed(2) + '  ⏱' + Math.floor(tm / 60000) + ':' + ('0' + Math.floor(tm / 1000) % 60).slice(-2);
  var lesson = farmLesson(), goal = $('goal');
  var message = lesson ? 'ลุงมีสอนทำนา ' + lesson.number + '/6 · ' + lesson.text + ' ›' : goalText(t);
  if (goal.textContent !== message) goal.textContent = message;
  goal.disabled = !lesson;
  $('lvl').classList.toggle('unread', !!D.levelNotice);
  $('news-dot').hidden = !D.news.length || D.seen.news === D.news[0].text;
}
function goalText(t) {
  var P = D.plots.filter(function (p) { return p.owned; });
  if (D.rainWarn && D.yard.kg > 0) return '🌧️ ฝนกำลังมา! แตะลานตากแล้ว "เก็บเข้ายุ้ง"';
  if (P.some(function (p) { return p.st === 'ripe' && !queuedOn(p.id, 'harvest'); }))
    return D.up.harvester ? '🌾 ข้าวสุกแล้ว แตะแปลงเพื่อส่งรถเกี่ยว' : '🌾 ข้าวสุกแล้ว! แตะแปลงนาแล้วสั่งเกี่ยวข้าว';
  var harvesting = D.tasks.harvester[0];
  if (harvesting) return '🌾 รถเกี่ยวรับงานแปลง ' + (harvesting.plot + 1) + ' แล้ว';
  if (P.some(function (p) { return p.st === 'grow' && p.water <= 25; })) return '💧 นาน้ำแห้ง ข้าวโตช้า — แตะแปลงแล้ว "ไขน้ำ"';
  if (!D.stats.plowed) return '👉 แตะแปลงนา แล้วให้' + workerName('buffalo') + 'ไถนา';
  if (!D.stats.planted) return '👉 ไถแล้ว! เลือกคนดำนา (ใช้กล้า 1 ชุดต่อไร่)';
  if (!D.stats.harvests) return '⏳ รอข้าวโต · ไขน้ำ ถอนหญ้า ใส่ปุ๋ย ให้ได้ผลผลิตเยอะ';
  if (!D.stats.sold && D.barn.kg > 0) return '🏭 ข้าวชื้นโดนหักราคา — ตากที่ลานก่อน หรือขายโรงสีเลยก็ได้';
  if (D.barn.kg > 0 && D.barn.moist > 16 && D.yard.kg === 0) return '☀️ ข้าวในยุ้งชื้น ' + Math.round(D.barn.moist) + '% — ย้ายไปลานตากจะขายได้ราคาดีขึ้น';
  if (D.lvl < 2) return '⭐ เก็บประสบการณ์ถึงเลเวล 2 เพื่อเปิดสหกรณ์';
  if (P.some(function (p) { return p.st === 'dry' || p.st === 'stubble'; })) return 'มีแปลงว่าง ให้' + workerName('buffalo') + 'ไถเตรียมรอบใหม่';
  if (D.inv.seed === 0) return '🌱 กล้าหมด ซื้อที่ร้านค้า (สหกรณ์ถูกกว่า 20%)';
  return '📰 ดูข่าวตลาด เลือกวันขายข้าวให้ได้ราคาดี';
}

// ---- sheets ----
function openSheet(view, arg) {
  gemQuote = null;
  sheetView = view; sheetArg = arg; sheetHtml = '';
  selectedPlot = view === 'plot' ? arg : -1;
  $('sheet').classList.add('open');
  refreshSheet(true);
  try { if (window.FarmHaptics) window.FarmHaptics.tap('light'); } catch (e) {}
}
function closeSheet() { gemQuote = null; sheetView = null; selectedPlot = -1; $('sheet').classList.remove('open'); }
var nextSheetRefresh = 0;
function refreshSheet(force) {
  if (!sheetView) return;
  var sheet = $('sheet'), t = now();
  if (!force && (t < nextSheetRefresh || sheet.matches(':active') === true)) return;
  nextSheetRefresh = t + 750;
  activeLesson = farmLesson();
  var r = VIEWS[sheetView](sheetArg, now());
  var lesson = activeLesson;
  activeLesson = null;
  if (!r) { closeSheet(); return; }
  var hint = lesson && lesson.view === sheetView && (sheetView !== 'plot' || lesson.arg === sheetArg)
    ? '<p class="lesson-line"><b>ลุงมีสอนทำนา ' + lesson.number + '/6</b> · ' + lesson.text + '</p>' : '';
  var html = '<div class="sh-head"><b>' + r.title + '</b><button class="x" data-act="close">✕</button></div><div class="sh-body">' + hint + r.body + '</div>';
  if (html !== sheetHtml) {
    var previous = sheetHtml && sheet.querySelector('.sh-body');
    var scrollTop = previous ? previous.scrollTop : 0;
    sheetHtml = html;
    sheet.innerHTML = html;
    if (scrollTop) sheet.querySelector('.sh-body').scrollTop = scrollTop;
  }
  if (sheetView === 'exchange') syncExchangeForm();
}
var activeLesson = null;
function btn(act, arg, text, cls, disabled) {
  if (!disabled && lessonMatches(activeLesson, act, arg)) cls = (cls || '') + ' lesson-target';
  return '<button class="btn ' + (cls || '') + '" data-act="' + act + '" data-arg="' + (arg === undefined ? '' : arg) + '"' + (disabled ? ' disabled' : '') + '>' + text + '</button>';
}
function bar(pct, color) { return '<div class="bar"><i style="width:' + clamp(pct, 0, 100) + '%;background:' + (color || '#4fbf33') + '"></i></div>'; }
function secs(ms) { ms = Math.max(0, ms); var m = Math.floor(ms / 60000), s = Math.floor(ms / 1000) % 60; return (m ? m + ' นาที ' : '') + s + ' วิ'; }

var STATE_NAME = { dry: 'ดินแห้ง', stubble: 'ตอซัง (เพิ่งเกี่ยว)', plowed: 'ไถแล้ว พร้อมดำนา', grow: 'ข้าวกำลังโต', ripe: 'ข้าวสุก พร้อมเกี่ยว' };
function facilityCard(key, plotId) {
  var f = FACILITIES[key], owned = key === 'field' ? D.plots[plotId].improved : D.up[key];
  if (!owned && D.lvl < f.lvl) return '';
  var detail = '<b>' + f.name + '</b><p>' + f.benefit + '</p>';
  if (owned) return '<div class="box">' + detail + '<span class="tag green">ระดับ 2 แล้ว</span></div>';
  return '<div class="box">' + detail + btn('facility', key + (key === 'field' ? ':' + plotId : ''), 'อัปเกรด · ' + baht(f.price), 'gold', D.money < f.price) + '</div>';
}
function expansionCard(p) {
  var size = plotRai(p), next = size + 1, offer = LAND_EXPANSION[next];
  if (!offer) return '<div class="box"><b>ขยายเต็มพื้นที่แล้ว · ' + size + ' ไร่</b></div>';
  var base = BASE_YIELD * next * (p.improved ? 1.1 : 1);
  var detail = '<b>ขยายแปลงเดิมเป็น ' + next + ' ไร่</b><p>ผลผลิตพื้นฐาน ' + fmt(base) + ' กก. ต่อรอบ · ใช้กล้า ' + next + ' ชุด</p>';
  var reason = D.lvl < offer.lvl ? 'ปลดล็อกเลเวล ' + offer.lvl : !canResize(p) ? 'ขยายได้หลังเกี่ยวเสร็จ ก่อนสั่งไถรอบใหม่' : D.money < offer.price ? 'เงินฟาร์มยังไม่พอ' : '';
  return '<div class="box">' + detail + btn('expand', p.id + ':' + next, 'ขยาย · ' + baht(offer.price), 'gold', !!reason) +
    (reason ? '<p class="note">' + reason + '</p>' : '') + '</div>';
}
function hasSaleVideo() { return !!(window.FarmAds && window.FarmAds.showRewarded); }
function videoSaleButton(market) {
  var offer = videoSaleOffer(market);
  if (!offer) return '';
  var base = Math.round(offer.kg * offer.unitPrice);
  return '<div class="box">' + btn('videoSale', market, '▶ ดูวิดีโอ ขายข้าวรับเงิน ×' + SALE_VIDEO.multiplier +
    '<small>' + fmt(offer.kg) + ' กก. · ' + baht(base) + ' → ' + baht(videoSaleValue(offer.kg, offer.unitPrice)) + '</small>', 'gold big', !hasSaleVideo()) +
    '<p class="note">ต่อวิดีโอ 1 ครั้ง สูงสุด ' + fmt(SALE_VIDEO.maxKg) + ' กก. · ' +
    (hasSaleVideo() ? '' : 'ดูได้ในแอป Android · ') + (market === 'mill' ? 'รับเงินเมื่อถึงคิวโรงสี' : 'รับเงินวันถัดไปในเกม') + '</p></div>';
}
function machineShelf() {
  var busy = D.tasks.buffalo.length > 0;
  var plows = '', others = '';
  Object.keys(MACHINES).sort(function (a, b) { return MACHINES[a].lvl - MACHINES[b].lvl; }).forEach(function (key) {
    var m = MACHINES[key], action;
    if (!D.up[key]) {
      action = D.lvl < m.lvl ? '<span class="tag">🔒 เลเวล ' + m.lvl + '</span>' :
        btn('machine', key, 'ซื้อ · ' + baht(m.price), 'gold', D.money < m.price);
    } else if (m.plow) {
      action = D.plower === key ? '<span class="tag green">กำลังใช้งาน</span>' : btn('plower', key, 'เลือกใช้ไถนา', '', busy);
    } else {
      action = btn('equipment', key, m.jobs ? 'เลือกงานลงแปลง' : 'ดูงานที่ยุ้ง', 'green');
    }
    var card = '<div class="card"><img class="machine-pic" src="assets/' + key + '.webp" alt=""><b>' + m.name +
      '</b><small>' + m.desc + '</small><small>เลเวล ' + m.lvl + ' · ' + baht(m.price) + '</small>' + action + '</div>';
    if (m.plow) plows += card; else others += card;
  });
  var team = '<p class="note">เก็บเงินซื้อรถไถได้เร็วขึ้นด้วยการขายข้าวแบบดูวิดีโอ ×' + SALE_VIDEO.multiplier + ' ที่โรงสีหรือสหกรณ์</p><p>ผู้ไถตอนนี้ · <b>' + workerName('buffalo') + '</b></p>';
  if (activeMachine()) team += btn('plower', 'buffalo', 'ใช้เจ้าทุยไถนา', '', busy);
  if (busy && (D.up.tiller || D.up.tractor)) team += '<p class="note">สลับผู้ไถได้เมื่อคิวไถว่าง</p>';
  return '<h4>รถไถประจำฟาร์ม</h4>' + team + '<div class="cards">' + plows + '</div>' +
    '<h4>เครื่องจักรลงแปลงและหลังเก็บเกี่ยว</h4><div class="cards">' + others + '</div>';
}
function machineOrderButton(key, kind, plot, label) {
  return btn('machineJob', key + ':' + kind + ':' + plot.id, label, 'green', !!canDo(kind, plot) || D.tasks[key].length >= 4);
}
function stationCards(t) {
  var body = '';
  if (D.up.thresher) {
    var q = D.threshLots;
    body += '<div class="box"><b>เครื่องนวดข้าว</b><p>' + (q.length ? 'กำลังนวด ' + fmt(q[0].kg) +
      ' กก. · อีก ' + secs(q[0].at - t) + ' · รออีก ' + (q.length - 1) + ' ล็อต' : 'พร้อมรับรวงจากคนหรือหุ่นที่เกี่ยว ได้เมล็ดเพิ่ม 10%') + '</p></div>';
  }
  if (D.up.dryer) {
    var offer = dryerOffer(), lot = D.dryerLot;
    body += '<div class="box"><b>เครื่องอบข้าว</b><p>' + (lot ? 'กำลังอบ ' + fmt(lot.kg) + ' กก. · อีก ' + secs(lot.at - t) :
      'รับข้าวจากยุ้งรอบละไม่เกิน ' + fmt(DRYER_CAPACITY) + ' กก. อบถึงความชื้น 15% แล้วคืนเข้ายุ้ง') + '</p>';
    if (offer) body += btn('startDryer', '', 'อบ ' + fmt(offer.kg) + ' กก. · ' + secs(offer.ms) + ' · ค่าอบ ' + baht(offer.cost), 'gold', D.money < offer.cost);
    else if (!lot) body += '<small>รอข้าวในยุ้งที่มีความชื้นเกิน 15%</small>';
    body += '</div>';
  }
  return body;
}
var gemQuote = null;
function waitCard(w) {
  var quote = gemQuote && gemQuote.id === w.id ? gemQuote : null;
  var cost = quote ? Math.min(w.cost, quote.cost) : w.cost;
  var buttons = quote ? btn('rushConfirm', w.id, 'ยืนยันใช้ ' + cost + ' เพชร', 'gold', D.gems < cost) +
    btn('rushCancel', '', 'กลับ', '') : btn('rushGems', w.id, '💎 ' + cost + ' เพชร · เสร็จทันที', '', D.gems < cost) +
    btn('rushVideo', w.id, (hasSaleVideo() ? '▶ ดูวิดีโอ' : '▶ วิดีโอจำลองบนเว็บ') + ' · เสร็จทันที', 'gold');
  return '<div class="box wait-card"><b>' + w.title + '</b><p>เหลือประมาณ ' + secs(Math.ceil(w.remaining / 1000) * 1000) +
    '</p><div class="row">' + buttons + '</div></div>';
}
function waitsAt(t, location, arg) {
  return farmWaits(t).filter(function (w) { return w.location === location && (location !== 'plot' || w.arg === arg); }).map(waitCard).join('');
}
function enteredGems() {
  var raw = $('exchange-amount').value;
  if (typeof raw !== 'string') return 0;
  var digits = raw.trim().replace(/[๐-๙]/g, function (ch) { return String(ch.charCodeAt(0) - 0x0e50); });
  return /^(?:[0-9]+|[0-9]{1,3}(?:,[0-9]{3})+)$/.test(digits) ? Number(digits.replace(/,/g, '')) : 0;
}
function syncExchangeForm() {
  var amount = enteredGems(), credit = exchangeCredit(amount);
  var reason = amount > D.gems ? 'เพชรไม่พอ' : 'กรอกจำนวนเต็มตั้งแต่ 1 เพชร';
  $('exchange-balance').textContent = fmt(D.gems);
  var message = credit ? 'จะได้รับ ' + fmt(credit) + ' เงินฟาร์ม' :
    ($('exchange-amount').value ? reason : 'กรอกจำนวนเพชรเพื่อดูเงินที่จะได้รับ');
  if ($('exchange-result').textContent !== message) $('exchange-result').textContent = message;
  $('exchange-next').disabled = !credit;
}
var VIEWS = {
  gemPacks: function () {
    var cards = Object.keys(GEM_PACKS).map(function (productId) {
      var pack = GEM_PACKS[productId];
      return '<div class="gem-pack"><span>' + pack.name + '<strong>' + fmt(pack.gems) + ' เพชร</strong></span><b>' +
        fmt(pack.priceThb) + ' บาท</b></div>';
    }).join('');
    return { title: '💎 แพ็กเพชร', body: '<p>เพชรของคุณ <b>' + fmt(D.gems) + '</b></p>' +
      '<h4>แพ็กที่เตรียมเปิดขาย</h4><div class="gem-packs">' + cards + '</div>' +
      '<p class="note">ราคาที่แสดงเป็นราคาอ้างอิงสำหรับประเทศไทย ยังไม่เปิดรับชำระเงิน</p>' };
  },
  exchange: function (previous) {
    var value = Number.isSafeInteger(previous) && previous > 0 ? previous : '';
    return { title: 'แลกเพชรเป็นเงินฟาร์ม', body: '<p>คุณมี <b id="exchange-balance"></b> เพชร · 1 เพชร = ' +
      FARM_MONEY_PER_GEM + ' เงินฟาร์ม</p><label for="exchange-amount">จำนวนเพชรที่ต้องการแลก</label>' +
      '<input class="exchange-input" id="exchange-amount" type="text" inputmode="numeric" autocomplete="off" placeholder="กรอกจำนวนเพชร" value="' + value + '">' +
      '<p id="exchange-result" class="exchange-output" aria-live="polite"></p>' +
      '<button type="button" class="btn gold" id="exchange-next" data-act="exchangeOffer" disabled>ตรวจยอดก่อนแลก</button>' };
  },
  exchangeConfirm: function (amount) {
    return { title: 'ยืนยันแลกเพชร', body: '<p>ใช้ <b>' + fmt(amount) + ' เพชร</b> รับ <b>' +
      fmt(amount * FARM_MONEY_PER_GEM) + ' เงินฟาร์ม</b></p><p>เหลือ ' + fmt(Math.max(0, D.gems - amount)) + ' เพชรหลังแลก</p><div class="row">' +
      btn('exchangeApply', '', 'ยืนยันแลก', 'gold', !exchangeCredit(amount)) + btn('editExchange', '', 'แก้จำนวน', '') + '</div>' };
  },
  waits: function (arg, t) {
    var list = farmWaits(t);
    return { title: '💎 เพชรและเวลางาน', body: '<p><b>มี ' + fmt(D.gems) + ' เพชร</b></p>' + btn('openExchange', '', 'แลกเพชรเป็นเงินฟาร์ม', 'gold') +
      (list.length ? '<p class="note">เลือกงานที่จะเร่ง · ใช้ 1 เพชรต่อเวลาที่เหลือ 1 นาที เศษนาทีปัดขึ้น หรือดูวิดีโอให้จบ</p>' +
        list.map(waitCard).join('') : '<p>ยังไม่มีงานที่ต้องรอ เมื่อสั่งงาน ปลูกข้าว หรือนำข้าวไปขาย เวลาจะขึ้นที่นี่</p>') +
      btn('openClock', '', 'เปิดนาฬิกาทำงานอัตโนมัติ', '') };
  },
  equipment: function (key, t) {
    var m = MACHINES[key];
    if (!m || !m.jobs || !D.up[key]) return null;
    var body = '<p>' + m.desc + '</p>', choices = '';
    D.plots.forEach(function (p) {
      if (!p.owned) return;
      m.jobs.forEach(function (kind) {
        if (!canDo(kind, p)) choices += machineOrderButton(key, kind, p, JOB[kind].name + ' · แปลง ' + (p.id + 1) + ' (' + plotRai(p) + ' ไร่)');
      });
    });
    return { title: m.name, body: body + (choices ? '<div class="row">' + choices + '</div>' : '<p class="note">ยังไม่มีแปลงพร้อมรับงานนี้</p>') + queueHtml(t, key) };
  },
  intro: function () {
    return { title: '🌾 Tui Farm ทุยฟาร์ม', body:
      '<div class="talk"><img class="face" src="assets/farmer_front.webp" alt=""><p><b>ลุงมี:</b> สวัสดีหลานเอ๊ย! นี่คือนา 3 ไร่ของบ้านเรา กับเพื่อนคู่ใจ <b>เจ้าทุย</b> 🐃</p></div>' +
      '<div class="talk"><img class="face" src="assets/tui_happy.webp" alt=""><p><b>เจ้าทุย:</b> มอออ~ (แตะตัวข้าเพื่อลูบหัวนะ ข้าจะทำงานเร็วขึ้น)</p></div>' +
      (ROBOT_LAUNCH_PROMO ? '<p class="note">🎁 ของขวัญผู้เล่นใหม่ ถึงเลเวล 3 รับเจ้าหัวมันช่วยทำนาฟรี</p>' : '') +
      '<p class="note">ไถ → ดำนา → ดูแลน้ำ → เกี่ยว → ตาก → ขายให้โรงสีหรือสหกรณ์ เก็บเงินขยายนา แล้วพาฟาร์มไปสู่ยุคไฮเทค!</p>' +
      '<p class="note">ทุนเริ่มฟาร์ม 1,500 เงินฟาร์ม และ 100 เพชร • แตะปุ่มเพชรข้างเงินเพื่อดูเวลางานและเลือกเร่งได้</p>' +
      '<div class="row" style="justify-content:center">' + btn('introLessons', '', '📺 ดูวิดีโอสอนก่อน', 'gold') + '</div>' +
      btn('start', '', '🌱 เริ่มทำนา', 'green big') };
  },
  welcome: function (r) {
    var h = Math.floor(r.ms / 3600000), m = Math.floor(r.ms / 60000) % 60;
    return { title: '👋 ยินดีต้อนรับกลับ', body:
      '<p>ระหว่างที่ไม่อยู่ ' + (h ? h + ' ชม. ' : '') + m + ' นาที นาของเรายังทำงานต่อ</p>' +
      (r.barn > 0 ? '<p>🌾 เกี่ยวข้าวเข้ายุ้ง +' + fmt(r.barn) + ' กก.</p>' : '') +
      (r.money > 0 ? '<p>💰 ได้เงิน +' + baht(r.money) + '</p>' : '') +
      (r.dung > 0 ? '<p>🟤 เจ้าทุยทำปุ๋ยคอกได้ +' + r.dung + ' กระสอบ</p>' : '<p class="note">เจ้าทุยทำปุ๋ยคอกให้ทุก 15 นาที</p>') +
      '<div class="row">' + btn('close', '', 'รับ', '') + btn('adWelcome', '', '▶️ ดูวิดีโอ รับปุ๋ยคอก +2', 'gold') + '</div>' };
  },
  phases: function () {
    var current = phaseAt(D.lvl);
    var body = '<p>เลเวล ' + D.lvl + ' · ประสบการณ์ ' + fmt(D.xp) + ' / ' + fmt(xpNeed(D.lvl)) + '</p>';
    FARM_PHASES.forEach(function (phase, i) {
      var status = !phase.live ? 'อยู่ในแผน' : phase === current ? 'กำลังเล่น' : D.lvl < phase.lvl ? 'ยังไม่ถึงเลเวล' : 'ผ่านแล้ว';
      body += '<div class="box"><b>เฟส ' + (i + 1) + ' · ' + phase.name + '</b> <span class="tag' + (phase === current ? ' green' : '') + '">' + status + '</span><p>Lv' + phase.lvl + ' · ' + phase.detail + '</p></div>';
    });
    body += btn('lessons', '', '📺 วิดีโอสอน', 'gold');
    return { title: 'แผนพัฒนาฟาร์ม', body: body };
  },
  level: function () {
    var n = D.levelNotice;
    if (!n) return null;
    var catalog = unlocksFor(n.from, n.lvl, n.gift);
    var body = catalog.un.length ? '<p>ปลดล็อกแล้ว</p><ul>' + catalog.un.map(function (u) { return '<li>' + u + '</li>'; }).join('') + '</ul>' : '<p>เก่งมาก! เก็บประสบการณ์จากการทำนาต่อได้เลย</p>';
    var phase = phaseAt(n.lvl);
    if (phase.lvl >= n.from && phase.lvl > 1) body = '<div class="box"><b>เข้าสู่เฟส ' + (FARM_PHASES.indexOf(phase) + 1) + ' · ' + phase.name + '</b><p>' + phase.detail + '</p></div>' + body;
    body += '<div class="row">' + catalog.links.map(function (l, i) { return btn('visitUnlock', i, l.title, 'gold'); }).join('') + '</div>';
    return { title: '⭐ เลเวล ' + n.lvl + '!', body: body + btn('close', '', 'เยี่ยม!', 'green big') };
  },
  plot: function (i, t) {
    var p = D.plots[i];
    if (!p.owned) {
      var b = PLOT_BUY[i];
      return { title: '🪧 ที่นา 1 ไร่', body: '<p>ขยายนาเพิ่ม ได้ผลผลิตมากขึ้นต่อรอบ</p>' +
        (D.lvl < b.lvl ? '<p class="note">ต้องเลเวล ' + b.lvl + '</p>' : '') + btn('buyPlot', i, 'ซื้อ ' + baht(b.cost), 'gold', D.lvl < b.lvl || D.money < b.cost) };
    }
    var body = '<p>สถานะ: <b>' + STATE_NAME[p.st] + '</b></p>';
    if (p.st === 'grow') {
      body += '<div class="kv">โต ' + Math.floor(p.p * 100) + '%' + bar(p.p * 100) + '</div>';
      body += '<div class="kv">น้ำ ' + Math.round(p.water) + '%' + bar(p.water, p.water > 25 ? '#4aa8f0' : '#e2453a') + '</div>';
      body += '<p class="note">คาดว่าได้ ~' + fmt(plotYield(p, t)) + ' กก.' + (p.fert ? ' · ใส่ปุ๋ยแล้ว' : '') + (p.weeds ? ' · วัชพืชกินผลผลิต ' + p.weeds * 8 + '%' : '') + '</p>';
    }
    if (p.st === 'ripe') body += '<p class="note">ได้ประมาณ ' + fmt(plotYield(p, t)) + ' กก.' + (!D.up.scare ? ' · นกกำลังกินข้าว! (หุ่นไล่กาช่วยได้)' : '') + ' · ทิ้งไว้นานเกิน 1 วันเมล็ดจะร่วง</p>';
    var acts = ['plow', 'plant', 'water', 'weed', 'fert', 'harvest'].filter(function (k) {
      if (k === 'plow') return p.st === 'dry' || p.st === 'stubble';
      if (k === 'plant') return p.st === 'plowed';
      if (k === 'harvest') return p.st === 'ripe';
      return p.st === 'grow';
    });
    if (acts[0] !== 'plow' && robotReady()) {
      body += '<h4>เลือกผู้ช่วยลงแปลง</h4><div class="row">' +
        ['farmer', 'robot', 'robot2'].filter(function (who) { return !isRobot(who) || robotReady(who); }).map(function (who) {
          var chosen = D.fieldHand === who;
          return btn('fieldHand', who, (chosen ? '✓ ' : '') + WORKER_NAME[who], chosen ? 'green' : '');
        }).join('') + '</div>';
    }
    body += '<div class="row">' + acts.map(function (k) {
      var why = canDo(k, p), j = JOB[k], extra = k === 'plant' ? ' <small>ใช้กล้า ' + plotRai(p) + ' ชุด · มี ' + D.inv.seed + '</small>' : k === 'fert' ? ' <small>' + (D.inv.fert ? '🧪' + D.inv.fert : '🟤' + D.inv.dung) + '</small>' : '';
      return btn('job', k + ':' + i, (k === 'plow' && activeMachine() ? '🚜' : j.icon) + ' ' + j.name + extra + '<small>' + workerName(j.who === 'farmer' ? D.fieldHand : j.who) + '</small>', why ? '' : 'green', !!why);
    }).join('') + '</div>';
    var machineActions = '';
    FIELD_MACHINES.forEach(function (key) {
      if (!D.up[key]) return;
      MACHINES[key].jobs.forEach(function (kind) {
        if (acts.indexOf(kind) >= 0) machineActions += machineOrderButton(key, kind, p, MACHINES[key].name + ' · ' + JOB[kind].name);
      });
    });
    if (machineActions) body += '<h4>สั่งเครื่องจักรลงแปลง</h4><div class="row">' + machineActions + '</div>';
    var reasons = acts.map(function (k) { return canDo(k, p); }).filter(function (x) { return x && x !== 'สั่งงานนี้ไว้แล้ว' && x !== 'น้ำเต็มแล้ว' && x !== 'ใส่ปุ๋ยรอบนี้แล้ว'; });
    if (reasons.length) body += '<p class="note warn">' + reasons[0] + '</p>';
    body = waitsAt(t, 'plot', i) + body;
    body += queueHtml(t) + expansionCard(p) + facilityCard('field', i);
    return { title: '🌾 แปลงนาที่ ' + (i + 1) + ' · ' + plotRai(p) + ' ไร่', body: body };
  },
  barn: function (a, t) {
    var b = D.barn, y = D.yard;
    var body = '<div class="cols"><div class="box"><b>🏚️ ยุ้งฉาง</b><p class="big">' + fmt(b.kg) + ' กก.</p><p class="note">ความชื้น ' + (b.kg ? Math.round(b.moist) + '%' : '-') + '</p>' +
      btn('toYard', '', '☀️ ย้ายไปตาก', '', b.kg < 1 || y.kg >= yardCapacity()) + '</div>' +
      '<div class="box"><b>☀️ ลานตาก</b><p class="big">' + fmt(y.kg) + ' กก.</p><p class="note">ความชื้น ' + (y.kg ? Math.round(y.moist) + '%' : '-') + ' · จุได้ ' + fmt(yardCapacity()) + '</p>' +
      btn('toBarn', '', '🏚️ เก็บเข้ายุ้ง', D.rainWarn ? 'gold' : '', y.kg < 1) + '</div></div>';
    body = waitsAt(t, 'barn') + body;
    body += '<p class="note">ข้าวที่ความชื้นเกิน 15% โดนหักราคา 2% ต่อ 1% · ฝนตกใส่ลานตากความชื้นเพิ่ม · หนูและมอดกินข้าวในยุ้งวันละ ' + (barnLossRate() * 100) + '%</p>';
    return { title: '🌾 ยุ้งฉาง & ลานตาก', body: body + stationCards(t) + facilityCard('barn') + facilityCard('yard') };
  },
  mill: function (a, t) {
    var q = D.mill.queue, kg = D.barn.kg;
    var body = '<p>ราคาวันนี้ <b class="big">฿' + millPrice().toFixed(2) + '</b> /กก. ' + (D.mill.promo > 0 ? '<span class="tag gold">โปร +12%</span>' : D.mill.promo < 0 ? '<span class="tag red">กดราคา -10%</span>' : '') + '</p>';
    body += '<p class="note">พรุ่งนี้: ' + (D.market.peek ? '<b>฿' + D.market.tomorrow.toFixed(2) + '</b>' : '??? ') + ' · ความสัมพันธ์เถ้าแก่ +' + Math.min(5, D.mill.rel * 0.05).toFixed(1) + '% · ' + (harvestSeason() ? 'หน้าเกี่ยว คิวยาว!' : 'คิวปกติ') + '</p>';
    if (!D.market.peek) body += '<div class="row">' + btn('adPeek', '', '▶️ ดูวิดีโอ แอบดูราคาพรุ่งนี้', 'gold') + '</div>';
    if (q) {
      body += '<div class="box"><b>🛒 เกวียนรอคิวหน้าโรงสี</b><p>' + fmt(q.kg) + ' กก. → ' + baht(q.value) + (q.video ? ' (รวมโบนัส ×' + SALE_VIDEO.multiplier + ')' : '') + '</p>' + bar((1 - (q.at - t) / (q.at - q.from)) * 100, '#ffb428') + '</div>' + waitsAt(t, 'mill');
    } else if (kg >= 1) {
      body += '<p>ข้าวในยุ้ง ' + fmt(kg) + ' กก. ความชื้น ' + Math.round(D.barn.moist) + '% ' + (D.barn.moist > 15 ? '<span class="tag red">หัก ' + Math.round((1 - moistFactor(D.barn.moist)) * 100) + '%</span>' : '<span class="tag green">ไม่โดนหัก</span>') + '</p>';
      body += '<div class="row">' + [0.25, 0.5, 1].map(function (f) { var k = Math.floor(kg * f); return btn('sellMill', f, 'ขาย ' + (f === 1 ? 'ทั้งหมด' : f * 100 + '%') + '<small>' + fmt(k) + ' กก. ≈ ' + baht(millQuote(k)) + '</small>', 'green', k < 1); }).join('') + '</div>';
      body += videoSaleButton('mill');
      body += '<p class="note">รอคิว ~' + secs(millQueueMs()) + ' แล้วรับเงินสดทันที</p>';
    } else body += '<p class="note">ยังไม่มีข้าวในยุ้ง เกี่ยวข้าวก่อนนะ</p>';
    if (D.coop.loan && D.day > D.coop.loan.dueDay) body += '<p class="note warn">⚠️ หนี้สหกรณ์เลยกำหนด เงินขายข้าวจะถูกหัก 50%</p>';
    return { title: '🏭 โรงสีเถ้าแก่', body: body };
  },
  coop: function (a, t) {
    if (D.lvl < 2) return { title: '🤝 สหกรณ์การเกษตร', body: '<p>🔒 เปิดเมื่อถึงเลเวล 2</p><p class="note">ขายข้าวราคาประกัน ไม่ผันผวน · กู้เงินซื้อเครื่องมือ · ซื้อกล้าและปุ๋ยถูกกว่า 20% · ปันผลปลายปี</p>' };
    var kg = D.barn.kg, L2 = D.coop.loan;
    var body = '<p>ราคาประกัน <b class="big">฿' + COOP_PRICE.toFixed(2) + '</b> /กก. <span class="note">(ได้เงินพรุ่งนี้)</span></p>';
    if (kg >= 1) body += '<div class="row">' + [0.5, 1].map(function (f) { var k = Math.floor(kg * f); return btn('sellCoop', f, 'ขาย ' + (f === 1 ? 'ทั้งหมด' : '50%') + '<small>' + fmt(k) + ' กก. ≈ ' + baht(coopQuote(k)) + '</small>', 'green', k < 1); }).join('') + '</div>';
    body += videoSaleButton('coop');
    body += waitsAt(t, 'coop');
    body += '<div class="box"><b>💳 เงินกู้สหกรณ์</b>';
    if (L2) {
      var late = D.day > L2.dueDay;
      body += '<p>ค้างชำระ <b>' + baht(L2.owed) + '</b> · ' + (late ? '<span class="tag red">เลยกำหนด! หัก 50% จากการขายข้าว</span>' : 'ครบกำหนดอีก ' + (L2.dueDay - D.day + 1) + ' วัน') + '</p><div class="row">' +
        btn('repay', 'all', 'จ่ายหนี้ ' + baht(Math.min(L2.owed, D.money)), 'green', D.money < 1) + btn('adExtend', '', '▶️ ดูวิดีโอ ขอผ่อนผัน +1 วัน', 'gold') + '</div>';
    } else body += '<p>กู้ได้สูงสุด <b>' + baht(loanLimit()) + '</b> · ดอกเบี้ย 10% · คืนใน 3 วัน</p><p class="note">ต้องดูวิดีโอเพื่อยื่นกู้ · เลยกำหนดโดนดอกเพิ่มวันละ 5% และหักเงินขายข้าว 50%</p>' + btn('adLoan', '', '▶️ ดูวิดีโอ ยื่นกู้ ' + baht(loanLimit()), 'gold');
    body += '</div><div class="box"><b>🛍️ ร้านสหกรณ์ (ราคาสมาชิก -20%)</b><div class="row">' +
      ['seed', 'fert'].map(function (k) { return btn('buyCoop', k, ITEMS[k].icon + ' ' + ITEMS[k].name + '<small>' + baht(itemPrice(k, true)) + '</small>', '', D.money < itemPrice(k, true)); }).join('') + '</div></div>';
    body += '<p class="note">ยอดขายผ่านสหกรณ์ปีนี้ ' + baht(D.coop.yearSales) + ' → ปันผลปลายปี 3%</p>';
    return { title: '🤝 สหกรณ์การเกษตร', body: body };
  },
  clock: function (arg, t) {
    var left = Math.max(0, D.clockUntil - t);
    var body = '<p><b>' + (left ? 'เหลือเวลา ' + secs(left) : 'พร้อมเริ่มงาน') + '</b></p>' +
      '<p>' + workerName('buffalo') + 'ไถนา เครื่องที่ซื้อไว้จะรับงานเฉพาะทางก่อน ลุงมีและหุ่นช่วยงานแปลงอื่น ใช้กล้าและปุ๋ยจากคลัง การอบข้าวที่มีค่าใช้จ่ายต้องสั่งเอง</p>' +
      '<p class="note">ซื้อของและขายข้าวเองได้ตามเดิม เพิ่มเวลาได้ระหว่างใช้งาน เมื่อหมดเวลา คนงานจะทำงานที่รับไว้ให้เสร็จ</p>' +
      '<p>💎 เพชรของคุณ ' + fmt(D.gems) + '</p>' +
      '<div class="row">' + btn('clockAd', '', '▶ ดูวิดีโอ +' + WORK_CLOCK.videoMinutes + ' นาที', 'green') +
      btn('clockOffer', '', '💎 ' + WORK_CLOCK.gemPrice + ' เพชร · +' + WORK_CLOCK.gemMinutes + ' นาที', 'gold', D.gems < WORK_CLOCK.gemPrice) + '</div>';
    return { title: '⏱ นาฬิกาทำงาน', body: body };
  },
  clockConfirm: function () {
    return { title: 'เพิ่มเวลาทำงาน', body: '<p>ใช้ ' + WORK_CLOCK.gemPrice + ' เพชร เพิ่มเวลา ' + WORK_CLOCK.gemMinutes + ' นาที</p><div class="row">' +
      btn('clockBuy', '', 'ยืนยันใช้เพชร', 'gold', D.gems < WORK_CLOCK.gemPrice) + btn('openClock', '', 'กลับ') + '</div>' };
  },
  shop: function (a, t) {
    var body = '<div class="row">' + ['seed', 'fert'].map(function (k) { return btn('buy', k, ITEMS[k].icon + ' ' + ITEMS[k].name + '<small>' + baht(itemPrice(k)) + ' · มี ' + D.inv[k] + '</small>', '', D.money < itemPrice(k)); }).join('') + '</div>';
    if (D.fertCost > 1) body += '<p class="note warn">ปุ๋ยแพงช่วงนี้ — ใช้ปุ๋ยคอกจากเจ้าทุยแทนได้ (มี ' + D.inv.dung + ')</p>';
    body += '<div class="row">' + btn('openExchange', '', 'แลกเพชรเป็นเงินฟาร์ม', 'gold') + btn('openGemPacks', '', '💎 แพ็กเพชร', '') +
      btn('openClock', '', '⏱ นาฬิกาทำงาน · ทำนาอัตโนมัติ') + '</div>';
    body += machineShelf() + facilityCard('house');
    var available = Object.keys(UPGRADES);
    if (available.length) body += '<h4>เครื่องมือ</h4><div class="cards">' + available.map(function (k) {
      var u = UPGRADES[k], have = D.up[k], lock = D.lvl < u.lvl;
      if (k === 'robot' && have) {
        var action = '<span class="tag">ต่อเติมบ้านเพื่อเพิ่มที่พัก</span>';
        if (have >= 2) action = '<span class="tag green">ครบ 2 ตัวแล้ว</span>';
        else if (robotSlots() > 1) action = btn('upg', k, 'ซื้อตัวที่ 2 · ' + baht(u.price), 'gold', lock || D.money < u.price);
        return '<div class="card"><div class="ci">' + u.icon + '</div><b>' + u.name + '</b><small>มี ' + have + '/' + robotSlots() + ' ตัว · แยกกันทำงานคนละแปลงได้</small>' + action + '</div>';
      }
      var offer = k === 'robot' && !have ? (ROBOT_LAUNCH_PROMO ? ' · ของขวัญผู้เล่นใหม่ รับฟรีเมื่อถึงเลเวล ' + u.lvl : ' · ราคา ' + baht(u.price)) : '';
      return '<div class="card' + (have ? ' have' : lock ? ' off' : '') + '"><div class="ci">' + u.icon + '</div><b>' + u.name + '</b><small>' + u.desc + offer + '</small>' +
        (have ? '<span class="tag green">มีแล้ว</span>' : lock ? '<span class="tag">🔒 Lv' + u.lvl + (k === 'robot' && ROBOT_LAUNCH_PROMO ? ' · ฟรี' : ' · ' + baht(u.price)) + '</span>' : btn('upg', k, baht(u.price), 'gold', D.money < u.price)) + '</div>';
    }).join('') + '</div>';
    body += '<div class="row">' + btn('phases', '', 'ดูแผนพัฒนาฟาร์ม') + btn('lessons', '', '📺 วิดีโอสอน', 'gold') + '</div>';
    var help = t < D.help.ready ? 'ลงแขกได้อีกใน ' + secs(D.help.ready - t) : '';
    body += '<div class="box"><b>🤝 ลงแขก</b><p class="note">ชวนเพื่อนบ้านมาช่วย งานเร็ว x3 นาน 90 วิ · ฟรีวันละครั้ง แต่ต้องไปช่วยเขาคืนทีหลัง</p>' + btn('help', '', help || 'ชวนเพื่อนบ้าน', 'green', !!help) + '</div>';
    return { title: '🏠 บ้านลุงมี · ร้านค้า', body: body };
  },
  news: function () {
    D.seen.news = D.news.length ? D.news[0].text : '';
    return { title: '📰 ข่าวหมู่บ้าน', body: D.news.length ? D.news.map(function (n) { return '<p class="news">' + n.icon + ' <small>วันที่ ' + (n.day + 1) + '</small> ' + n.text + '</p>'; }).join('') : '<p class="note">ยังไม่มีข่าว ข่าวใหม่มาทุกเช้า (ทุก 5 นาที)</p>' };
  },
  robot: function (who) {
    who = who || 'robot';
    if (!isRobot(who) || !robotReady(who)) return null;
    return { title: '🤖 ' + WORKER_NAME[who], body: '<div class="talk"><img class="face" src="assets/robot_front.webp" alt=""><p>ผมดำนา ให้น้ำ ใส่ปุ๋ย ถอนหญ้า และเกี่ยวข้าวได้ครับ</p></div>' +
      btn('useRobot', who, 'เลือก' + WORKER_NAME[who] + ' แล้วแตะแปลงนา', 'green big') + queueHtml(now(), who) };
  },
  tui: function () {
    return { title: '🐃 เจ้าทุย', body: '<p>อารมณ์ ' + (D.tui.happy > 80 ? '😊 มีความสุขมาก' : D.tui.happy > 50 ? '🙂 ปกติ' : '😐 เหงา') + '</p>' + bar(D.tui.happy, '#ff8aa0') +
      '<p class="note">ลูบหัวบ่อย ๆ เจ้าทุยไถนาเร็วขึ้นสูงสุด 20% · ทุก 15 นาทีทำปุ๋ยคอกให้ 1 กระสอบ (เก็บได้ 6)</p>' + queueHtml(now(), 'buffalo') };
  },
};
function queueHtml(t, only) {
  var out = '';
  Object.keys(D.tasks).forEach(function (who) {
    if (only && only !== who) return;
    var q = D.tasks[who]; if (!q.length) return;
    out += '<p class="note"><b>' + workerName(who) + '</b>: ' + q.map(function (x, k) {
      var pct = Math.floor(x.done / jobTime(x.kind, x.plot, who) * 100);
      return JOB[x.kind].name + ' แปลง ' + (x.plot + 1) + (k === 0 ? ' (' + pct + '%)' : '') + ' <a data-act="cancel" data-arg="' + who + ':' + k + '">✕</a>';
    }).join(' → ') + '</p>';
  });
  if (only) out += farmWaits(t).filter(function (w) { return w.worker === only; }).map(waitCard).join('');
  if (t < D.help.awayUntil) out += '<p class="note warn">ลุงมีไปช่วยเพื่อนบ้าน กลับในอีก ' + secs(D.help.awayUntil - t) + '</p>';
  return out;
}

var ACT = {
  openGemPacks: function () { openSheet('gemPacks'); },
  openExchange: function () { openSheet('exchange'); },
  editExchange: function () { if (sheetView === 'exchangeConfirm') openSheet('exchange', sheetArg); },
  exchangeOffer: function () {
    if (sheetView !== 'exchange') return;
    var gems = enteredGems();
    if (exchangeCredit(gems)) openSheet('exchangeConfirm', gems);
  },
  exchangeApply: function () {
    if (sheetView !== 'exchangeConfirm') return;
    var gems = sheetArg;
    if (exchangeGems(gems)) {
      save();
      toast('แลก ' + fmt(gems) + ' เพชร ได้ ' + fmt(gems * FARM_MONEY_PER_GEM) + ' เงินฟาร์ม', 'gold');
    }
    openSheet('exchange');
  },
  rushGems: function (id) {
    var w = currentWait(id);
    if (w && D.gems >= w.cost) gemQuote = { id: id, cost: w.cost };
  },
  rushCancel: function () { gemQuote = null; },
  rushConfirm: function (id) {
    var w = currentWait(id), quote = gemQuote;
    gemQuote = null;
    if (!w || !quote || quote.id !== id) return;
    var cost = Math.min(w.cost, quote.cost);
    if (D.gems < cost) return;
    D.gems -= cost;
    w.finish(); save(); hud(now());
    toast(w.title + ' เสร็จแล้ว · ใช้ ' + cost + ' เพชร', 'green');
  },
  rushVideo: function (id) {
    if (!currentWait(id)) return;
    gemQuote = null;
    watchAd(function () {
      var w = currentWait(id);
      if (!w) { toast('งานเดิมจบหรือเปลี่ยนไปแล้ว', 'green'); return; }
      w.finish(); hud(now()); toast(w.title + ' เสร็จแล้ว', 'green');
    });
  },
  expand: function (arg) {
    var parts = arg.split(':');
    if (expandPlot(+parts[0], +parts[1])) { save(); toast('ขยายแปลงเป็น ' + parts[1] + ' ไร่แล้ว', 'green'); }
  },
  machine: function (key) {
    if (!buyMachine(key)) return;
    save();
    var m = MACHINES[key];
    var where = m.plow ? (D.plower === key ? ' พร้อมไถแล้ว' : ' เลือกใช้ได้เมื่อคิวไถว่าง') :
      m.jobs ? ' สั่งงานที่แปลงนาได้แล้ว' : ' พร้อมใช้งานที่ยุ้ง';
    toast('ได้' + m.name + where, 'gold');
  },
  equipment: function (key) {
    if (D.up[key] && MACHINES[key]) openSheet(MACHINES[key].jobs ? 'equipment' : 'barn', key);
  },
  machineJob: function (arg) {
    var parts = arg.split(':'), key = parts[0];
    if (FIELD_MACHINES.indexOf(key) < 0 || !D.plots[+parts[2]]) return;
    var why = order(parts[1], +parts[2], key);
    if (why) toast(why, 'red');
    else { save(); toast(MACHINES[key].name + ' รับงานแปลง ' + (+parts[2] + 1) + ' แล้ว', 'green'); }
  },
  startDryer: function () { if (startDryer(now())) { save(); toast('เริ่มอบข้าวแล้ว', 'gold'); } },
  plower: function (key) {
    if (choosePlower(key)) { save(); toast('เลือก' + workerName('buffalo') + 'ไถนาแล้ว', 'green'); }
  },
  phases: function () { openSheet('phases'); },
  facility: function (arg) {
    var parts = arg.split(':');
    if (upgradeFacility(parts[0], Number(parts[1]))) toast(FACILITIES[parts[0]].name + ' สำเร็จ', 'green');
  },
  openClock: function () { openSheet('clock'); },
  clockAd: function () {
    watchAd(function () { extendWorkClock(WORK_CLOCK.videoMinutes, now()); toast('เพิ่มเวลาทำงาน ' + WORK_CLOCK.videoMinutes + ' นาที', 'green'); });
  },
  clockOffer: function () { if (D.gems >= WORK_CLOCK.gemPrice) openSheet('clockConfirm'); },
  clockBuy: function () {
    if (sheetView !== 'clockConfirm') return;
    if (buyClockTime(now())) { save(); toast('เพิ่มเวลาทำงาน ' + WORK_CLOCK.gemMinutes + ' นาที', 'green'); }
    openSheet('clock');
  },
  fieldHand: function (who) { if (who === 'farmer' || (isRobot(who) && robotReady(who))) D.fieldHand = who; },
  useRobot: function (who) { who = who || 'robot'; if (!isRobot(who) || !robotReady(who)) return; D.fieldHand = who; closeSheet(); toast('แตะแปลงนาเพื่อสั่งงานเจ้าหัวมัน', 'green'); },
  close: function () { if (sheetView === 'intro') D.intro = true; acknowledgeLevel(); closeSheet(); openLevelNotice(); },
  visitUnlock: function (index) {
    var n = D.levelNotice;
    if (!n) return;
    var l = unlocksFor(n.from, n.lvl, n.gift).links[Number(index)];
    if (l) { acknowledgeLevel(); openSheet(l.view, l.arg); }
  },
  start: function () { D.intro = true; save(); closeSheet(); },
  job: function (a) { var s = a.split(':'), why = order(s[0], +s[1], D.fieldHand); if (why) toast(why, 'red'); else { toast('สั่งงาน: ' + JOB[s[0]].name, 'green'); save(); } },
  cancel: function (a) { var s = a.split(':'); cancelTask(s[0], +s[1]); },
  buyPlot: function (i) { if (buyPlot(+i)) { toast('ได้ที่นาเพิ่ม 1 ไร่!', 'gold'); closeSheet(); } },
  buy: function (k) { if (buyItem(k, false)) toast('ซื้อ ' + ITEMS[k].name, 'green'); },
  buyCoop: function (k) { if (buyItem(k, true)) toast('ซื้อ ' + ITEMS[k].name + ' ราคาสมาชิก', 'green'); },
  upg: function (k) { if (buyUpgrade(k)) toast('ได้ ' + UPGRADES[k].name + '!', 'gold'); },
  help: function () { if (callNeighbours(now())) toast('เพื่อนบ้านมาลงแขก งานเร็ว x3!', 'green'); },
  toYard: function () { var k = toYard(); if (k) toast('ย้ายข้าว ' + fmt(k) + ' กก. ไปตาก', 'green'); },
  toBarn: function () { var k = toBarn(); if (k) { D.seen.lessonDried = true; toast('เก็บข้าว ' + fmt(k) + ' กก. เข้ายุ้ง', 'green'); } },
  videoSale: function (market) {
    if (!hasSaleVideo()) return;
    var offer = videoSaleOffer(market);
    if (!offer) return;
    watchAd(function () {
      var sold = market === 'mill' ? sellMill(offer.kg, now(), offer) : sellCoop(offer.kg, now(), offer);
      if (sold) toast('ขายข้าวพร้อมโบนัส ×' + SALE_VIDEO.multiplier + (market === 'mill' ? ' รับเงินเมื่อถึงคิวโรงสี' : ' รับเงินวันถัดไป'), 'gold');
      else toast('ส่งข้าวล็อตนี้ไม่ได้ ตรวจข้าวในยุ้งและคิวขายอีกครั้ง', 'red');
    });
  },
  sellMill: function (f) { if (sellMill(Math.floor(D.barn.kg * +f), now())) toast('เกวียนออกไปต่อคิวโรงสีแล้ว', 'green'); else toast('มีเกวียนรอคิวอยู่แล้ว', 'red'); },
  sellCoop: function (f) { if (sellCoop(Math.floor(D.barn.kg * +f), now())) toast('ขายสหกรณ์แล้ว ได้เงินพรุ่งนี้', 'green'); },
  repay: function () { var p = repayLoan(D.money); if (p) toast('จ่ายหนี้ ' + baht(p), 'green'); },
  adPeek: function () { watchAd(function () { D.market.peek = true; }); },
  adLoan: function () { watchAd(function () { if (takeLoan(loanLimit())) toast('สหกรณ์อนุมัติเงินกู้ ' + baht(D.coop.loan.amt), 'gold'); }); },
  adExtend: function () { watchAd(function () { if (extendLoan()) toast('ผ่อนผันหนี้ +1 วัน', 'gold'); }); },
  adWelcome: function () { watchAd(function () { D.inv.dung += 2; toast('ได้ปุ๋ยคอก +2', 'gold'); closeSheet(); }); },
};
function onSheetClick(e) {
  var el = e.target.closest('[data-act]'); if (!el || el.disabled) return;
  var f = ACT[el.getAttribute('data-act')]; if (!f) return;
  f(el.getAttribute('data-arg'));
  save(); refreshSheet(true); hud(now());
}

// ---- src/065-tutor.js ----
// Teaching, in three parts:
//  1. Coach marks: on the first harvest round Lung Mi points at exactly what to tap (spotlight, hand, speech).
//  2. Unlock showcase: every level-up presents each new tool on a turning stage with a short demo clip.
//  3. Lesson videos: the same demo clips, replayable any time from Lung Mi's house.
// The "videos" are live scenes drawn with the game's own art, so they cost no download.

// ---------- demo clips ----------
var DEMO_LOOP = 4600;
function demoImg(name) {
  if (IMG[name]) return IMG[name];
  if (typeof Image !== 'function') return null;
  demoImg.wait = demoImg.wait || {};
  if (!demoImg.wait[name]) { var im = new Image(); im.onload = function () { IMG[name] = im; }; im.src = 'assets/' + name + '.webp'; demoImg.wait[name] = im; }
  return null;
}
// Draw one cell of a 12-frame motion atlas with feet at (x, y).
function demoPose(c, atlas, row, phase, x, y, size, face) {
  var img = demoImg(atlas);
  if (!img) return false;
  var cell = img.naturalWidth / 12, frame = Math.floor(((phase % 1) + 1) % 1 * 12);
  c.save(); c.translate(x, y); c.scale(face || 1, 1);
  c.drawImage(img, frame * cell, row * cell, cell, cell, -size / 2, -size * .91, size, size);
  c.restore(); return true;
}
function demoSprite(c, name, x, y, h, face) {
  var img = demoImg(name); if (!img) return false;
  var w = h * img.naturalWidth / img.naturalHeight;
  c.save(); c.translate(x, y); c.scale(face || 1, 1); c.drawImage(img, -w / 2, -h, w, h); c.restore(); return true;
}
function demoTile(c, name, x, y, w, h, fallback) {
  var img = demoImg(name);
  if (img) c.drawImage(img, x, y, w, h); else { c.fillStyle = fallback || '#a7835a'; c.fillRect(x, y, w, h); }
}
// Rows of rice hills from the shared rice atlas (4 variants x 4 growth stages).
function demoRice(c, x0, y0, w, h, stage, fromX, toX, t) {
  var img = demoImg('rice_clumps'); if (!img) return;
  for (var row = 0; row < 3; row++) for (var col = 0; col < 11; col++) {
    var x = x0 + 12 + col * (w - 24) / 10 + (row % 2) * 5, y = y0 + 26 + row * (h - 30) / 3;
    if (x < fromX || x > toX) continue;
    var n = row * 7 + col * 3, ht = [22, 32, 38, 40][stage];
    c.save(); c.translate(x, y); c.transform(1, 0, Math.sin(t / 700 + col * .6) * .06, 1, 0, 0);
    c.drawImage(img, n % 4 * 128, stage * 144, 128, 144, -ht * .5, -ht * .95, ht, ht);
    c.restore();
  }
}
function demoDots(c, list, color) { list.forEach(function (d) { c.fillStyle = color; c.beginPath(); c.ellipse(d[0], d[1], d[2] || 2, d[3] || 1.6, 0, 0, 7); c.fill(); }); }
function demoText(c, text, x, y, size, color) {
  c.font = '900 ' + size + 'px "Kanit","Noto Sans Thai",sans-serif'; c.textAlign = 'center';
  c.lineWidth = size / 4; c.strokeStyle = 'rgba(40,30,10,.55)'; c.strokeText(text, x, y);
  c.fillStyle = color; c.fillText(text, x, y);
}

// Each clip: before → worker sweeps across → after; the last 18% of the loop holds the result.
var DEMOS = {
  plow:      { before: 'field_dry', after: 'field_plowed', actor: { atlas: 'tui_motion', row: 3, size: 74 }, dirt: true },
  tiller:    { before: 'field_stubble', after: 'field_plowed', actor: { sprite: 'tiller', h: 34, tui: true }, dirt: true },
  tractor:   { before: 'field_stubble', after: 'field_plowed', actor: { sprite: 'tractor', h: 58 }, dirt: true },
  plant:     { before: 'field_plowed', after: 'rice_ground', rice: 0, actor: { atlas: 'farmer_motion', row: 3, size: 76 } },
  robot:     { before: 'field_plowed', after: 'rice_ground', rice: 0, actor: { atlas: 'robot_motion', row: 3, size: 74 } },
  planter:   { before: 'field_plowed', after: 'rice_ground', rice: 0, actor: { sprite: 'planter', h: 46 } },
  harvest:   { before: 'rice_ground', beforeRice: 3, after: 'field_stubble', actor: { atlas: 'farmer_motion', row: 7, size: 76 }, grain: true },
  harvester: { before: 'rice_ground', beforeRice: 3, after: 'field_stubble', actor: { sprite: 'harvester', h: 48 }, grain: true },
  water: { draw: function (c, t, p, W, H) {
    demoTile(c, 'rice_ground', 10, 40, W - 20, H - 46); demoRice(c, 10, 40, W - 20, H - 46, 1, 0, W, t);
    c.fillStyle = 'rgba(90,170,220,' + (.08 + Math.min(1, p / .7) * .3) + ')'; c.fillRect(10, 40, W - 20, H - 46);
    demoPose(c, 'farmer_motion', 4, t / 1650, 70, H - 22, 76, 1);
    for (var i = 0; i < 6; i++) { var u = (t / 500 + i / 6) % 1; demoDots(c, [[84 + u * 12, H - 52 + u * u * 26, 1.3, 2.2]], '#9cdbd6'); }
    var level = Math.round(20 + Math.min(1, p / .7) * 75);
    demoText(c, '💧 น้ำ ' + level + '%', W - 70, 30, 16, level > 25 ? '#bff0ff' : '#ffb0a0');
  } },
  dry: { draw: function (c, t, p, W, H) {
    demoBackdrop(c, W, H);
    demoSprite(c, 'yard_rice', W / 2, H - 8, H - 34);
    var k = Math.min(1, p / .75), m = Math.round(26 - k * 11);
    c.save(); c.translate(42, 34); c.rotate(t / 2000);
    for (var i = 0; i < 8; i++) { c.rotate(Math.PI / 4); c.fillStyle = '#ffd23a'; c.fillRect(13, -2, 8, 4); }
    c.beginPath(); c.arc(0, 0, 11, 0, 7); c.fill(); c.restore();
    demoText(c, 'ความชื้น ' + m + '%' + (m <= 15 ? ' ✔' : ''), W - 86, 30, 16, m <= 15 ? '#c8ff9a' : '#fff');
  } },
  sell: { draw: function (c, t, p, W, H) {
    demoBackdrop(c, W, H);
    c.fillStyle = '#e0c48c'; c.fillRect(0, H - 40, W, 22);
    c.font = '54px sans-serif'; c.textAlign = 'center'; c.fillText('🏭', W - 56, H - 30);
    var k = Math.min(1, p / .55), x = 30 + k * (W - 150);
    c.font = '34px sans-serif'; c.fillText('🛒', x, H - 22);
    if (p > .55) {
      var q = (p - .55) / .45;
      for (var j = 0; j < 9; j++) {
        var a = j / 9 * Math.PI * 2, r = q * 46;
        c.fillStyle = '#ffd23a'; c.strokeStyle = '#c98a12'; c.lineWidth = 1.5;
        c.beginPath(); c.ellipse(W - 56 + Math.cos(a) * r, H - 70 + Math.sin(a) * r * .6 - q * 20, 6 * Math.abs(Math.cos(t / 90 + j)) + 1, 6, 0, 0, 7); c.fill(); c.stroke();
      }
      demoText(c, '+฿4,450', W - 60, 28, 18, '#ffe27a');
    }
  } },
  drone: { draw: function (c, t, p, W, H) {
    demoTile(c, 'rice_ground', 10, 40, W - 20, H - 46); demoRice(c, 10, 40, W - 20, H - 46, 2, 0, W, t);
    var x = 30 + Math.min(1, p / .82) * (W - 60), y = 44 + Math.sin(t / 300) * 3;
    c.fillStyle = 'rgba(40,60,20,.25)'; c.beginPath(); c.ellipse(x, H - 18, 22, 5, 0, 0, 7); c.fill();
    demoSprite(c, 'drone', x, y, 34, 1);
    for (var i = 0; i < 8; i++) { var u = (t / 420 + i / 8) % 1; demoDots(c, [[x + (i - 3.5) * 3 * (1 + u), y + u * 40, 1.1, 1.6]], '#d4aa54'); }
  } },
  thresher: { draw: function (c, t, p, W, H) {
    demoBackdrop(c, W, H);
    var shake = Math.sin(t / 45) * 1.2;
    demoSprite(c, 'thresher', W / 2 + shake, H - 12, 86, 1);
    for (var i = 0; i < 10; i++) { var u = (t / 600 + i / 10) % 1; demoDots(c, [[W / 2 + 40 + u * 70, H - 60 + u * u * 40, 2.6, 1.6]], '#e6a91e'); }
    for (var s = 0; s < 4; s++) { var v = (t / 900 + s / 4) % 1; c.strokeStyle = '#d9a520'; c.lineWidth = 2; c.beginPath(); c.moveTo(20 + v * 70, H - 40 - s * 6); c.lineTo(34 + v * 70, H - 52 - s * 6); c.stroke(); }
    demoText(c, 'เมล็ดเพิ่ม +10%', W / 2, 26, 16, '#ffe27a');
  } },
  dryer: { draw: function (c, t, p, W, H) {
    demoBackdrop(c, W, H);
    demoSprite(c, 'dryer', W / 2, H - 10, 100, 1);
    for (var i = 0; i < 4; i++) { var u = (t / 1400 + i / 4) % 1; c.fillStyle = 'rgba(255,255,255,' + (.6 - u * .6) + ')'; c.beginPath(); c.arc(W / 2 + 8 + Math.sin(u * 6) * 6, H - 104 - u * 40, 6 + u * 10, 0, 7); c.fill(); }
    var m = Math.round(26 - Math.min(1, p / .75) * 11);
    demoText(c, '🌧️ ฝนตกก็อบได้ · ' + m + '%', W / 2, 26, 15, '#fff');
  } },
};
// Sky, distant hills with sugar palms, and grass: the set every clip plays on.
function demoBackdrop(c, W, H) {
  var sky = c.createLinearGradient(0, 0, 0, 40);
  sky.addColorStop(0, '#9fdcff'); sky.addColorStop(1, '#e4f6ff');
  c.fillStyle = sky; c.fillRect(0, 0, W, 40);
  c.fillStyle = '#86c860'; c.beginPath(); c.moveTo(0, 34);
  for (var x = 0; x <= W; x += 20) c.lineTo(x, 26 + Math.sin(x * .05) * 4); c.lineTo(W, 40); c.lineTo(0, 40); c.fill();
  [[34, 30], [250, 28]].forEach(function (p) {
    c.fillStyle = '#7a5a3a'; c.fillRect(p[0] - 1, p[1] - 16, 2, 16);
    c.fillStyle = '#3f9a3a'; for (var i = 0; i < 6; i++) { c.save(); c.translate(p[0], p[1] - 16); c.rotate(-Math.PI / 2 + (i - 2.5) * .5); c.beginPath(); c.ellipse(6, 0, 7, 2.2, 0, 0, 7); c.fill(); c.restore(); }
  });
  c.fillStyle = '#9fd86f'; c.fillRect(0, 36, W, H - 36);
}
function drawDemo(c, kind, t, W, H) {
  var d = DEMOS[kind], p = (t % DEMO_LOOP) / DEMO_LOOP;
  c.clearRect(0, 0, W, H);
  demoBackdrop(c, W, H);
  if (!d) {                                           // tools without a scene: the icon bounces on a field
    demoTile(c, 'field_plowed', 10, 40, W - 20, H - 46);
    var icon = (UPGRADES[kind] && UPGRADES[kind].icon) || (kind === 'coop' ? '🤝' : '✨');
    c.font = (64 + Math.sin(t / 260) * 4) + 'px sans-serif'; c.textAlign = 'center';
    c.fillText(icon, W / 2, H / 2 + 28 - Math.abs(Math.sin(t / 260)) * 14);
    return;
  }
  if (d.draw) { d.draw(c, t, p, W, H); return; }
  var x0 = 10, y0 = 40, w = W - 20, h = H - 46, k = Math.min(1, p / .82), ax = x0 + k * w;
  demoTile(c, d.before, x0, y0, w, h);
  if (d.beforeRice !== undefined) demoRice(c, x0, y0, w, h, d.beforeRice, ax + 6, W, t);
  c.save(); c.beginPath(); c.rect(x0, y0, Math.max(0, ax - x0), h); c.clip();
  demoTile(c, d.after, x0, y0, w, h);
  if (d.rice !== undefined) demoRice(c, x0, y0, w, h, d.rice, 0, ax - 10, t);
  c.restore();
  if (k < 1 || p < .86) {
    var a = d.actor, y = H - 20;
    c.fillStyle = 'rgba(40,60,20,.25)'; c.beginPath(); c.ellipse(ax, y, 20, 5, 0, 0, 7); c.fill();
    if (a.atlas) {
      if (a.atlas === 'tui_motion') {               // the plough behind the buffalo
        c.strokeStyle = '#664129'; c.lineWidth = 3; c.lineCap = 'round';
        c.beginPath(); c.moveTo(ax - 22, y - 20); c.lineTo(ax - 34, y - 4); c.lineTo(ax - 42, y + 1); c.stroke();
      }
      demoPose(c, a.atlas, a.row, t / 700, ax, y, a.size, 1);
    } else {
      if (a.tui && demoImg('tui_tiller')) drawTuiAtTiller(c, ax, y, 1, t / 650, a.h / TILLER_H);
      demoSprite(c, a.sprite, ax, y + Math.sin(t / 55) * .6, a.h, 1);
    }
    if (d.dirt) for (var i = 0; i < 4; i++) { var u = (t / 380 + i / 4) % 1; demoDots(c, [[ax - 40 - u * 14, y - Math.sin(u * Math.PI) * 8, 2.4 - u, 1.6]], '#7a5a38'); }
    if (d.grain) for (var j = 0; j < 6; j++) { var v = (t / 500 + j / 6) % 1; demoDots(c, [[ax + 6 - v * 30, y - 34 + v * v * 30 - Math.sin(v * 3) * 10, 2.4, 1.4]], '#e6a91e'); }
  } else demoText(c, '✔ เสร็จแล้ว!', W / 2, 30, 20, '#fff');
}

// Players' lessons, in farm order.
var LESSONS = [
  { demo: 'plow', title: 'ไถนา', say: 'แตะแปลงนา แล้วสั่งเจ้าทุยไถดินให้ร่วนก่อนลงกล้า' },
  { demo: 'plant', title: 'ดำนา', say: 'ซื้อกล้าที่บ้านลุงมี แล้วให้ลุงมีดำนาทีละแถว ไร่ละ 1 ชุด' },
  { demo: 'water', title: 'ดูแลน้ำ', say: 'น้ำต้องเกิน 25% ข้าวถึงจะโตเร็ว ถอนหญ้าและใส่ปุ๋ยได้ผลผลิตเพิ่ม' },
  { demo: 'harvest', title: 'เกี่ยวข้าว', say: 'รวงเป็นสีทองแล้วรีบเกี่ยว ทิ้งไว้เกินวันเมล็ดจะร่วง' },
  { demo: 'dry', title: 'ตากข้าว', say: 'ข้าวเพิ่งเกี่ยวชื้น 24–27% ตากที่ลานจนเหลือ 15% จะไม่โดนหักราคา' },
  { demo: 'sell', title: 'ขายข้าว', say: 'ดูราคาโรงสีแต่ละวัน หรือขายสหกรณ์ได้ราคาประกัน' },
];

// ---------- the player overlay (showcase + lesson videos share it) ----------
var STAGE = null, stageRaf = 0;
function stageEl() {
  if (STAGE) return STAGE;
  STAGE = document.createElement('div'); STAGE.id = 'stage'; STAGE.hidden = true;
  STAGE.innerHTML = '<div class="st-rays"></div><div class="st-card"><div class="st-kicker"></div><div class="st-turn"><div class="st-glow"></div><div class="st-item"></div><div class="st-floor"></div></div>' +
    '<canvas class="st-demo" width="600" height="300"></canvas><b class="st-name"></b><p class="st-say"></p><div class="st-count"></div><div class="st-row"></div></div>';
  document.body.appendChild(STAGE);
  STAGE.addEventListener('click', function (e) {
    var b = e.target.closest('[data-stage]'); if (!b) return;
    var f = STAGE_ACT[b.getAttribute('data-stage')]; if (f) f(b.getAttribute('data-arg'));
  });
  return STAGE;
}
var stageQueue = [], stageIndex = 0, stageMode = '', stageDone = null;
function stageOpen() { return !!STAGE && !STAGE.hidden; }
function showStage(mode, items, start, onDone) {
  stageMode = mode; stageQueue = items; stageIndex = start || 0; stageDone = onDone || null;
  var el = stageEl(); el.hidden = false; el.className = mode;
  closeSheet();
  renderStageCard();
  cancelAnimationFrame(stageRaf);
  var canvas = el.querySelector('.st-demo'), c = canvas.getContext('2d'), t0 = performance.now();
  (function loop(ts) {
    if (el.hidden) return;
    stageRaf = requestAnimationFrame(loop);
    var item = stageQueue[stageIndex]; if (!item) return;
    var r = canvas.getBoundingClientRect(), dpr = window.devicePixelRatio || 1, W = Math.round(r.width * dpr), H = Math.round(r.height * dpr);
    if (W && (canvas.width !== W || canvas.height !== H)) { canvas.width = W; canvas.height = H; }
    c.setTransform(canvas.width / 300, 0, 0, canvas.height / 150, 0, 0);
    try { drawDemo(c, item.demo, ts - t0, 300, 150); } catch (e) {}
  })(t0);
}
function renderStageCard() {
  var el = stageEl(), item = stageQueue[stageIndex], last = stageIndex >= stageQueue.length - 1;
  el.querySelector('.st-kicker').textContent = stageMode === 'unlock' ? '✨ ปลดล็อกใหม่! ✨' : '📺 ลุงมีสอนทำนา · บทที่ ' + (stageIndex + 1);
  el.querySelector('.st-item').innerHTML = item.img ? '<img src="assets/' + item.img + '.webp" alt="">' : '<span>' + item.icon + '</span>';
  el.querySelector('.st-name').textContent = item.name;
  el.querySelector('.st-say').textContent = item.say;
  el.querySelector('.st-count').innerHTML = stageQueue.map(function (q, i) { return '<i class="' + (i === stageIndex ? 'on' : '') + '"></i>'; }).join('');
  var row = '';
  if (stageMode === 'unlock' && item.view) row += '<button class="btn gold" data-stage="try">ลองใช้เลย</button>';
  if (stageIndex > 0) row += '<button class="btn" data-stage="prev">‹ ก่อนหน้า</button>';
  row += '<button class="btn green" data-stage="' + (last ? 'done' : 'next') + '">' + (last ? (stageMode === 'unlock' ? 'เยี่ยม!' : 'เข้าใจแล้ว') : 'ถัดไป ›') + '</button>';
  el.querySelector('.st-row').innerHTML = row;
  var card = el.querySelector('.st-card'); card.classList.remove('pop'); void card.offsetWidth; card.classList.add('pop');
  try { if (window.FarmHaptics) window.FarmHaptics.tap(stageMode === 'unlock' ? 'success' : 'light'); } catch (e) {}
}
function hideStage() { if (STAGE) STAGE.hidden = true; cancelAnimationFrame(stageRaf); var f = stageDone; stageDone = null; if (f) f(); }
var STAGE_ACT = {
  next: function () { stageIndex++; renderStageCard(); },
  prev: function () { stageIndex = Math.max(0, stageIndex - 1); renderStageCard(); },
  done: function () { hideStage(); },
  try: function () { var item = stageQueue[stageIndex]; hideStage(); if (item.view) openSheet(item.view, item.arg); },
};

// What to present for a level-up: tools with a picture or a clip, newest first in farm order.
function showcaseItems(from, through, gift) {
  var out = [];
  for (var lvl = from; lvl <= through; lvl++) {
    if (lvl === 2) out.push({ icon: '🤝', name: 'สหกรณ์การเกษตร', demo: 'sell', view: 'coop', say: 'ขายข้าวราคาประกันไม่ผันผวน ซื้อกล้าและปุ๋ยถูกกว่า 20% และกู้เงินได้เมื่อดูวิดีโอ' });
    Object.keys(UPGRADES).forEach(function (k) {
      var u = UPGRADES[k]; if (u.lvl !== lvl) return;
      if (k === 'robot') out.push({ img: 'robot_front', name: u.name + (gift ? ' (ของขวัญฟรี!)' : ''), demo: 'robot', view: 'shop', say: u.desc + ' · ' + (gift ? 'มาถึงฟาร์มแล้ว แตะแปลงนาแล้วเลือกให้หุ่นทำงาน' : 'ซื้อได้ที่บ้านลุงมี') });
      else out.push({ icon: u.icon, name: u.name, demo: k, view: 'shop', say: u.desc + ' · ' + baht(u.price) });
    });
    Object.keys(FACILITIES).forEach(function (k) {
      var f = FACILITIES[k]; if (f.lvl !== lvl) return;
      var img = { house: 'house_2', barn: 'barn_2', yard: 'yard_rice_2' }[k];
      out.push({ img: img, icon: '🛠️', name: f.name, demo: k === 'yard' ? 'dry' : k === 'field' ? 'plant' : null, view: k === 'field' ? 'plot' : k === 'house' ? 'shop' : 'barn', arg: k === 'field' ? 0 : null, say: f.benefit + ' · ' + baht(f.price) });
    });
    Object.keys(MACHINES).forEach(function (k) {
      var m = MACHINES[k]; if (m.lvl !== lvl) return;
      out.push({ img: k, name: m.name, demo: k, view: 'shop', say: m.desc + ' · ' + baht(m.price) });
    });
  }
  return out;
}
function startShowcase(notice, then) {
  var items = showcaseItems(notice.from, notice.lvl, notice.gift);
  if (!items.length) { then(); return; }
  showStage('unlock', items, 0, then);
}
function playLessons(start, onDone) {
  showStage('lesson', LESSONS.map(function (l) { return { icon: '🌾', img: { plow: 'tui_front', plant: 'farmer_front', water: 'farmer_front', harvest: 'farmer_front', dry: 'yard_rice', sell: null }[l.demo], name: l.title, say: l.say, demo: l.demo }; }), start || 0, onDone);
}
// The lesson library sheet: every lesson and every tool already unlocked.
VIEWS.lessons = function () {
  var body = '<p class="note">ดูซ้ำได้ทุกเมื่อ แตะบทที่อยากดู</p><div class="lesson-grid">' + LESSONS.map(function (l, i) {
    return '<button class="lesson" data-act="playLesson" data-arg="' + i + '"><span>▶</span><b>' + (i + 1) + '. ' + l.title + '</b><small>' + l.say + '</small></button>';
  }).join('') + '</div>';
  var tools = showcaseItems(2, D.lvl, false);
  if (tools.length) body += '<h4>เครื่องมือที่ปลดล็อกแล้ว</h4><div class="lesson-grid">' + tools.map(function (it, i) {
    return '<button class="lesson tool" data-act="playTool" data-arg="' + i + '"><span>' + (it.img ? '<img src="assets/' + it.img + '.webp" alt="">' : it.icon) + '</span><b>' + it.name + '</b></button>';
  }).join('') + '</div>';
  body += '<div class="row">' + btn('coachAgain', '', '👆 เปิดการนำทางของลุงมีอีกครั้ง', '') + '</div>';
  return { title: '📺 วิดีโอสอน', body: body };
};
ACT.lessons = function () { openSheet('lessons'); };
ACT.introLessons = function () { playLessons(0, function () { if (!D.intro) openSheet('intro'); }); };
ACT.playLesson = function (i) { playLessons(+i); };
ACT.playTool = function (i) { showStage('unlock', showcaseItems(2, D.lvl, false), +i); };
ACT.coachAgain = function () { D.seen.coachOff = false; save(); closeSheet(); toast(farmLesson() ? 'ลุงมีจะชี้ให้ดูทีละขั้นนะ' : 'จะแสดงตอนเริ่มทำนาแปลงใหม่ที่ยังไม่เคยขาย', 'green'); };

// ---------- coach marks ----------
var COACH = null, coachText = '', coachTyped = 0, coachTypeAt = 0, coachWasOn = false, coachCheer = 0;
var COACH_OPEN = { 1: 'มาเริ่มกันเลยหลาน! ', 2: 'ดินพร้อมแล้ว ', 3: 'ต้นข้าวต้องการน้ำนะ ', 4: 'ข้าวสุกแล้ว เย้! ', 5: 'ข้าวเพิ่งเกี่ยวยังชื้น ', 6: 'ได้เวลาขายแล้ว ' };
function coachEl() {
  if (COACH) return COACH;
  COACH = document.createElement('div'); COACH.id = 'coach';
  COACH.innerHTML = '<div class="co-hole"></div><div class="co-hand">👆</div>' +
    '<div class="co-talk"><img src="assets/farmer_front.webp" alt=""><div class="co-body"><div class="co-head"><b>ลุงมี</b><span class="co-step"></span></div><p></p>' +
    '<div class="co-foot"><span class="co-dots"></span><button type="button" class="co-skip">ข้ามบทสอน</button></div></div></div>';
  document.body.appendChild(COACH);
  COACH.querySelector('.co-skip').addEventListener('click', function () { D.seen.coachOff = true; save(); coachHide(); toast('ดูบทสอนอีกครั้งได้ที่บ้านลุงมี › วิดีโอสอน', 'green'); });
  return COACH;
}
function coachHide() { if (COACH) COACH.className = ''; var gl = $('goal'); if (gl) gl.style.visibility = ''; }
function worldToScreen(x, y) { var d = VIEW.dpr || 1; return { x: (x * VIEW.s + VIEW.ox) / d, y: (y * VIEW.s + VIEW.oy) / d }; }
function worldRect(x, y, w, h) { var a = worldToScreen(x, y), b = worldToScreen(x + w, y + h); return { left: a.x, top: a.y, width: b.x - a.x, height: b.y - a.y }; }
function coachTarget(s) {
  if (!s.action) return { rect: null };
  if (sheetView && sheetView !== s.view) return { hidden: true };     // the player is browsing: don't nag
  if (sheetView === s.view && (s.view !== 'plot' || sheetArg === s.arg)) {
    var sel = s.view === 'plot' ? '[data-act="job"][data-arg="' + s.action + ':' + s.arg + '"]' : s.action === 'buy' ? '[data-act="buy"][data-arg="seed"]' : '[data-act="' + s.action + '"]';
    return { el: '#sheet ' + sel };
  }
  if (s.view === 'plot') { var r = L.plot(s.arg); return { rect: worldRect(r.x, r.y, r.w, r.h) }; }
  if (s.view === 'barn') return { rect: worldRect(L.yard.x - 62, L.yard.y - 40, 200, 96) };
  if (s.view === 'mill') return { rect: worldRect(L.mill.x - 66, L.mill.y - 70, 132, 116) };
  if (s.view === 'shop') return { rect: worldRect(L.house.x - 60, L.house.y - 78, 120, 124) };
  return { rect: null };
}
function coachTick(t) {
  var s = (D.intro && !D.seen.coachOff && !stageOpen() && sheetView !== 'intro' && sheetView !== 'level') ? farmLesson() : null;
  if (!s) {
    if (coachWasOn && D.stats.sold > 0 && !D.seen.coachDone) {      // first round finished
      D.seen.coachDone = true; coachWasOn = false; coachCheer = t + 5200; fxConfetti(); save();
    }
    if (t < coachCheer && !stageOpen()) { coachShow(null, 'เก่งมากหลาน! ทำนาครบรอบแรกแล้ว ต่อไปขยายนาแล้วพาฟาร์มไปสู่ยุคเครื่องจักรกัน', '🎉', t); return; }
    coachHide(); return;
  }
  coachWasOn = true;
  var tg = coachTarget(s), rect = tg.rect;
  if (tg.hidden) { coachHide(); return; }
  if (tg.el) { var e = document.querySelector(tg.el); if (e && e.offsetParent !== null) { var b = e.getBoundingClientRect(); rect = { left: b.left, top: b.top, width: b.width, height: b.height }; } else rect = null; }
  coachShow(rect, tg.say || ((s.action ? COACH_OPEN[s.number] || '' : '') + s.text), s.number + '/6', t);
}
function coachShow(rect, text, step, t) {
  var el = coachEl(), hole = el.querySelector('.co-hole'), hand = el.querySelector('.co-hand'), talk = el.querySelector('.co-talk');
  el.className = 'on' + (rect ? ' aim' : '');
  var gl = $('goal'); if (gl) gl.style.visibility = 'hidden';
  if (rect) {
    var pad = 7;
    hole.style.left = (rect.left - pad) + 'px'; hole.style.top = (rect.top - pad) + 'px';
    hole.style.width = (rect.width + pad * 2) + 'px'; hole.style.height = (rect.height + pad * 2) + 'px';
    hand.style.left = (rect.left + rect.width * .62) + 'px'; hand.style.top = (rect.top + rect.height * .58) + 'px';
  }
  // keep the speech bubble away from the target and the open sheet
  var low = rect && rect.top + rect.height / 2 > window.innerHeight * .5;
  talk.classList.toggle('top', !!(sheetView || low)); talk.classList.toggle('bottom', !(sheetView || low));
  if (text !== coachText) { coachText = text; coachTyped = 0; coachTypeAt = t; talk.classList.remove('pop'); void talk.offsetWidth; talk.classList.add('pop'); }
  var parts = coachText.split('');
  try { if (typeof Intl !== 'undefined' && Intl.Segmenter) parts = Array.from(new Intl.Segmenter('th', { granularity: 'grapheme' }).segment(coachText), function (x) { return x.segment; }); } catch (e) {}
  var shown = Math.min(parts.length, Math.floor((t - coachTypeAt) / 28));
  if (shown !== coachTyped) { coachTyped = shown; talk.querySelector('p').textContent = parts.slice(0, shown).join(''); }
  talk.querySelector('.co-step').textContent = step && step.indexOf('/') > 0 ? 'ขั้นที่ ' + step : step || '';
  var n = parseInt(step, 10) || 0;
  talk.querySelector('.co-dots').innerHTML = n ? [1, 2, 3, 4, 5, 6].map(function (i) { return '<i class="' + (i < n ? 'done' : i === n ? 'on' : '') + '"></i>'; }).join('') : '';
}

// ---- src/07-main.js ----
// Boot, game loop and taps on the farm.
var lastFrame = 0, lastSave = 0, paused = false;

function hitTest(x, y) {
  var t = now();
  // When workers cross, hit-test the one drawn in front first.
  for (var k = drawOrder.length - 1; k >= 0; k--) {
    var who = drawOrder[k], w = W[who];
    if ((who === 'farmer' && t < D.help.awayUntil) || (isRobot(who) && !robotReady(who))) continue;
    if (MACHINES[who]) {
      if (D.up[who] && Math.abs(x - w.x) < 22 && y > w.y - 45 && y < w.y + 5)
        return w.job ? { k: 'plot', i: w.job.plot } : { k: 'equipment', i: who };
      continue;
    }
    var half = who === 'buffalo' ? 34 : isRobot(who) ? 21 : 16;
    if (Math.abs(x - w.x) < half && y > w.y - 58 && y < w.y + 6) {
      if (isRobot(who)) return { k: 'robot', i: who };
      return { k: who === 'buffalo' ? (activeMachine() ? 'shop' : 'tui') : who };
    }
  }
  for (var station in STATION_SITE) {
    var spot = STATION_SITE[station];
    if (D.up[station] && Math.abs(x - spot.x) < 20 && y > spot.y - 33 && y < spot.y + 3) return { k: 'barn' };
  }
  var pet = buffaloPosition();
  if (activeMachine() && Math.abs(x - pet.x) < 30 && y > pet.y - 48 && y < pet.y + 6) return { k: 'tui' };
  for (var i = 0; i < D.plots.length; i++) {
    if (!plotVisible(D.plots[i])) continue;
    var r = L.plot(i);
    if (x >= r.x - 4 && x <= r.x + r.w + 4 && y >= r.y - 4 && y <= r.y + r.h + 4) return { k: 'plot', i: i };
  }
  if (Math.abs(x - L.house.x) < (D.up.house ? 70 : 62) && y > L.house.y - 80 && y < L.house.y + 46) return { k: 'shop' };
  if (Math.abs(x - L.barn.x) < 50 && y > L.barn.y - 70 && y < L.barn.y + 50) return { k: 'barn' };
  var yd = L.yard; if (Math.abs(x - yd.x) < yd.w / 2 + 6 && Math.abs(y - yd.y) < yd.h / 2 + 14) return { k: 'barn' };
  if (Math.abs(x - L.mill.x) < 70 && y > L.mill.y - 80 && y < L.mill.y + 50) return { k: 'mill' };
  if (coopOpen() && Math.abs(x - L.coop.x) < 66 && y > L.coop.y - 80 && y < L.coop.y + 50) return { k: 'coop' };
  return null;
}
function onTap(px, py) {
  var p = toWorld(px, py), h = hitTest(p.x, p.y);
  if (!h) { closeSheet(); return; }
  if (h.k === 'tui') {
    petBuffalo(); W.buffalo.heartUntil = now() + 1500;
    var pet = buffaloPosition();
    floatText(pet.x, pet.y - 60, '❤️ มอออ~', '#ff7a9a');
    try { if (window.FarmHaptics) window.FarmHaptics.tap('light'); } catch (e) {}
    if (sheetView !== 'tui') openSheet('tui');
    return;
  }
  if (h.k === 'farmer') { floatText(W.farmer.x, W.farmer.y - 62, 'ว่าไงหลาน!', '#fff'); return; }
  if (h.k === 'plot') openSheet('plot', h.i);
  else openSheet(h.k, h.i);
}

function frame(ts) {
  requestAnimationFrame(frame);
  if (paused) return;
  var dt = lastFrame ? Math.min(250, ts - lastFrame) : 16; lastFrame = ts;
  var t = now();
  try {
    tick(t, dt);
    render(t, dt, selectedPlot);
    hud(t);
    if (sheetView) refreshSheet(false);
    if (!sheetView) openLevelNotice();
    coachTick(t);
    if (t - lastSave > 5000) { lastSave = t; save(); }
  } catch (e) { window.farmError = String(e && e.stack || e); console.error(e); }
}

function boot() {
  D = loadSave();
  nextClockOrder = 0;
  if (grantRobotReward()) addNews('ของขวัญเลเวล 3! เจ้าหัวมันมาช่วยลงแปลงแล้ว', '🎁');
  ['robot', 'robot2'].forEach(function (who) {
    if (robotReady(who)) return;
    if (D.fieldHand === who) D.fieldHand = 'farmer';
    while (D.tasks[who].length) cancelTask(who, D.tasks[who].length - 1);
  });
  var t = now();
  if (!D.market) { D.day = dayIndex(t) - 1; ensureMarket(t); addNews('ยินดีต้อนรับสู่หมู่บ้าน! ราคาข้าวที่โรงสีเปลี่ยนทุกวัน ดูข่าวก่อนขายนะ', '🌾'); }
  Object.keys(W).forEach(function (k) { W[k].x = L.home[k].x; W[k].y = L.home[k].y; });
  var away = t - (D.last || t), report = null;
  if (away > 60000 || (away > 0 && D.clockUntil > D.last)) report = catchUp(D.last, t);
  else ensureMarket(t);
  finishGrainLots(t);
  save();
  cv = $('world'); g = cv.getContext('2d');
  resize(); window.addEventListener('resize', resize);
  loadArt();
  var down = null;
  cv.addEventListener('pointerdown', function (e) { down = { x: e.clientX, y: e.clientY }; });
  cv.addEventListener('pointerup', function (e) { if (down && Math.abs(e.clientX - down.x) < 14 && Math.abs(e.clientY - down.y) < 14) onTap(e.clientX, e.clientY); down = null; });
  $('money-pill').addEventListener('click', function () { openSheet('exchange'); });
  $('sheet').addEventListener('input', function (event) { if (event.target.id === 'exchange-amount') syncExchangeForm(); });
  $('gem-wallet').addEventListener('click', function () { openSheet('waits'); });
  $('work-clock').addEventListener('click', function () { openSheet('clock'); });
  $('goal').addEventListener('click', openLessonTarget);
  $('lvl').addEventListener('click', function () { if (D.levelNotice) openLevelNotice(); else openSheet('phases'); });
  $('sheet').addEventListener('click', onSheetClick);
  document.querySelectorAll('#dock [data-open]').forEach(function (b) { b.addEventListener('click', function () { var v = b.getAttribute('data-open'); if (sheetView === v) closeSheet(); else openSheet(v); }); });
  if (!D.intro) openSheet('intro');
  else if (report && report.ms > 300000) openSheet('welcome', report);
  window.farmPause = function () { if (!paused) { paused = true; save(); } };
  window.farmBack = function () { if (sheetView) closeSheet(); };
  function resumeFarm() {
    if (!paused || document.hidden) return;
    var t = now();
    if (t - D.last > 60000 || (t > D.last && D.clockUntil > D.last)) catchUp(D.last, t);
    paused = false; lastFrame = 0; save();
  }
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) window.farmPause(); else resumeFarm();
  });
  window.addEventListener('focus', resumeFarm);
  window.farmReady = true;
  requestAnimationFrame(frame);
}
boot();
