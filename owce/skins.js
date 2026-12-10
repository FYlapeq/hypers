// Woolly: monety, skiny i sklep.
// Skiny to palety i nakładki na pikselowe sprite'y 16×16 (rysowane w kodzie, bez plików graficznych).
// Kategorie: owca, wilk, trawa, woda, płotek, las (ramka planszy). W każdej: domyślny + 15 do zdobycia.
//
// API: WoollySkins.init(), .textures(), .onChange(fn), .coins(), .addCoins(n), .openShop()
window.WoollySkins = (function () {
  'use strict';
  var T = 16;
  var S = window.WoollyStore || localStorage;
  function $(id) { return document.getElementById(id); }

  // ---------- ceny i szanse ----------
  var PRICE = 450;      // skin z oferty dnia
  var BOX = 200;        // skrzynka z losowym skinem
  // waga JEDNEGO skina w skrzynce: im gorszy, tym częściej wypada
  var RAR = {
    common: { name: 'Zwykły', w: 10, col: '#7d8f6a' },
    rare: { name: 'Rzadki', w: 5, col: '#3d7fd6' },
    epic: { name: 'Epicki', w: 2, col: '#9b4fd6' },
    legendary: { name: 'Legendarny', w: 0.6, col: '#e0a020' }
  };
  var CATS = [
    { id: 'sheep', name: 'Owca' }, { id: 'wolf', name: 'Wilk' }, { id: 'grass', name: 'Trawa' },
    { id: 'water', name: 'Woda' }, { id: 'fence', name: 'Płotek' }, { id: 'leaves', name: 'Las' }
  ];

  // ---------- rysowanie pikseli ----------
  function hash(i) { var x = (i + 1) * 2654435761 >>> 0; x ^= x >>> 13; x = Math.imul(x, 1274126177) >>> 0; return (x >>> 8) / 16777216; }
  function mk(w, h) { var c = document.createElement('canvas'); c.width = w || T; c.height = h || T; return c; }
  function col(v, x, y) { return typeof v === 'function' ? v(x, y) : v; }
  function fromMap(rows, pal, shift) {
    var c = mk(), g = c.getContext('2d');
    rows.forEach(function (r, y) { r = r.padEnd(16, '.'); for (var x = 0; x < 16; x++) { var ch = r[x]; if (ch === '.' || !pal[ch]) continue; var yy = shift ? shift(x, y, ch) : y; g.fillStyle = col(pal[ch], x, y); g.fillRect(x, yy, 1, 1); } });
    return c;
  }
  function noiseTile(pal, seed, extra) {
    var c = mk(), g = c.getContext('2d');
    for (var y = 0; y < 16; y++) for (var x = 0; x < 16; x++) { g.fillStyle = col(pal[(hash(seed * 997 + y * 16 + x) * pal.length) | 0], x, y); g.fillRect(x, y, 1, 1); }
    if (extra) extra(g); return c;
  }
  function overlay(base, over) { // nakładka: znaki inne niż '.' zastępują piksele bazy
    if (!over) return base;
    return base.map(function (r, y) { var o = (over[y] || '').padEnd(16, '.'), out = ''; r = r.padEnd(16, '.'); for (var x = 0; x < 16; x++) out += o[x] !== '.' ? o[x] : r[x]; return out; });
  }
  function stars(a, b, star, p) { return function (x, y) { var h = hash(x * 31 + y * 517); return h < (p || 0.1) ? star : h < 0.55 ? a : b; }; }
  function rainbow(cols) { return function (x, y) { return cols[(x + y) % cols.length]; }; }
  function sheen(a, b, n) { return function (x, y) { return (x + y) % (n || 5) === 0 ? b : a; }; }

  // ---------- owca ----------
  var SHEEP = ["", "", "", "......wWwwwWww..", ".....wwwwwwwwwW.", ".fff.wwWwwwwwwww", "ffff.wwwwwwWwwww", "fefffwwwwwwwwwWw", "fffffwWwwwwwwwww", ".fff.wwwwwWwwww.", ".....wwWwwwwwWw.", "......ll....ll..", "......ll....ll..", "......ll....ll..", ".....ssssssssss."];
  var PS = { w: '#f4f2ea', W: '#d6d1c2', f: '#3e3029', e: '#ffffff', l: '#3e3029', s: 'rgba(0,0,0,.28)' };
  var HAT = { // nakładki na głowę owcy (głowa: x 0–4, y 5–9)
    beret: ["", "", "", ".AA..", "AAAA."],
    bow: ["", "", "", ".B.B.", "..b.."],
    crown: ["", "", "", "Y.Y.Y", "YRYRY"],
    halo: ["", "", ".YYY.", "Y...Y"]
  };
  function sheepSprites(sk) {
    var pal = Object.assign({}, PS, sk.pal || {}), rows = overlay(SHEEP, sk.over);
    var headShift = function (x, y, ch) { return x < 5 && y >= 2 && y <= 10 ? y + 2 : y; };
    return [fromMap(rows, pal), fromMap(rows, pal, headShift)];
  }

  // ---------- wilk ----------
  var WOLF = ["", "", "...........d..d.", "...........dg.dg", "...........ggggg", "G..........gygyg", ".G.ggggggggggggL", "..GgggggggggggLn", "...gGgggggGgggL.", "...ggggggggggg..", "...GgggggGgggg..", "...dd......dd...", "...dd......dd...", "...dd......dd...", "..sssssssssssss."];
  var PW = { g: '#9aa0a6', G: '#6c7278', d: '#4b5055', y: '#ffd23a', L: '#dcdfe2', n: '#1b1b1b', s: 'rgba(0,0,0,.28)' };
  var WOVER = {
    bandana: ["", "", "", "", "", "", "", "", "..........AAAA", "...........AA"],
    shades: ["", "", "", "", "", "...........KKKKK"]
  };
  function wolfSprites(sk) {
    var pal = Object.assign({}, PW, sk.pal || {}), rows = overlay(WOLF, sk.over);
    return [fromMap(rows, pal), fromMap(rows, pal, function (x, y) { return y <= 10 ? y - 1 : y; })];
  }

  // ---------- trawa ----------
  function grassTiles(sk) {
    return [0, 1, 2, 3].map(function (v) {
      var bl = []; for (var k = 0; k < 6; k++) bl.push([(hash(v * 31 + k) * 15) | 0, (hash(v * 57 + k * 7) * 14 + 1) | 0]);
      return [0, 1].map(function (f) {
        return noiseTile(sk.pal, v + 1, function (g) {
          g.fillStyle = sk.blade; bl.forEach(function (p) { g.fillRect((p[0] + f) % 16, p[1], 1, 1); g.fillRect((p[0] + f) % 16, p[1] - 1, 1, 1); });
          (sk.dots || []).forEach(function (d, j) { for (var k = 0; k < (d.n || 2); k++) { var x = (hash(v * 91 + k * 13 + j * 7) * 14 + 1) | 0, y = (hash(v * 37 + k * 29 + j * 3) * 14 + 1) | 0;
            g.fillStyle = d.c; g.fillRect(x, y, 1, 1); if (d.big) { g.fillRect(x - 1, y, 1, 1); g.fillRect(x + 1, y, 1, 1); g.fillRect(x, y - 1, 1, 1); g.fillRect(x, y + 1, 1, 1); if (d.mid) { g.fillStyle = d.mid; g.fillRect(x, y, 1, 1); } } } });
        });
      });
    });
  }
  // ---------- woda ----------
  function waterTiles(sk) {
    return [0, 1].map(function (f) {
      return noiseTile(sk.pal, 77, function (g) {
        g.fillStyle = sk.wave; [[2, 3], [9, 6], [4, 10], [11, 13]].forEach(function (p) { for (var k = 0; k < 3; k++) g.fillRect((p[0] + k + f * 2) % 16, p[1], 1, 1); });
        if (sk.spark) { g.fillStyle = sk.spark; [[6, 2], [13, 9], [1, 13], [8, 12]].forEach(function (p, i) { if ((i + f) % 2 === 0) g.fillRect(p[0], p[1], 1, 1); }); }
      });
    });
  }
  // ---------- las wokół planszy ----------
  function leafTiles(sk) {
    return [0, 1, 2].map(function (v) {
      return noiseTile(sk.pal, 200 + v, function (g) {
        g.fillStyle = sk.hi; for (var k = 0; k < 5; k++) g.fillRect((hash(v * 9 + k) * 15) | 0, (hash(v * 13 + k * 3) * 15) | 0, 2, 1);
        if (sk.dot) { g.fillStyle = sk.dot; for (var j = 0; j < 4; j++) g.fillRect((hash(v * 71 + j * 5) * 15) | 0, (hash(v * 43 + j * 11) * 15) | 0, 1, 1); }
      });
    });
  }

  // =====================================================================
  //  SKINY (domyślny + 15 na kategorię)
  // =====================================================================
  var SKINS = {
    sheep: [
      { id: 'default', name: 'Klasyczna', r: 'common', pal: {} },
      { name: 'Czarna owca', r: 'common', pal: { w: '#3a3634', W: '#262321', f: '#1a1514', l: '#1a1514' } },
      { name: 'Ruda', r: 'common', pal: { w: '#e8a86a', W: '#c9864a' } },
      { name: 'Szara', r: 'common', pal: { w: '#b9bcbf', W: '#94989c' } },
      { name: 'Kremowa', r: 'common', pal: { w: '#f6e7c4', W: '#dcc99c', f: '#6b4a2e', l: '#6b4a2e' } },
      { name: 'Brązowa', r: 'common', pal: { w: '#8a6244', W: '#6b4a31', f: '#2b1d14', l: '#2b1d14' } },
      { name: 'Miętowa', r: 'common', pal: { w: '#c8f0dc', W: '#9fd8bd' } },
      { name: 'Różowa wata', r: 'rare', pal: { w: '#ffc8e0', W: '#f09cc4', f: '#8a3a5c', l: '#8a3a5c' } },
      { name: 'Niebieska chmurka', r: 'rare', pal: { w: '#cfe4ff', W: '#9cc4f4', f: '#2c4a7a', l: '#2c4a7a' } },
      { name: 'Owca w berecie', r: 'rare', pal: { A: '#c8322a' }, over: HAT.beret },
      { name: 'Owca z kokardą', r: 'rare', pal: { B: '#ff6fae', b: '#d0407e' }, over: HAT.bow },
      { name: 'Złote runo', r: 'epic', pal: { w: sheen('#e8c04a', '#fff3b0'), W: '#c99a2a', f: '#5a3e12', l: '#5a3e12' } },
      { name: 'Owca w koronie', r: 'epic', pal: { Y: '#ffd23a', R: '#d33b2a' }, over: HAT.crown },
      { name: 'Tęczowa', r: 'epic', pal: { w: rainbow(['#ffa3a3', '#ffd0a3', '#fff2a3', '#bdf5a3', '#a3dcff', '#cfb3ff']), W: '#e8e0f0' } },
      { name: 'Kosmiczna', r: 'legendary', pal: { w: stars('#2a1a4a', '#3a2466', '#fff6c8', 0.12), W: '#1d1236', f: '#120a24', e: '#ffe066', l: '#120a24' } },
      { name: 'Duch', r: 'legendary', pal: { w: 'rgba(225,238,255,.78)', W: 'rgba(180,205,245,.78)', f: 'rgba(150,175,225,.85)', e: '#3c5ccc', l: 'rgba(150,175,225,.6)', s: 'rgba(120,170,255,.35)', Y: '#fff3a0' }, over: HAT.halo }
    ],
    wolf: [
      { id: 'default', name: 'Szary', r: 'common', pal: {} },
      { name: 'Czarny', r: 'common', pal: { g: '#3e4145', G: '#2a2c2f', d: '#1c1d1f', L: '#7a7e83' } },
      { name: 'Brązowy', r: 'common', pal: { g: '#8a6a4e', G: '#6a4e37', d: '#4a3524', L: '#c9b195' } },
      { name: 'Rudy', r: 'common', pal: { g: '#d07a3a', G: '#a85a24', d: '#5a3018', L: '#f4e6d4' } },
      { name: 'Arktyczny', r: 'common', pal: { g: '#eef1f4', G: '#c9d0d8', d: '#9aa4b0', L: '#ffffff' } },
      { name: 'Piaskowy', r: 'common', pal: { g: '#cdb48a', G: '#ab9168', d: '#7a6646', L: '#efe2c8' } },
      { name: 'Grafitowy', r: 'common', pal: { g: '#5f656c', G: '#474c52', d: '#33373b', L: '#a8adb3' } },
      { name: 'Niebieskooki', r: 'rare', pal: { y: '#5ac8ff' } },
      { name: 'Wilk w bandanie', r: 'rare', pal: { A: '#d33b2a' }, over: WOVER.bandana },
      { name: 'Leśny', r: 'rare', pal: { g: '#7a8f6a', G: '#5c6f4e', d: '#3f4d35', L: '#c4d0b4', y: '#ffb03a' } },
      { name: 'Nocny', r: 'rare', pal: { g: '#3a4a6e', G: '#2a3754', d: '#1b2439', L: '#8796b8', y: '#fff36a' } },
      { name: 'Ognisty', r: 'epic', pal: { g: rainbow(['#e8562a', '#f07a2a', '#e8562a', '#d0401e']), G: '#a82e14', d: '#5a1a0a', L: '#ffd08a', y: '#fff6a0' } },
      { name: 'Lodowy', r: 'epic', pal: { g: sheen('#a8e4f4', '#e8faff', 4), G: '#78c0dc', d: '#4a90b0', L: '#ffffff', y: '#3a7aff' } },
      { name: 'Wilk w okularach', r: 'epic', pal: { K: '#111111', k: '#5a5a5a' }, over: WOVER.shades },
      { name: 'Cień', r: 'legendary', pal: { g: stars('#1a1424', '#231a33', '#5a3a8a', 0.15), G: '#100c18', d: '#08060c', L: '#3a2e4e', y: '#ff3a3a', n: '#000' } },
      { name: 'Złoty wilk', r: 'legendary', pal: { g: sheen('#e0b23a', '#fff0a0'), G: '#b88a1e', d: '#7a5a10', L: '#fff6d0', y: '#ffffff' } }
    ],
    grass: [
      { id: 'default', name: 'Łąka', r: 'common', pal: ['#5d9c37', '#68aa3f', '#71b446', '#579331'], blade: '#8fd15c' },
      { name: 'Wiosenna', r: 'common', pal: ['#74b84a', '#80c454', '#8ccf5e', '#6aae42'], blade: '#b4ec84' },
      { name: 'Ciemna', r: 'common', pal: ['#3f7a2a', '#468530', '#4d8f35', '#3a7026'], blade: '#6aa84a' },
      { name: 'Sucha', r: 'common', pal: ['#a8a44a', '#b4ae52', '#9c9a44', '#bcb85c'], blade: '#d8d488' },
      { name: 'Jesienna', r: 'common', pal: ['#8a9a3a', '#9aa040', '#a89038', '#7f9234'], blade: '#d0a040' },
      { name: 'Mech', r: 'common', pal: ['#4a7a3a', '#527f40', '#5a8a46', '#466f36'], blade: '#7ab060' },
      { name: 'Stepowa', r: 'common', pal: ['#8aa456', '#94ac5e', '#9eb466', '#809a4e'], blade: '#c4d68a' },
      { name: 'Koniczyna', r: 'rare', pal: ['#4f9a3a', '#5aa642', '#63b04a', '#4a8f34'], blade: '#8fd15c', dots: [{ c: '#2f7a22', n: 4, big: true, mid: '#9be07a' }] },
      { name: 'Kwiatowa łąka', r: 'rare', pal: ['#5d9c37', '#68aa3f', '#71b446', '#579331'], blade: '#8fd15c', dots: [{ c: '#ffffff', n: 2, big: true, mid: '#ffd23a' }, { c: '#ff6f9e', n: 1 }] },
      { name: 'Śnieg', r: 'rare', pal: ['#eef3f6', '#e4ebf0', '#f6f9fb', '#dde5ec'], blade: '#c8d6e0' },
      { name: 'Plaża', r: 'rare', pal: ['#e8d49a', '#efdca4', '#e0cc90', '#f2e2b0'], blade: '#d4bc7c', dots: [{ c: '#ffffff', n: 2 }] },
      { name: 'Lawendowa', r: 'epic', pal: ['#5d9c37', '#68aa3f', '#71b446', '#579331'], blade: '#8fd15c', dots: [{ c: '#a070e0', n: 5 }, { c: '#c49cff', n: 3 }] },
      { name: 'Wiśniowy sad', r: 'epic', pal: ['#6aa846', '#74b24e', '#7fbb56', '#62a040'], blade: '#a0d870', dots: [{ c: '#ffc0d8', n: 5 }, { c: '#ff8fb8', n: 2 }] },
      { name: 'Grzybowa', r: 'epic', pal: ['#4f8a34', '#58943a', '#609e40', '#4a8030'], blade: '#80bb58', dots: [{ c: '#d83a2a', n: 1, big: true, mid: '#ffffff' }] },
      { name: 'Neonowa', r: 'legendary', pal: ['#0f2a24', '#12322a', '#0c241f', '#153a30'], blade: '#3affc8', dots: [{ c: '#ff4af0', n: 2 }] },
      { name: 'Złota łąka', r: 'legendary', pal: ['#c8a038', '#d4ac40', '#bc9430', '#dcb84c'], blade: '#fff0a0', dots: [{ c: '#ffffff', n: 2 }] }
    ],
    water: [
      { id: 'default', name: 'Staw', r: 'common', pal: ['#3d6fd6', '#4579e0', '#3666cb'], wave: '#8db4ff', shore: '#d9c98a' },
      { name: 'Morska', r: 'common', pal: ['#2a5cb0', '#3064ba', '#2452a4'], wave: '#7aa4f0', shore: '#e4d49a' },
      { name: 'Jezioro', r: 'common', pal: ['#2a4a8a', '#30528f', '#244080'], wave: '#6a8ad0', shore: '#a89a6a' },
      { name: 'Turkus', r: 'common', pal: ['#2ab0b8', '#30bcc4', '#24a4ac'], wave: '#9af0f4', shore: '#f0e2b0' },
      { name: 'Bagno', r: 'common', pal: ['#4a6a3a', '#527240', '#426034'], wave: '#8aa86a', shore: '#7a6a44' },
      { name: 'Mętna', r: 'common', pal: ['#6a7a6a', '#728270', '#627062'], wave: '#a8b4a4', shore: '#b0a07a' },
      { name: 'Górski potok', r: 'common', pal: ['#5aa0e8', '#64aaf0', '#5096de'], wave: '#d0ecff', shore: '#b8b8b0' },
      { name: 'Lód', r: 'rare', pal: ['#bfe6f4', '#cfeef8', '#b0dcee'], wave: '#ffffff', shore: '#e8f4f8' },
      { name: 'Różowa laguna', r: 'rare', pal: ['#e07aa8', '#e886b2', '#d66e9e'], wave: '#ffc4dc', shore: '#f4e0c0' },
      { name: 'Nocna', r: 'rare', pal: ['#14204a', '#182654', '#101a40'], wave: '#3a5098', shore: '#5a5a6a', spark: '#fff6b0' },
      { name: 'Tropikalna', r: 'rare', pal: ['#1ec8c0', '#24d4cc', '#18bcb4'], wave: '#c8fff8', shore: '#fff0c0' },
      { name: 'Lawa', r: 'epic', pal: ['#d8401a', '#e85a1e', '#c83014'], wave: '#ffd04a', shore: '#3a2a24', spark: '#fff6a0' },
      { name: 'Czekolada', r: 'epic', pal: ['#6a3e22', '#744628', '#5e361c'], wave: '#a8704a', shore: '#f4e4c8' },
      { name: 'Kwas', r: 'epic', pal: ['#5ad02a', '#66dc30', '#4ec424'], wave: '#d8ff8a', shore: '#4a4a3a', spark: '#ffffff' },
      { name: 'Kosmos', r: 'legendary', pal: ['#120a2a', '#1a1038', '#0c0620'], wave: '#5a3aa8', shore: '#3a2a5a', spark: '#ffffff' },
      { name: 'Płynne złoto', r: 'legendary', pal: ['#d8a830', '#e4b43a', '#cc9c28'], wave: '#fff4b0', shore: '#8a6a20', spark: '#ffffff' }
    ],
    fence: [
      { id: 'default', name: 'Dąb', r: 'common', d: '#6e5125', l: '#b38943', t: '#d6ae68' },
      { name: 'Brzoza', r: 'common', d: '#8a8a84', l: '#ecebe4', t: '#ffffff' },
      { name: 'Ciemny dąb', r: 'common', d: '#3e2a14', l: '#6a4a26', t: '#8a6636' },
      { name: 'Sosna', r: 'common', d: '#9a7a44', l: '#dcbc7a', t: '#f0d89c' },
      { name: 'Mahoń', r: 'common', d: '#5a2018', l: '#8e3a28', t: '#b4583e' },
      { name: 'Bambus', r: 'common', d: '#7a8a2a', l: '#c4d05a', t: '#e4ec90' },
      { name: 'Akacja', r: 'common', d: '#7a4a1a', l: '#c47a34', t: '#e4a05a' },
      { name: 'Kamień', r: 'rare', d: '#5a5e62', l: '#9ca2a8', t: '#c4c9ce' },
      { name: 'Biały płotek', r: 'rare', d: '#a8aab0', l: '#f6f6f2', t: '#ffffff' },
      { name: 'Czerwony', r: 'rare', d: '#7a1a14', l: '#d0362a', t: '#f06a5a' },
      { name: 'Niebieski', r: 'rare', d: '#1a3a7a', l: '#3a74d0', t: '#7aa8f0' },
      { name: 'Żelazo', r: 'epic', d: '#22262a', l: '#4e555c', t: '#8a939c' },
      { name: 'Cukierkowy', r: 'epic', d: '#b01e2a', l: '#f6eeee', t: '#ff6b78' },
      { name: 'Kryształ', r: 'epic', d: '#3a8ab0', l: '#a8ecff', t: '#ffffff' },
      { name: 'Złoty płot', r: 'legendary', d: '#9a6a10', l: '#f0c040', t: '#fff4b0' },
      { name: 'Neon', r: 'legendary', d: '#6a0a8a', l: '#ff4af0', t: '#ffd0ff' }
    ],
    leaves: [
      { id: 'default', name: 'Las', r: 'common', pal: ['#2c6322', '#245419', '#33722a', '#1d4515', '#2a5c20'], hi: '#4a8a38' },
      { name: 'Sosnowy', r: 'common', pal: ['#1e4a2a', '#183e22', '#245632', '#12321a', '#1c4426'], hi: '#3a7048' },
      { name: 'Jesienny', r: 'common', pal: ['#b0561e', '#a04818', '#c46624', '#8a3a14', '#b85c22'], hi: '#f0a040' },
      { name: 'Krzaki', r: 'common', pal: ['#3e8a2a', '#367a24', '#469632', '#2e6a1e', '#3c842a'], hi: '#7ac85a' },
      { name: 'Suchy', r: 'common', pal: ['#7a6a3a', '#6a5a30', '#8a7844', '#5a4a28', '#746436'], hi: '#b0a060' },
      { name: 'Żywopłot', r: 'common', pal: ['#2a5a1e', '#2e6222', '#26521a', '#326a26', '#2a5a1e'], hi: '#5a9a40' },
      { name: 'Brzozowy', r: 'common', pal: ['#5a8a3a', '#e4e2d8', '#4e7e32', '#66963e', '#3a3a36'], hi: '#9ac868' },
      { name: 'Ośnieżony', r: 'rare', pal: ['#1e4a2a', '#e8f0f4', '#245632', '#f4f8fa', '#183e22'], hi: '#ffffff' },
      { name: 'Kwitnący', r: 'rare', pal: ['#2c6322', '#245419', '#33722a', '#1d4515', '#2a5c20'], hi: '#4a8a38', dot: '#ff8fc0' },
      { name: 'Kamienny mur', r: 'rare', pal: ['#6a6e72', '#5a5e62', '#7a7e82', '#4e5256', '#72767a'], hi: '#9ca0a4' },
      { name: 'Morze', r: 'rare', pal: ['#1e4a9a', '#1a428a', '#2454aa', '#163a7a', '#204e9e'], hi: '#8ab8ff' },
      { name: 'Wiśnie', r: 'epic', pal: ['#e88ab0', '#dc7aa4', '#f09cbc', '#d06e98', '#e484ac'], hi: '#ffd0e4', dot: '#ffffff' },
      { name: 'Wulkan', r: 'epic', pal: ['#2a2220', '#221a18', '#342a26', '#1a1412', '#2e2422'], hi: '#e8501e', dot: '#ffb03a' },
      { name: 'Cukierki', r: 'epic', pal: ['#ff9ac8', '#9ad8ff', '#fff09a', '#b8ff9a', '#d8a8ff'], hi: '#ffffff' },
      { name: 'Galaktyka', r: 'legendary', pal: ['#120a2a', '#1a1038', '#0c0620', '#22144a', '#160c30'], hi: '#5a3aa8', dot: '#ffffff' },
      { name: 'Złoty las', r: 'legendary', pal: ['#c8a038', '#b89030', '#d8b044', '#a8822a', '#c09838'], hi: '#fff0a0', dot: '#ffffff' }
    ]
  };
  var ALL = [], BY = {};
  CATS.forEach(function (c) { SKINS[c.id].forEach(function (s, i) { s.cat = c.id; s.id = s.id === 'default' ? c.id + '-0' : c.id + '-' + i; s.def = i === 0; ALL.push(s); BY[s.id] = s; }); });

  var BUILD = { sheep: sheepSprites, wolf: wolfSprites, grass: grassTiles, water: waterTiles, leaves: leafTiles, fence: function (sk) { return { d: sk.d, l: sk.l, t: sk.t }; } };

  // ---------- portfel ----------
  // Monety na start: jednorazowo dla każdego portfela (także już istniejącego). 0 = wyłączone.
  var START_COINS = 10000;
  var KEY = 'woolly-wallet', w = null, listeners = [], cache = {};
  function load() { if (w) return; try { w = JSON.parse(S.getItem(KEY)); } catch (e) { w = null; } if (!w || typeof w !== 'object') w = {}; w.coins = w.coins | 0; w.owned = w.owned || []; w.eq = w.eq || {};
    if (START_COINS && !w.bonus) { w.coins += START_COINS; w.bonus = 1; save(); } }
  function save() { try { S.setItem(KEY, JSON.stringify(w)); } catch (e) {} }
  function owns(id) { return BY[id] && (BY[id].def || w.owned.indexOf(id) >= 0); }
  function equipped(cat) { var id = w.eq[cat]; return owns(id) ? BY[id] : BY[cat + '-0']; }
  function emit() { listeners.forEach(function (fn) { try { fn(); } catch (e) {} }); paintCoins(); }
  function textures() {
    var out = {}; CATS.forEach(function (c) { var sk = equipped(c.id); if (!cache[sk.id]) cache[sk.id] = BUILD[c.id](sk); out[c.id] = cache[sk.id]; });
    out.shore = equipped('water').shore; return out;
  }
  function paintCoins() { var el = $('coins'); if (el && el.textContent !== String(w.coins)) { el.textContent = w.coins; var b = $('shopBtn'); if (b) { b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); } } var sc = $('shopCoins'); if (sc) sc.textContent = w.coins; }
  function addCoins(n) { load(); n = n | 0; if (!n) return; w.coins += n; save(); paintCoins(); }

  // ---------- podgląd skina (32×32) ----------
  var GDEF = null;
  function preview(sk) {
    var c = mk(32, 32), g = c.getContext('2d');
    if (!GDEF) GDEF = grassTiles(SKINS.grass[0]);
    var t = sk.cat === 'leaves' || sk.cat === 'water' || sk.cat === 'grass' ? BUILD[sk.cat](sk) : null;
    for (var y = 0; y < 2; y++) for (var x = 0; x < 2; x++) {
      var img = sk.cat === 'grass' ? t[(x + y * 2) % 4][0] : sk.cat === 'water' ? t[0] : sk.cat === 'leaves' ? t[(x + y) % 3] : GDEF[(x * 3 + y) % 4][0];
      g.drawImage(img, x * 16, y * 16);
    }
    if (sk.cat === 'sheep' || sk.cat === 'wolf') g.drawImage(BUILD[sk.cat](sk)[0], 8, 8);
    if (sk.cat === 'fence') {
      var rail = function (y) { g.fillStyle = sk.d; g.fillRect(0, y, 32, 2); g.fillStyle = sk.l; g.fillRect(0, y, 32, 1); };
      rail(12); rail(18);
      [5, 21].forEach(function (x) { g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x, 25, 5, 1); g.fillStyle = sk.d; g.fillRect(x, 10, 4, 15); g.fillStyle = sk.l; g.fillRect(x + 1, 11, 2, 13); g.fillStyle = sk.t; g.fillRect(x + 1, 11, 2, 1); });
    }
    if (sk.cat === 'water') { g.fillStyle = sk.shore; g.fillRect(0, 0, 32, 1); g.fillRect(0, 31, 32, 1); }
    c.className = 'pv'; return c;
  }

  // ---------- oferta dnia: po jednym nieposiadanym skinie z każdej kategorii ----------
  function dayNo() { var d = new Date(); return Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5); }
  function offers() {
    var day = dayNo();
    return CATS.map(function (c) {
      var pool = SKINS[c.id].filter(function (s) { return !s.def; });
      var free = pool.filter(function (s) { return !owns(s.id); });
      if (!free.length) return { cat: c, none: true };
      // stały wybór na cały dzień; jeśli skin z oferty już kupiony, pokaż następny wolny
      var start = (hash(day * 131 + c.id.length * 17 + c.id.charCodeAt(0)) * pool.length) | 0;
      for (var k = 0; k < pool.length; k++) { var s = pool[(start + k) % pool.length]; if (!owns(s.id)) return { cat: c, skin: s }; }
      return { cat: c, none: true };
    });
  }
  function boxPool() { return ALL.filter(function (s) { return !s.def && !owns(s.id); }); }
  function chances() {
    var pool = boxPool(), tot = 0, by = {}; pool.forEach(function (s) { tot += RAR[s.r].w; by[s.r] = (by[s.r] || 0) + RAR[s.r].w; });
    return Object.keys(RAR).filter(function (k) { return by[k]; }).map(function (k) { return { r: k, p: by[k] / tot }; });
  }
  function roll() { var pool = boxPool(), tot = 0; pool.forEach(function (s) { tot += RAR[s.r].w; }); var x = Math.random() * tot; for (var i = 0; i < pool.length; i++) { x -= RAR[pool[i].r].w; if (x < 0) return pool[i]; } return pool[pool.length - 1]; }

  // ---------- okno sklepu ----------
  var tab = 'shop', mineCat = 'sheep', busy = false;
  function fx(n) { try { window.Woolly && Woolly.fx(n); } catch (e) {} }
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; }
  function tag(r) { var t = el('span', 'rar', RAR[r].name); t.style.setProperty('--rc', RAR[r].col); return t; }
  function pct(p) { return p >= 0.1 ? Math.round(p * 100) + '%' : (Math.round(p * 1000) / 10).toString().replace('.', ',') + '%'; }
  function render() {
    load(); paintCoins();
    $('shTabShop').setAttribute('aria-selected', tab === 'shop'); $('shTabMine').setAttribute('aria-selected', tab === 'mine');
    var body = $('shopBody'); body.textContent = '';
    if (tab === 'shop') {
      // skrzynka
      var box = el('div', 'box'), ch = chances();
      var info = el('div', 'boxInfo'); info.appendChild(el('b', '', 'Skrzynka z losowym skinem'));
      var chl = el('div', 'chances'); ch.forEach(function (o) { var t = tag(o.r); t.textContent = RAR[o.r].name + ' ' + pct(o.p); chl.appendChild(t); });
      info.appendChild(chl); info.appendChild(el('small', '', ch.length ? 'Wypada tylko skin, którego jeszcze nie masz. Gorsze wypadają częściej.' : 'Masz już wszystkie skiny!'));
      var bb = el('button', 'main', 'Otwórz · ' + BOX); bb.id = 'boxBuy'; bb.disabled = !ch.length || w.coins < BOX;
      bb.onclick = openBox;
      box.appendChild(boxIcon()); box.appendChild(info); box.appendChild(bb); body.appendChild(box);
      body.appendChild(el('h3', '', 'Oferta dnia'));
      var grid = el('div', 'grid');
      offers().forEach(function (o) {
        var it = el('div', 'item');
        if (o.none) { it.classList.add('done'); it.appendChild(el('span', 'cat', o.cat.name)); it.appendChild(el('b', '', 'Masz wszystkie')); grid.appendChild(it); return; }
        it.appendChild(preview(o.skin)); it.appendChild(el('span', 'cat', o.cat.name)); it.appendChild(el('b', '', o.skin.name)); it.appendChild(tag(o.skin.r));
        var b = el('button', 'buy', 'Kup · ' + PRICE); b.disabled = w.coins < PRICE;
        b.onclick = function () { buy(o.skin); }; it.appendChild(b); grid.appendChild(it);
      });
      body.appendChild(grid);
      body.appendChild(el('p', 'fine', 'Oferta zmienia się codziennie. Monety dostajesz za poziomy: 10 za maksimum, 8 za co najmniej 95%, 5 za co najmniej 75%.'));
    } else {
      var chips = el('div', 'chips');
      CATS.forEach(function (c) { var b = el('button', 'chip', c.name); b.setAttribute('aria-pressed', c.id === mineCat); b.onclick = function () { mineCat = c.id; render(); }; chips.appendChild(b); });
      body.appendChild(chips);
      var have = SKINS[mineCat].filter(function (s) { return owns(s.id); }).length;
      body.appendChild(el('p', 'fine', 'Masz ' + have + ' z ' + SKINS[mineCat].length + '. Stuknij skin, żeby go założyć.'));
      var g2 = el('div', 'grid mine'), cur = equipped(mineCat).id;
      SKINS[mineCat].forEach(function (s) {
        var it = el('button', 'item'), own = owns(s.id);
        it.appendChild(preview(s)); it.appendChild(el('b', '', own ? s.name : '???')); it.appendChild(tag(s.r));
        if (!own) { it.classList.add('locked'); it.disabled = true; }
        if (s.id === cur) { it.classList.add('on'); it.setAttribute('aria-current', 'true'); }
        it.onclick = function () { if (!own) return; w.eq[mineCat] = s.id; save(); fx('fence'); emit(); render(); };
        g2.appendChild(it);
      });
      body.appendChild(g2);
    }
  }
  function boxIcon() {
    var c = mk(16, 16), g = c.getContext('2d');
    var rows = ["", "", "..dddddddddddd..", ".dLLLLLLLLLLLLd.", ".dLLLLLYYLLLLLd.", ".dddddddYYdddddd", ".dllllllYYllllld", ".dllllllYYllllld", ".dllllllYYllllld", ".dllllllYYllllld", ".dllllllYYllllld", ".dddddddddddddd."];
    var pal = { d: '#5b3a19', L: '#b38943', l: '#8a5a2b', Y: '#ffd23a' };
    rows.forEach(function (r, y) { for (var x = 0; x < r.length; x++) if (pal[r[x]]) { g.fillStyle = pal[r[x]]; g.fillRect(x, y, 1, 1); } });
    c.className = 'pv boxpv'; return c;
  }
  function buy(sk) {
    if (busy || w.coins < PRICE || owns(sk.id)) return;
    w.coins -= PRICE; w.owned.push(sk.id); w.eq[sk.cat] = sk.id; save(); fx('win'); emit();
    reveal(sk, 'Kupione i założone!');
  }
  function openBox() {
    if (busy || w.coins < BOX || !boxPool().length) return;
    busy = true; w.coins -= BOX; var sk = roll(); w.owned.push(sk.id); save(); emit(); lockScroll();
    var pool = boxPool().concat([sk]), rv = $('reveal'), stage = $('rvStage'); rv.hidden = false; $('rvText').textContent = 'Losuję…'; $('rvBtns').hidden = true; $('rvName').textContent = ''; $('rvRar').textContent = '';
    var n = 0, steps = 14;
    (function spin() {
      var s = n < steps ? pool[(Math.random() * pool.length) | 0] : sk;
      stage.textContent = ''; stage.appendChild(preview(s)); fx(n < steps ? 'remove' : 'win');
      if (n++ < steps) setTimeout(spin, 60 + n * n * 1.6); else { busy = false; showResult(sk, 'Wypadło:'); }
    })();
  }
  function reveal(sk, txt) { var rv = $('reveal'); lockScroll(); rv.hidden = false; $('rvStage').textContent = ''; $('rvStage').appendChild(preview(sk)); showResult(sk, txt); }
  function showResult(sk, txt) {
    $('rvText').textContent = txt; $('rvName').textContent = sk.name + ' · ' + CATS.filter(function (c) { return c.id === sk.cat; })[0].name;
    var r = $('rvRar'); r.textContent = RAR[sk.r].name; r.style.setProperty('--rc', RAR[sk.r].col);
    $('reveal').style.setProperty('--rc', RAR[sk.r].col);
    $('rvBtns').hidden = false;
    var on = equipped(sk.cat).id === sk.id;
    $('rvWear').hidden = on;
    $('rvWear').onclick = function () { w.eq[sk.cat] = sk.id; save(); fx('fence'); emit(); closeReveal(); };
    $('rvOk').onclick = closeReveal;
    (on ? $('rvOk') : $('rvWear')).focus();
  }
  // okienko wyniku zakrywa całą kartę sklepu, także gdy była przewinięta
  function lockScroll() { var c = $('shop').querySelector('.card'); c.scrollTop = 0; c.classList.add('rv'); }
  function closeReveal() { $('reveal').hidden = true; $('shop').querySelector('.card').classList.remove('rv'); render(); }

  function openShop() { load(); tab = 'shop'; render(); if (window.Woolly && Woolly.open) Woolly.open('shop'); else $('shop').hidden = false; }
  function closeShop() { $('reveal').hidden = true; $('shop').querySelector('.card').classList.remove('rv'); if (window.Woolly && Woolly.close) Woolly.close('shop'); else $('shop').hidden = true; }

  function init() {
    load(); paintCoins();
    $('shopBtn').onclick = openShop;
    $('shClose').onclick = closeShop;
    $('shop').addEventListener('click', function (e) { if (e.target === e.currentTarget && busy === false && $('reveal').hidden) closeShop(); });
    $('shTabShop').onclick = function () { tab = 'shop'; render(); };
    $('shTabMine').onclick = function () { tab = 'mine'; render(); };
  }

  return {
    init: init, textures: textures, preview: preview, coins: function () { load(); return w.coins; }, addCoins: addCoins, openShop: openShop,
    onChange: function (fn) { listeners.push(fn); }, list: ALL, CATS: CATS, RAR: RAR, PRICE: PRICE, BOX: BOX
  };
})();
