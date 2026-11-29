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
