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
