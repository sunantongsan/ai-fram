// Clock times are wall-clock milliseconds. Hiring time extends the same shift.
var WORK_CLOCK = { videoMinutes: 15, gemMinutes: 30, gemPrice: 100 };
var nextClockOrder = 0;

function extendWorkClock(minutes, t) {
  if (D.clockUntil <= t) D.clockFrom = t;
  D.clockUntil = Math.max(t, D.clockUntil) + minutes * 60000;
  nextClockOrder = 0;
}
function buyClockTime(t) {
  if (D.gems < WORK_CLOCK.gemPrice) return false;
  D.gems -= WORK_CLOCK.gemPrice;
  extendWorkClock(WORK_CLOCK.gemMinutes, t);
  return true;
}
function availableClockPlot(kind, p) {
  if (!p.owned || (kind === 'water' && p.water >= 45)) return false;
  // Leave all manually queued work and reserved supplies alone.
  for (var who in D.tasks) {
    if (D.tasks[who].some(function (job) { return job.plot === p.id; })) return false;
  }
  return !canDo(kind, p);
}
function assignClockOrder(who, kinds) {
  if (D.tasks[who].length) return;
  for (var kind of kinds) {
    var p = D.plots.find(function (plot) { return availableClockPlot(kind, plot); });
    if (p) { order(kind, p.id, who); return; }
  }
}
function runWorkClock(t) {
  if (t < D.clockFrom || t >= D.clockUntil || t < nextClockOrder) return;
  nextClockOrder = t + 1000;
  assignClockOrder('buffalo', ['plow']);
  FIELD_MACHINES.forEach(function (key) { if (D.up[key]) assignClockOrder(key, MACHINES[key].jobs); });
  var jobs = ['harvest', 'water', 'plant', 'weed', 'fert'];
  if (t >= D.help.awayUntil) assignClockOrder('farmer', jobs);
  if (robotReady()) assignClockOrder('robot', jobs);
  if (robotReady('robot2')) assignClockOrder('robot2', jobs);
}
