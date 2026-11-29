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
