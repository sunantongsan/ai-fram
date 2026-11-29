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
    case 'plant': p.st = 'grow'; p.p = 0; p.water = Math.max(p.water, 70); p.weeds = 0; p.fert = 0; p.stress = 0; p.birds = 0; D.stats.planted++; break;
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
// Rewarded-ad speed-up: one third of the growing time.
function boostGrowth(i, t) {
  var p = D.plots[i]; if (p.st !== 'grow') return false;
  p.p = Math.min(1, p.p + 1 / 3); if (p.p >= 1) { p.st = 'ripe'; p.ripeAt = t; }
  return true;
}
