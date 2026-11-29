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
var GEM_EXCHANGE = { gems: 5000, money: 30000 };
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
