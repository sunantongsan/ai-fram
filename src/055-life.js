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
