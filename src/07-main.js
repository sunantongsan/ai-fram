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
