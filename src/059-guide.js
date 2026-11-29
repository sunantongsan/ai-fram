// The lesson follows the actual farm so a returning player can continue from any plot.
function farmLesson() {
  if (!D.intro || D.stats.sold > 0) return null;
  function step(number, text, view, arg, action) {
    return { number: number, text: text, view: view, arg: arg, action: action };
  }
  var p, i;
  if (D.mill.queue) return step(6, 'เกวียนกำลังเข้าคิว ขายเสร็จแล้วเงินจะเข้าฟาร์ม', 'mill');
  if (D.yard.kg > 0) {
    if (D.yard.moist > 15 && !D.rainWarn && now() >= D.rain)
      return step(5, 'กำลังตากข้าว รอให้ความชื้นเหลือ 15% แล้วเก็บเข้ายุ้ง', 'barn');
    return step(5, 'เก็บข้าวจากลานกลับเข้ายุ้งเพื่อเตรียมขาย', 'barn', null, 'toBarn');
  }
  if (D.barn.kg >= 1) {
    if (D.barn.moist > 15 && !D.seen.lessonDried && !D.rainWarn && now() >= D.rain)
      return step(5, 'นำข้าวเปียกจากยุ้งไปตาก จะขายได้ราคาดีขึ้น', 'barn', null, 'toYard');
    return step(6, 'เลือกจำนวนข้าวที่จะขายให้โรงสี แล้วรอรับเงิน', 'mill', null, 'sellMill');
  }
  // Teach the furthest-along crop first, even if the player chose a different plot.
  var states = ['ripe', 'grow', 'plowed', 'dry', 'stubble'];
  for (var state of states) {
    p = D.plots.find(function (plot) { return plot.owned && plot.st === state; });
    if (p) break;
  }
  if (!p) return null;
  i = p.id;
  if (p.st === 'grow') return step(3, p.water > 85 ? 'น้ำเต็มแล้ว รอให้รวงข้าวสุกสีทอง' :
    queuedOn(i, 'water') ? 'ลุงมีกำลังดูแลน้ำ รอให้ข้าวโต' : 'ไขน้ำเข้านาให้ต้นข้าว แล้วรอจนรวงเป็นสีทอง', 'plot', i, p.water > 85 || queuedOn(i, 'water') ? null : 'water');
  if (p.st === 'plowed' && D.inv.seed < plotRai(p) && !queuedOn(i, 'plant')) return step(2, 'ซื้อกล้าข้าวเพิ่มที่บ้านลุงมี แปลงนี้ใช้ ' + plotRai(p) + ' ชุด', 'shop', null, 'buy');
  var kind = p.st === 'ripe' ? 'harvest' : p.st === 'plowed' ? 'plant' : 'plow';
  var number = kind === 'harvest' ? 4 : kind === 'plant' ? 2 : 1;
  if (queuedOn(i, kind)) return step(number, 'สั่ง' + JOB[kind].name + 'แล้ว รอคนงานทำแปลงที่ ' + (i + 1) + ' ให้เสร็จ', 'plot', i);
  var instruction = kind === 'harvest' ? 'ข้าวสุกแล้ว ให้ลุงมีเกี่ยวข้าว' : kind === 'plant' ? 'ให้ลุงมีดำนา ใช้กล้าข้าว ' + plotRai(p) + ' ชุด' : 'ให้' + workerName('buffalo') + 'ไถดิน เตรียมนาสำหรับลงกล้า';
  return step(number, instruction, 'plot', i, kind);
}
function openLessonTarget() {
  var s = farmLesson();
  if (s) openSheet(s.view, s.arg);
}
function lessonMatches(s, act, arg) {
  if (!s || !s.action || sheetView !== s.view) return false;
  if (s.view === 'plot') return act === 'job' && arg === s.action + ':' + s.arg;
  if (s.action === 'buy') return act === 'buy' && arg === 'seed';
  return act === s.action;
}
// Build the notice from the same catalog and prices as the shop and land purchase buttons.
function unlocksFor(from, through, gift) {
  var items = [], links = [];
  function addLink(view, arg, title) { links.push({view:view, arg:arg, title:title}); }
  for (var level = from; level <= through; level++) {
    if (level === 2) {
      items.push('🤝 สหกรณ์เปิดแล้ว ขายข้าวราคาประกันและซื้อของราคาสมาชิกได้');
      addLink('coop', null, 'ไปสหกรณ์');
    }
    Object.keys(UPGRADES).forEach(function (key) {
      var u = UPGRADES[key];
      if (u.lvl !== level) return;
      if (key === 'robot' && gift) items.push('🎁 ได้รับเจ้าหัวมันฟรี 1 ตัว • ต่อเติมบ้านแล้วซื้อตัวที่สองได้ในราคา ' + baht(u.price));
      else items.push(u.icon + ' ' + u.name + ' • ซื้อที่บ้านลุงมี ' + baht(u.price));
      if (!links.some(function (l) { return l.view === 'shop'; })) addLink('shop', null, 'ไปบ้านลุงมี');
    });
    Object.keys(FACILITIES).forEach(function (key) {
      var f = FACILITIES[key];
      if (f.lvl !== level) return;
      var location = key === 'field' ? 'ที่แปลงนาของคุณ' : key === 'house' ? 'ที่บ้านลุงมี' : 'ที่ยุ้งฉางและลานตาก';
      items.push(f.name + ' ' + location + ' • ' + baht(f.price) + ' • ' + f.benefit);
      var view = key === 'field' ? 'plot' : key === 'house' ? 'shop' : 'barn';
      var arg = key === 'field' ? 0 : null;
      if (!links.some(function (l) { return l.view === view && l.arg === arg; })) addLink(view, arg, location);
    });
    Object.keys(MACHINES).forEach(function (key) {
      var m = MACHINES[key];
      if (!m.speed || m.lvl !== level) return;
      items.push('🚜 ' + m.name + ' • ' + baht(m.price) + ' • ' + m.desc);
      if (!links.some(function (l) { return l.view === 'shop'; })) addLink('shop', null, 'ดูรถไถในร้าน');
    });
    Object.keys(LAND_EXPANSION).forEach(function (size) {
      var e = LAND_EXPANSION[size];
      if (e.lvl !== level) return;
      items.push('🌾 ขยายแปลงเดิมเป็น ' + size + ' ไร่ • ' + baht(e.price) + ' ต่อแปลง');
      if (!links.some(function (l) { return l.view === 'plot' && l.arg === 0; })) addLink('plot', 0, 'ดูการขยายแปลง');
    });
    PLOT_BUY.forEach(function (offer, index) {
      if (offer && offer.lvl === level) {
        var name = 'ที่นาแปลงที่ ' + (index + 1);
        items.push('🌾 ' + name + ' • ซื้อที่ป้ายแปลง ' + baht(offer.cost));
        addLink('plot', index, 'ไปแปลงที่ ' + (index + 1));
      }
    });
  }
  return { un:items, links:links };
}
