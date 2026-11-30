// Art: real pictures from web/assets/<name>.webp (or .png) replace the built-in placeholder drawings.
// To add a picture, drop a file with one of these names into web/assets — no code change needed.
var ART_LIST = [
  // characters (full body, transparent background, standing on the bottom edge)
  'farmer_front', 'farmer_back', 'tui_front', 'tui_back', 'tui_happy',
  'farmer_motion', 'tui_motion', 'tui_tiller', 'robot_motion', 'robot_front', 'rice_clumps', 'rice_ground',
  // paddy field tiles (top-down 3/4 view, fill the whole picture, 3:2)
  'field_dry', 'field_plowed', 'field_seedling', 'field_young', 'field_heading', 'field_ripe', 'field_stubble',
  // buildings
  'house', 'barn', 'yard_empty', 'yard_rice', 'house_2', 'barn_2', 'yard_empty_2', 'yard_rice_2', 'mill', 'coop',
  // props
  'tiller', 'tractor', 'planter', 'harvester', 'drone', 'thresher', 'dryer', 'weed', 'bird', 'scarecrow', 'cat', 'cart', 'palm', 'plow', 'sickle', 'seedlings', 'bucket',
  // ground
  'grass',
];
var IMG = {};
function loadArt() {
  ART_LIST.forEach(function (name) {
    if (typeof Image !== 'function') return;
    var tries = ['assets/' + name + '.webp', 'assets/' + name + '.png'], i = 0;
    var img = new Image();
    img.onload = function () { if (img.naturalWidth > 1) IMG[name] = img; };
    img.onerror = function () { if (++i < tries.length) img.src = tries[i]; };
    img.src = tries[0];
  });
}
// Draws picture `name` with its bottom-centre at (x, y), `h` tall. Returns false when there is no picture.
function sprite(g, name, x, y, h, flip, sx, sy) {
  var img = IMG[name]; if (!img) return false;
  var w = h * img.naturalWidth / img.naturalHeight;
  g.save(); g.translate(x, y); g.scale((flip ? -1 : 1) * (sx || 1), sy || 1);
  g.drawImage(img, -w / 2, -h, w, h); g.restore();
  return true;
}
function tile(g, name, x, y, w, h) {
  var img = IMG[name]; if (!img) return false;
  g.drawImage(img, x, y, w, h); return true;
}
