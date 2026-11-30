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
