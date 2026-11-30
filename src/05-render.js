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
