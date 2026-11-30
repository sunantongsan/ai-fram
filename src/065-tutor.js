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
