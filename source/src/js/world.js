/* Harmony Bay: the city. Ground, roads, walk-in buildings, park, traffic, sky, weather and the changes the years bring. */
(function (G) {
  'use strict';
  var T = G.THREE, D = G.LSData, W = G.LSWorld = {};
  var PI = Math.PI, TAU = PI * 2;
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var seed = 11;
  function R() { seed = (seed * 48271) % 2147483647; return seed / 2147483647; }
  function col(h) { return new T.Color(h).convertSRGBToLinear(); }

  /* ---------- painted textures ---------- */
  function canvas(w, h, draw) { var c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; }
  function tex(c, repeat) { var t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; if (repeat) { t.wrapS = t.wrapT = T.RepeatWrapping; } return t; }
  function noise(g, w, h, n, a) { for (var i = 0; i < n; i++) { var v = R() > .5 ? 255 : 0; g.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',' + (R() * a) + ')'; g.fillRect(R() * w, R() * h, 1 + R() * 2, 1 + R() * 2); } }
  var TX = {};
  function textures() {
    TX.grass = tex(canvas(256, 256, function (g) { g.fillStyle = '#76a84a'; g.fillRect(0, 0, 256, 256); for (var i = 0; i < 2600; i++) { g.fillStyle = ['#679a40', '#86b857', '#94c264', '#5f8f3c'][i % 4]; g.fillRect(R() * 256, R() * 256, 1.5, 3 + R() * 3); } }), true);
    TX.asphalt = tex(canvas(256, 256, function (g) { g.fillStyle = '#585b61'; g.fillRect(0, 0, 256, 256); noise(g, 256, 256, 3500, .16); }), true);
    TX.paver = tex(canvas(256, 256, function (g) { g.fillStyle = '#c9c2b6'; g.fillRect(0, 0, 256, 256); for (var y = 0; y < 8; y++) for (var x = 0; x < 8; x++) { g.fillStyle = 'hsl(35,14%,' + (68 + R() * 12) + '%)'; g.fillRect(x * 32 + 1, y * 32 + 1, 30, 30); } noise(g, 256, 256, 900, .12); }), true);
    TX.tile = tex(canvas(256, 256, function (g) { g.fillStyle = '#bfb9ae'; g.fillRect(0, 0, 256, 256); for (var y = 0; y < 4; y++) for (var x = 0; x < 4; x++) { g.fillStyle = 'hsl(40,18%,' + (84 + R() * 7) + '%)'; g.fillRect(x * 64 + 1, y * 64 + 1, 62, 62); } noise(g, 256, 256, 600, .06); }), true);
    TX.wood = tex(canvas(256, 256, function (g) { for (var i = 0; i < 8; i++) { g.fillStyle = 'hsl(28,45%,' + (44 + R() * 14) + '%)'; g.fillRect(0, i * 32, 256, 31); g.strokeStyle = 'rgba(60,30,10,.25)'; for (var j = 0; j < 6; j++) { g.beginPath(); var y = i * 32 + R() * 30; g.moveTo(0, y); g.bezierCurveTo(80, y + R() * 5 - 2, 170, y + R() * 5 - 2, 256, y); g.stroke(); } g.fillStyle = 'rgba(40,20,5,.35)'; g.fillRect((i * 97) % 256, i * 32, 2, 31); } }), true);
    TX.brick = tex(canvas(256, 256, function (g) { g.fillStyle = '#d8d0c4'; g.fillRect(0, 0, 256, 256); for (var y = 0; y < 16; y++) for (var x = -1; x < 8; x++) { g.fillStyle = 'hsl(' + (12 + R() * 10) + ',' + (42 + R() * 12) + '%,' + (50 + R() * 14) + '%)'; g.fillRect(x * 34 + (y % 2) * 17, y * 16 + 1, 31, 13); } }), true);
    TX.plaster = tex(canvas(256, 256, function (g) { g.fillStyle = '#f4f2ee'; g.fillRect(0, 0, 256, 256); noise(g, 256, 256, 2600, .07); }), true);
    TX.roof = tex(canvas(128, 128, function (g) { g.fillStyle = '#a3452f'; g.fillRect(0, 0, 128, 128); for (var y = 0; y < 8; y++) for (var x = -1; x < 8; x++) { g.fillStyle = 'hsl(12,55%,' + (38 + R() * 12) + '%)'; g.beginPath(); g.arc(x * 18 + (y % 2) * 9 + 9, y * 16, 9.5, 0, PI); g.fill(); g.fillRect(x * 18 + (y % 2) * 9, y * 16 - 8, 17, 8); } }), true);
    /* one window bay, 3 m wide and 3.2 m tall, and the matching night glow */
    var bay = function (frame, glass) { return canvas(128, 128, function (g) { g.fillStyle = frame; g.fillRect(0, 0, 128, 128); var gr = g.createLinearGradient(0, 20, 128, 108); gr.addColorStop(0, glass[0]); gr.addColorStop(.55, glass[1]); gr.addColorStop(1, glass[0]); g.fillStyle = gr; g.fillRect(16, 24, 96, 76); g.fillStyle = frame; g.fillRect(62, 24, 4, 76); g.fillRect(16, 56, 96, 3); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(14, 100, 100, 6); g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(0, 122, 128, 6); }); };
    TX.win = tex(bay('#efece6', ['#7fa9c9', '#cfe6f5']), true);
    TX.winBrick = tex(bay('#c98a68', ['#6d93b0', '#c3dbe8']), true);
    TX.winGlass = tex(bay('#8fa6b8', ['#5e8fb8', '#bfe0f4']), true);
    var lit = function () { var c = canvas(512, 512, function (g) { g.fillStyle = '#000'; g.fillRect(0, 0, 512, 512); for (var y = 0; y < 4; y++) for (var x = 0; x < 4; x++) if (R() < .55) { g.fillStyle = ['#ffd58a', '#ffe9bd', '#cfe4ff', '#ffc46b'][(R() * 4) | 0]; g.fillRect(x * 128 + 16, y * 128 + 24, 46, 76); g.fillRect(x * 128 + 66, y * 128 + 24, 46, 76); } }); var t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(.25, .25); return t; };
    TX.lit = lit();
  }

  /* ---------- materials ---------- */
  var MC = {};
  function std(color, o) {
    var key = color + JSON.stringify(o || {}, function (k, v) { return v && v.isTexture ? v.uuid : v; });
    if (MC[key]) return MC[key];
    var p = Object.assign({ color: col(color), roughness: .85, metalness: 0 }, o || {});
    return (MC[key] = new T.MeshStandardMaterial(p));
  }
  W.std = std;
  var winMats = [];
  function winMat(map, tint, glow) { var m = new T.MeshStandardMaterial({ map: map, color: col(tint || '#ffffff'), roughness: .4, metalness: .12, emissive: new T.Color(1, 1, 1), emissiveMap: TX.lit, emissiveIntensity: 0 }); m.userData.glow = glow || 1; winMats.push(m); return m; }

  /* ---------- geometry, merged by material ---------- */
  function Batch() { this.m = new Map(); }
  Batch.prototype.add = function (geo, mat) { var l = this.m.get(mat); if (!l) this.m.set(mat, l = []); l.push(geo.index ? geo.toNonIndexed() : geo); };
  /* box by its size and the centre of its base; uv in metres/scale so textures keep their size */
  Batch.prototype.box = function (mat, w, h, d, x, y, z, o) {
    o = o || {};
    var g = new T.BoxGeometry(w, h, d), uv = g.attributes.uv, su = o.su || 2, sv = o.sv || su;
    var dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (var f = 0; f < 6; f++) for (var i = 0; i < 4; i++) { var k = f * 4 + i; uv.setXY(k, uv.getX(k) * dims[f][0] / su, uv.getY(k) * dims[f][1] / sv); }
    if (o.rx) g.rotateX(o.rx); if (o.ry) g.rotateY(o.ry); if (o.rz) g.rotateZ(o.rz);
    g.translate(x, y + h / 2, z); this.add(g, mat); return this;
  };
  Batch.prototype.cyl = function (mat, rt, rb, h, x, y, z, seg) { var g = new T.CylinderGeometry(rt, rb, h, seg || 12); g.translate(x, y + h / 2, z); this.add(g, mat); return this; };
  Batch.prototype.ball = function (mat, r, x, y, z, sy) { var g = new T.SphereGeometry(r, 10, 8); if (sy) g.scale(1, sy, 1); g.translate(x, y, z); this.add(g, mat); return this; };
  function merge(list) {
    var n = 0; list.forEach(function (g) { n += g.attributes.position.count; });
    var p = new Float32Array(n * 3), nr = new Float32Array(n * 3), uv = new Float32Array(n * 2), o = 0;
    list.forEach(function (g) { p.set(g.attributes.position.array, o * 3); nr.set(g.attributes.normal.array, o * 3); if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2); o += g.attributes.position.count; g.dispose(); });
    var out = new T.BufferGeometry(); out.setAttribute('position', new T.BufferAttribute(p, 3)); out.setAttribute('normal', new T.BufferAttribute(nr, 3)); out.setAttribute('uv', new T.BufferAttribute(uv, 2));
    out.computeBoundingSphere(); return out;
  }
  Batch.prototype.build = function (parent, o) {
    o = o || {};
    this.m.forEach(function (list, mat) { var mesh = new T.Mesh(merge(list), mat); mesh.castShadow = o.cast !== false && !mat.transparent; mesh.receiveShadow = true; parent.add(mesh); });
    this.m.clear(); return parent;
  };
  W.Batch = Batch;

  function signTexture(text, bg, fg) {
    var i = text.indexOf('|'), zh = i < 0 ? text : text.slice(0, i), en = i < 0 ? '' : text.slice(i + 1);
    return tex(canvas(512, 144, function (g) {
      g.fillStyle = bg || '#ffffff'; g.fillRect(0, 0, 512, 144); g.strokeStyle = fg || '#1c3557'; g.lineWidth = 6; g.strokeRect(5, 5, 502, 134);
      g.fillStyle = fg || '#1c3557'; g.textAlign = 'center'; g.textBaseline = 'middle';
      var fit = function (s, size, y, weight) { g.font = weight + ' ' + size + 'px system-ui,"Noto Sans CJK SC",sans-serif'; while (g.measureText(s).width > 480 && size > 14) { size -= 2; g.font = weight + ' ' + size + 'px system-ui,"Noto Sans CJK SC",sans-serif'; } g.fillText(s, 256, y); };
      if (en) { fit(zh, 64, 56, '700'); fit(en, 30, 113, '600'); } else fit(zh, 64, 72, '700');
    }));
  }
  function sign(text, w, bg, fg) { var m = new T.Mesh(new T.PlaneGeometry(w, w * 144 / 512), new T.MeshBasicMaterial({ map: signTexture(text, bg, fg), toneMapped: false })); return m; }
  W.sign = sign;

  /* ---------- cars ---------- */
  W.makeCar = function (style, color) {
    var g = new T.Group(), body = new Batch(), paint = new T.MeshStandardMaterial({ color: col(color), roughness: .28, metalness: .45 });
    var glass = std('#22384a', { roughness: .08, metalness: .6 }), tyre = std('#16161a', { roughness: .9 }), rim = std('#c9ccd2', { roughness: .3, metalness: .8 });
    var lamp = std('#fff6d5', { emissive: col('#fff1b8'), emissiveIntensity: .5 }), tail = std('#d0231a', { emissive: col('#a01008'), emissiveIntensity: .7 });
    var wheels = [];
    function wheel(x, z, r, w) { var wg = new T.Group(); var t = new T.Mesh(new T.CylinderGeometry(r, r, w, 16), tyre); t.rotation.z = PI / 2; var h = new T.Mesh(new T.CylinderGeometry(r * .55, r * .55, w + .02, 8), rim); h.rotation.z = PI / 2; wg.add(t, h); wg.position.set(x, r, z); g.add(wg); wheels.push(wg); }
    function prism(mat, pts, width) { var s = new T.Shape(); s.moveTo(pts[0][0], pts[0][1]); for (var i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]); var eg = new T.ExtrudeGeometry(s, { depth: width - .12, bevelEnabled: true, bevelSize: .06, bevelThickness: .06, bevelSegments: 2 }); eg.rotateY(-PI / 2); eg.translate((width - .12) / 2, 0, 0); body.add(eg, mat); }
    if (style === 'moto') {
      body.box(paint, .3, .3, .9, 0, .5, 0).box(tyre, .26, .1, .6, 0, .82, -.2).box(paint, .34, .42, .25, 0, .55, .52).cyl(rim, .03, .03, .5, 0, .8, .58, 6).box(rim, .6, .05, .06, 0, 1.28, .56).box(lamp, .16, .14, .05, 0, .98, .66).box(tail, .14, .08, .05, 0, .72, -.62);
      wheel(0, .72, .32, .12); wheel(0, -.66, .32, .14);
    } else {
      var L = { hatch: 3.7, sedan: 4.5, suv: 4.6, sport: 4.4, bus: 9 }[style] || 4.2, Wd = style === 'bus' ? 2.5 : 1.8, h = L / 2;
      var low = style === 'sport' ? .72 : style === 'suv' ? 1.05 : .9;
      if (style === 'bus') { prism(paint, [[-h, .45], [h, .45], [h, 2.9], [-h, 2.9]], Wd); body.box(glass, Wd + .02, .9, L - 1.2, 0, 1.6, 0); }
      else {
        prism(paint, [[-h, .34], [h, .34], [h, low - .2], [h - .25, low - .04], [h - 1.15, low + .02], [-h + .5, low + .04], [-h, low - .1]], Wd);
        var roof = style === 'sport' ? 1.16 : style === 'suv' ? 1.82 : 1.5;
        var front = h - (style === 'sport' ? 1.7 : 1.2), back = style === 'sedan' || style === 'sport' ? -h + 1.05 : -h + .15;
        prism(glass, [[back, low], [front, low], [front - .6, roof - .06], [back + (style === 'sedan' || style === 'sport' ? .5 : .12), roof - .06]], Wd - .14);
        body.box(paint, Wd - .1, .08, (front - .65) - (back + (style === 'sedan' || style === 'sport' ? .5 : .12)), 0, roof - .08, ((front - .65) + (back + (style === 'sedan' || style === 'sport' ? .5 : .12))) / 2);
      }
      [-1, 1].forEach(function (s) { body.box(lamp, .34, .14, .08, s * (Wd / 2 - .32), low - .34, h + .03).box(tail, .34, .12, .08, s * (Wd / 2 - .32), low - .28, -h - .03); });
      body.box(tyre, Wd + .04, .16, L * .5, 0, .3, 0);
      var wr = style === 'suv' ? .42 : style === 'bus' ? .5 : .36;
      [-1, 1].forEach(function (s) { wheel(s * (Wd / 2 - .06), h * .64, wr, .26); wheel(s * (Wd / 2 - .06), -h * .64, wr, .26); });
    }
    body.build(g);
    g.userData = { wheels: wheels, roll: function (d) { for (var i = 0; i < wheels.length; i++) wheels[i].rotation.x += d / .36; } };
    return g;
  };

  /* ---------- the city ---------- */
  var LAYOUT = {
    school: { x: -68, z: -52, w: 26, d: 18, face: 's', floors: 3, wall: '#f3d38a', win: 'winBrick', sign: ['#1d5c8a', '#ffffff'] },
    restaurant: { x: -46, z: -50, w: 12, d: 14, face: 's', floors: 2, wall: '#e8a07a', win: 'winBrick', sign: ['#a3231c', '#fff4d6'] },
    mall: { x: 0, z: -56, w: 40, d: 22, face: 's', floors: 4, wall: '#eef2f6', win: 'winGlass', sign: ['#6a2a8c', '#ffffff'] },
    uni: { x: 52, z: -52, w: 24, d: 18, face: 's', floors: 4, wall: '#d9a98a', win: 'winBrick', sign: ['#173f2f', '#f5e6b3'] },
    airport: { x: 77, z: -52, w: 18, d: 14, face: 's', floors: 1, wall: '#dbe8f4', win: 'winGlass', sign: ['#0f5fa8', '#ffffff'] },
    home: { x: -52, z: 0, w: 16, d: 15, face: 'e', floors: 2, wall: '#f4e3c8', win: 'win', sign: ['#fff7e8', '#8a4a1c'] },
    office: { x: 53, z: -11, w: 20, d: 18, face: 'w', floors: 12, wall: '#c9d8e6', win: 'winGlass', sign: ['#12324f', '#ffffff'] },
    realty: { x: 50, z: 14, w: 14, d: 12, face: 'w', floors: 3, wall: '#e9e1f2', win: 'win', sign: ['#0d6b63', '#ffffff'] },
    cars: { x: -74, z: 52, w: 22, d: 18, face: 'n', floors: 1, wall: '#e6e8ec', win: 'winGlass', sign: ['#20242c', '#ffd257'] },
    bank: { x: -49, z: 50, w: 18, d: 15, face: 'n', floors: 5, wall: '#e8e2d2', win: 'win', sign: ['#0b3d2e', '#e9d58a'] },
    hospital: { x: 0, z: 56, w: 36, d: 20, face: 'n', floors: 6, wall: '#f4f7f9', win: 'win', sign: ['#ffffff', '#c8201c'] },
    biz: { x: 55, z: 50, w: 28, d: 14, face: 'n', floors: 3, wall: '#f0d9b5', win: 'winBrick', sign: ['#8a3d12', '#fff1d8'] },
    hall: { x: 80, z: 52, w: 17, d: 16, face: 'n', floors: 2, wall: '#cfe3d0', win: 'win', sign: ['#2b5a34', '#ffffff'] }
  };
  var YAW = { s: 0, e: PI / 2, n: PI, w: -PI / 2 };

  W.create = function (scene) {
    textures();
    var world = { places: {}, colliders: [], spots: [], updates: [], lights: [], year: 2027, anchors: {} };
    var root = world.root = new T.Group(); scene.add(root);
    ground(world, root); buildings(world, root); park(world, root); street(world, root);
    traffic(world, root); sky(world, scene);
    world.evo = new T.Group(); root.add(world.evo);
    return world;
  };

  function ground(world, root) {
    var flat = new Batch();
    var grass = std('#ffffff', { map: TX.grass, roughness: 1 });
    var plane = new T.Mesh(new T.PlaneGeometry(600, 600), grass); TX.grass.repeat.set(1, 1);
    var uv = plane.geometry.attributes.uv; for (var i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 120, uv.getY(i) * 120);
    plane.rotation.x = -PI / 2; plane.position.y = -.06; plane.receiveShadow = true; root.add(plane);
    var road = std('#ffffff', { map: TX.asphalt, roughness: .92 }), pave = std('#ffffff', { map: TX.paver, roughness: .9 }), white = std('#eef0f2', { roughness: .7 }), yellow = std('#f4c430', { roughness: .7 });
    world.roadMat = road;
    [-32, 32].forEach(function (c) {
      flat.box(road, 9, .02, 200, c, -.02, 0, { su: 4 }); flat.box(road, 200, .022, 9, 0, -.022, c, { su: 4 });
      for (var z = -96; z < 96; z += 5) {
        if (Math.abs(Math.abs(z + 1.2) - 32) < 8) continue;
        flat.box(white, .16, .008, 2.4, c, .002, z + 1.2); flat.box(white, 2.4, .008, .16, z + 1.2, .002, c);
      }
    });
    [-32, 32].forEach(function (c) {
      [-6, 6].forEach(function (o) {
        [[-100, -39.5], [-24.5, 24.5], [39.5, 100]].forEach(function (s) {
          flat.box(pave, 3, .1, s[1] - s[0], c + o, -.04, (s[0] + s[1]) / 2, { su: 3 });
          flat.box(pave, s[1] - s[0], .102, 3, (s[0] + s[1]) / 2, -.042, c + o, { su: 3 });
        });
        [-6, 6].forEach(function (p) { flat.box(pave, 3, .104, 3, c + o, -.044, (c < 0 ? -32 : 32) + p, { su: 3 }); });
      });
    });
    /* zebra crossings and yellow boxes at the four junctions */
    [-32, 32].forEach(function (x) {
      [-32, 32].forEach(function (z) {
        for (var k = -3.6; k <= 3.7; k += 1.2) { [-6, 6].forEach(function (o) { flat.box(white, .55, .008, 2.6, x + k, .004, z + o); flat.box(white, 2.6, .008, .55, x + o, .004, z + k); }); }
        [-4.3, 4.3].forEach(function (o) { flat.box(yellow, 8.6, .006, .14, x, .002, z + o); flat.box(yellow, .14, .006, 8.6, x + o, .002, z); });
      });
    });
    flat.build(root, { cast: false });
  }

  /* one walk-in building: low walls stay, high walls and everything above vanish when you step inside */
  function buildings(world, root) {
    Object.keys(LAYOUT).forEach(function (id) {
      var L = LAYOUT[id];
      var g = new T.Group(); g.position.set(L.x, 0, L.z); g.rotation.y = YAW[L.face]; root.add(g);
      var side = L.face === 'e' || L.face === 'w';
      var w = side ? L.d : L.w, d = side ? L.w : L.d;           /* in the building's own frame the door is on +z */
      var P = world.places[id] = { id: id, L: L, x: L.x, z: L.z, hx: L.w / 2, hz: L.d / 2, w: w, d: d, group: g };
      P.toWorld = function (lx, lz) { var a = g.rotation.y, c = Math.cos(a), s = Math.sin(a); return [L.x + lx * c + lz * s, L.z - lx * s + lz * c]; };
      P.door = P.toWorld(0, d / 2 + 1.6); P.inside = P.toWorld(0, d / 2 - 3.2); P.yaw = L.face === 's' ? 0 : L.face === 'e' ? PI / 2 : L.face === 'n' ? PI : -PI / 2;
      shell(world, P);
      interior(world, P);
    });
  }
  function solid(world, P, lx, lz, w, d, tag) {
    var a = P.toWorld(lx - w / 2, lz - d / 2), b = P.toWorld(lx + w / 2, lz + d / 2);
    var box = { x0: Math.min(a[0], b[0]), x1: Math.max(a[0], b[0]), z0: Math.min(a[1], b[1]), z1: Math.max(a[1], b[1]), tag: tag };
    world.colliders.push(box); return box;
  }
  W.solid = solid;

  function shell(world, P) {
    var id = P.id, L = P.L, w = P.w, d = P.d, g = P.group;
    var wall = std(L.wall, { map: TX.plaster }), trim = std('#8d8a86'), dark = std('#3b4250'), glass = std('#bfe4f7', { transparent: true, opacity: .28, roughness: .06, metalness: .3, depthWrite: false });
    var floorMat = (id === 'home' || id === 'hall' || id === 'restaurant' || id === 'school') ? std('#ffffff', { map: TX.wood, roughness: .55 }) : std('#ffffff', { map: TX.tile, roughness: .35, metalness: .05 });
    var low = new Batch(), high = new Batch(), top = new Batch(), ceil = new Batch(), fl = new Batch();
    var H = id === 'airport' || id === 'cars' ? 4.6 : 3.4, t = .25, door = id === 'mall' || id === 'cars' || id === 'airport' ? 5 : 3, hw = w / 2, hd = d / 2;
    P.H = H; P.door_w = door;
    fl.box(floorMat, w - .1, .06, d - .1, 0, -.02, 0, { su: 2 });
    fl.box(std('#b8b2a8'), door + 1, .05, 1.2, 0, -.01, hd + .6);
    function wallPiece(len, cx, cz, along, windows) {
      var ww = along ? len : t, dd = along ? t : len;
      low.box(wall, ww, 1.1, dd, cx, 0, cz, { su: 3 });
      low.box(trim, ww + .06, .14, dd + .06, cx, 0, cz);
      if (!windows) { high.box(wall, ww, H - 1.1, dd, cx, 1.1, cz, { su: 3 }); return; }
      var n = Math.max(1, Math.round(len / 3)), step = len / n;
      for (var i = 0; i <= n; i++) { var p = -len / 2 + i * step; var pw = i === 0 || i === n ? .4 : .5; var off = i === 0 ? pw / 2 : i === n ? -pw / 2 : 0; high.box(wall, along ? pw : t, 1.6, along ? t : pw, cx + (along ? p + off : 0), 1.1, cz + (along ? 0 : p + off), { su: 3 }); }
      high.box(wall, ww, H - 2.7, dd, cx, 2.7, cz, { su: 3 });
      high.box(glass, along ? len : .04, 1.6, along ? .04 : len, cx, 1.1, cz);
    }
    wallPiece(w, 0, -hd + t / 2, true, id !== 'bank');
    wallPiece(d - 2 * t, -hw + t / 2, 0, false, true);
    wallPiece(d - 2 * t, hw - t / 2, 0, false, true);
    var seg = (w - door) / 2;
    wallPiece(seg, -(door / 2 + seg / 2), hd - t / 2, true, true);
    wallPiece(seg, door / 2 + seg / 2, hd - t / 2, true, true);
    high.box(wall, door, H - 2.6, t, 0, 2.6, hd - t / 2, { su: 3 });
    [-1, 1].forEach(function (s) { low.box(dark, .12, 2.6, .34, s * door / 2, 0, hd - t / 2); });
    high.box(dark, door, .14, .34, 0, 2.55, hd - t / 2);
    solid(world, P, 0, -hd + t / 2, w, t); solid(world, P, -hw + t / 2, 0, t, d); solid(world, P, hw - t / 2, 0, t, d);
    solid(world, P, -(door / 2 + seg / 2), hd - t / 2, seg, t); solid(world, P, door / 2 + seg / 2, hd - t / 2, seg, t);
    /* ceiling with light panels, seen only in first person */
    ceil.box(std('#f2efe8', { emissive: col('#ffffff'), emissiveIntensity: .16 }), w - .2, .08, d - .2, 0, H - .06, 0);
    var panel = std('#ffffff', { emissive: col('#fff6dc'), emissiveIntensity: .9 });
    for (var x = -hw + 3; x < hw - 2; x += 4.5) for (var z = -hd + 3; z < hd - 2; z += 4.5) ceil.box(panel, 1.2, .03, .5, x, H - .09, z);
    /* door canopy and the name board */
    top.box(std(L.sign[0]), door + 2.4, .16, 1.8, 0, H - .2, hd + .8);
    var sw = Math.min(w * .62, 9), s = sign(D.places[id].n, sw, L.sign[0], L.sign[1]); s.position.set(0, H + .02 + sw * 144 / 512 / 2, hd + .14);
    P.sign = s;
    var roofG = new T.Group(); roofG.add(s);
    upper(P, top, H);
    P.low = new T.Group(); P.high = new T.Group(); P.top = roofG; P.ceil = new T.Group(); P.furn = new T.Group();
    g.add(P.low, P.high, P.top, P.ceil, P.furn);
    fl.build(g, { cast: false }); low.build(P.low); high.build(P.high); top.build(P.top); ceil.build(P.ceil, { cast: false });
    P.ceil.visible = false;
    P.setView = function (inside, first) { P.high.visible = !inside || first; P.top.visible = !inside; P.ceil.visible = inside && first; };
  }

  /* the floors above the walk-in storey */
  function upper(P, B, H) {
    var L = P.L, w = P.w, d = P.d, id = P.id;
    var floors = L.floors - 1;
    var cap = std('#9aa0a8'), wall = std(L.wall, { map: TX.plaster }), white = std('#f4f4f2');
    B.box(cap, w + .2, .25, d + .2, 0, H, 0);
    if (floors > 0 && id !== 'home') {
      var wm = winMat(TX[L.win], id === 'office' ? '#dbeaff' : '#ffffff');
      var fw = w - .3, fd = d - .3, fh = floors * 3.2, y = H + .25;
      var g = new T.BoxGeometry(fw, fh, fd), uv = g.attributes.uv, dims = [fd, fd, fw, fw, fw, fw];
      for (var f = 0; f < 6; f++) for (var i = 0; i < 4; i++) { var k = f * 4 + i; uv.setXY(k, uv.getX(k) * Math.max(1, Math.round(dims[f] / 3)), uv.getY(k) * (f === 2 || f === 3 ? 0 : floors)); }
      g.translate(0, y + fh / 2, 0); B.add(g, wm);
      for (var j = 1; j <= floors; j++) B.box(white, w + .05, .14, d + .05, 0, y + j * 3.2 - .14, 0);
      var top = y + fh;
      B.box(wall, w, .7, .25, 0, top, d / 2 - .12).box(wall, w, .7, .25, 0, top, -d / 2 + .12).box(wall, .25, .7, d, w / 2 - .12, top, 0).box(wall, .25, .7, d, -w / 2 + .12, top, 0);
      B.box(cap, 3, 1.4, 3, -w / 4, top, -d / 4);
      B.cyl(white, 1, 1, 1.6, w / 4, top, -d / 4, 12);
      if (id === 'hospital') { var red = std('#d8231c', { emissive: col('#90100a'), emissiveIntensity: .5 }); B.box(red, .7, 2.6, .2, 0, H + 6, d / 2 + .02).box(red, 2.6, .7, .22, 0, H + 6.95, d / 2 + .02); }
      if (id === 'office') B.cyl(std('#cfd6de', { metalness: .8, roughness: .3 }), .08, .3, 8, 0, top, 0, 8);
      if (id === 'uni') { B.box(wall, 4, 7, 4, 0, top, 0); var cone = new T.ConeGeometry(3.3, 3, 4); cone.rotateY(PI / 4); cone.translate(0, top + 8.5, 0); B.add(cone, std('#2f6a58')); B.ball(std('#f8f4e2', { emissive: col('#fff0b0'), emissiveIntensity: .25 }), 1.1, 0, top + 5, 2.05, 1); }
    } else if (id !== 'home') {
      B.box(std(L.sign[0]), w + .5, .5, d + .5, 0, H + .25, 0);
    }
    if (id === 'school') { var red2 = std('#c8332a'); B.cyl(white, .07, .07, 9, w / 2 - 1, H, d / 2 - 1, 6); B.box(red2, 1.8, .9, .05, w / 2 - .08, H + 8.1, d / 2 - 1); }
  }

  /* ---------- furniture pieces (building frame) ---------- */
  var F = {};
  F.table = function (B, x, z, w, d, mat) { B.box(mat || std('#b07a45', { map: TX.wood }), w, .08, d, x, .72, z); [-1, 1].forEach(function (a) { [-1, 1].forEach(function (b) { B.box(std('#4a4d55'), .07, .72, .07, x + a * (w / 2 - .1), 0, z + b * (d / 2 - .1)); }); }); };
  F.chair = function (B, x, z, face, color) { var m = std(color || '#3d6ea8'); B.box(m, .48, .08, .48, x, .42, z); B.box(m, .48, .55, .07, x, .48, z - face * .22); B.box(std('#55585f'), .4, .42, .4, x, 0, z); };
  F.counter = function (B, x, z, w, top, body) { B.box(std(body || '#6b7689'), w, 1, .7, x, 0, z); B.box(std(top || '#f1ede4', { roughness: .25 }), w + .2, .08, .85, x, 1, z); };
  F.shelf = function (B, x, z, w, colors, h) { h = h || 1.9; B.box(std('#e9e6df'), w, h, .08, x, 0, z - .24); [-1, 1].forEach(function (s) { B.box(std('#cfcac0'), .08, h, .55, x + s * w / 2, 0, z); }); for (var y = .25; y < h - .2; y += .5) { B.box(std('#cfcac0'), w, .05, .55, x, y, z); for (var px = -w / 2 + .2; px < w / 2 - .15; px += .24) { var hh = .18 + R() * .2; B.box(std(colors[(R() * colors.length) | 0]), .18, hh, .2, x + px, y + .05, z + .02); } } };
  F.sofa = function (B, x, z, w, color) { var m = std(color || '#2f7f78', { roughness: .95 }); B.box(m, w, .32, .9, x, .12, z); B.box(m, w, .55, .24, x, .44, z - .36); [-1, 1].forEach(function (s) { B.box(m, .22, .3, .9, x + s * (w / 2 - .11), .4, z); }); B.box(std('#f2c14e'), .42, .34, .12, x - w / 4, .46, z - .18, { rx: -.2 }); };
  F.plant = function (B, x, z, s) { s = s || 1; B.cyl(std('#c56b45'), .24 * s, .18 * s, .42 * s, x, 0, z, 10); var leaf = std('#3f8a44'); B.ball(leaf, .34 * s, x, .72 * s, z, 1.2); B.ball(std('#57a14d'), .22 * s, x + .16 * s, .95 * s, z + .08 * s); };
  F.bed = function (B, x, z, color) { B.box(std('#7a4d2b', { map: TX.wood }), 1.7, .32, 2.2, x, 0, z); B.box(std('#f7f5f0'), 1.6, .2, 2.05, x, .32, z); B.box(std(color || '#5d86b8', { roughness: 1 }), 1.66, .08, 1.35, x, .5, z + .36); B.box(std('#ffffff'), .6, .12, .4, x - .38, .52, z - .76); B.box(std('#ffffff'), .6, .12, .4, x + .38, .52, z - .76); B.box(std('#7a4d2b'), 1.75, .9, .1, x, 0, z - 1.12); };

  function keeper(world, P, lx, lz, o) { var p = P.toWorld(lx, lz); (world.staff = world.staff || []).push({ x: p[0], z: p[1], face: P.yaw + (o.turn || 0), place: P.id, o: o }); }
  function spot(world, P, lx, lz, o) { var p = P.toWorld(lx, lz); world.spots.push(Object.assign({ x: p[0], z: p[1], place: P.id, r: 1.8 }, o || {})); }

  function interior(world, P) {
    var id = P.id, w = P.w, d = P.d, hw = w / 2, hd = d / 2, B = new Batch(), extra = P.furn;
    var sol = function (x, z, sw, sd) { solid(world, P, x, z, sw, sd); };
    var board = function (text, bw, x, y, z, bg, fg) { var s = sign(text, bw, bg, fg); s.position.set(x, y, z); extra.add(s); };
    var colors = ['#e4572e', '#17bebb', '#ffc914', '#76b041', '#4d6cfa', '#e56399', '#ffffff'];
    if (id === 'school') {
      B.box(std('#20513f'), 7, 1.9, .1, 0, .9, -hd + .32); B.box(std('#b98a52'), 7.3, .1, .2, 0, .82, -hd + .34);
      board('天天向上|Learn something every day', 5, 0, 2.15, -hd + .4, '#20513f', '#eaf6ee');
      for (var r = 0; r < 3; r++) for (var c = -2; c <= 2; c++) { if (c === 0) continue; var x = c * 2.4, z = -hd + 5.4 + r * 2.3; F.table(B, x, z, 1.1, .7); F.chair(B, x, z + .65, 1, '#d9713b'); sol(x, z + .2, 1.1, 1.2); }
      F.table(B, -4, -hd + 2.3, 1.8, .8); sol(-4, -hd + 2.3, 1.8, .8);
      F.shelf(B, hw - 3, -hd + .7, 3, colors); sol(hw - 3, -hd + .7, 3, .6);
      B.ball(std('#c9a227', { metalness: .6 }), .2, -hw + 2, 1.15, -hd + 1); F.table(B, -hw + 2, -hd + 1, 1, .6);
      keeper(world, P, 1.4, -hd + 2, { seed: 4, female: true, name: '老师|Teacher' });
      spot(world, P, 0, -hd + 3.4);
    } else if (id === 'uni') {
      B.box(std('#f7f7f5'), 8, 2.1, .1, 0, .8, -hd + .32); board('湾区大学 · 科研创新|Bay University Research', 6.4, 0, 2.35, -hd + .42, '#ffffff', '#173f2f');
      for (var r2 = 0; r2 < 3; r2++) { var z2 = -hd + 5.6 + r2 * 2.2; [-4.5, 4.5].forEach(function (x2) { F.table(B, x2, z2, 5, .7, std('#8a5a35', { map: TX.wood })); for (var k = -2; k <= 2; k += 1.3) F.chair(B, x2 + k, z2 + .65, 1, '#33415c'); sol(x2, z2 + .2, 5, 1.1); }); }
      F.counter(B, -hw + 4, -hd + 2.4, 4, '#2b2f38', '#d7dbe0'); sol(-hw + 4, -hd + 2.4, 4.2, .9);
      ['#e4572e', '#17bebb', '#8a4fff', '#76b041'].forEach(function (c2, i) { B.cyl(std(c2, { transparent: true, opacity: .8, roughness: .1 }), .05, .14, .3, -hw + 2.6 + i * .8, 1.08, -hd + 2.4, 10); });
      keeper(world, P, 1.8, -hd + 2.2, { seed: 2, name: '教授|Professor' });
      spot(world, P, 0, -hd + 3.6);
    } else if (id === 'office') {
      for (var r3 = 0; r3 < 2; r3++) for (var c3 = -1; c3 <= 1; c3 += 2) for (var k3 = 0; k3 < 2; k3++) {
        var x3 = c3 * (3.2 + k3 * 3), z3 = -hd + 3 + r3 * 4;
        F.table(B, x3, z3, 1.6, .8, std('#e8e4da')); F.chair(B, x3, z3 + .75, 1, '#2b3340'); B.box(std('#14161c'), .72, .44, .04, x3, .98, z3 - .15); B.box(std('#3d7bd9', { emissive: col('#3d7bd9'), emissiveIntensity: .55 }), .66, .38, .01, x3, 1.01, z3 - .12); B.box(std('#14161c'), .08, .2, .08, x3, .8, z3 - .16); sol(x3, z3 + .25, 1.6, 1.3);
      }
      F.counter(B, -hw + 3.5, hd - 3, 3, '#ffffff', '#12324f'); sol(-hw + 3.5, hd - 3, 3.2, .9);
      F.table(B, hw - 4, hd - 4, 3.2, 1.6); [-1, 0, 1].forEach(function (k4) { F.chair(B, hw - 4 + k4, hd - 4 + 1.2, 1); F.chair(B, hw - 4 + k4, hd - 4 - 1.2, -1); }); sol(hw - 4, hd - 4, 3.2, 1.8);
      F.plant(B, -hw + 1, -hd + 1, 1.3); F.plant(B, hw - 1, -hd + 1, 1.3);
      board('招聘中 · 欢迎应征|We are hiring', 3.6, 0, 2.3, -hd + .4, '#fff7d6', '#7a4a00');
      keeper(world, P, -hw + 3.5, hd - 3.9, { seed: 6, female: true, name: '人事主任|HR officer' });
      keeper(world, P, 3.2, -hd + 3.75, { seed: 1, sit: true, turn: PI, name: '同事|Colleague' });
      spot(world, P, -hw + 3.5, hd - 1.8, { ids: ['jobs', 'quit'], label: '📄 招聘面试|📄 Jobs & interviews', r: 1.6 });
      spot(world, P, 0, -hd + 5);
    } else if (id === 'hospital') {
      F.counter(B, -hw + 5, hd - 4, 5, '#ffffff', '#2a9d8f'); sol(-hw + 5, hd - 4, 5.2, .9);
      for (var i = 0; i < 4; i++) { var bx = -hw + 4 + i * 4.2; if (bx > hw - 2) break; F.bed(B, bx, -hd + 2, '#8fd3c8'); sol(bx, -hd + 2, 1.7, 2.3); B.box(std('#bfe4de', { transparent: true, opacity: .75 }), .05, 1.9, 2, bx + 1.6, .4, -hd + 1.6); B.cyl(std('#c9ccd2'), .03, .03, 1.7, bx - 1.1, 0, -hd + 1.2, 6); B.box(std('#e8f6ff', { transparent: true, opacity: .85 }), .18, .28, .08, bx - 1.1, 1.55, -hd + 1.2); }
      for (var s = 0; s < 5; s++) { F.chair(B, hw - 3 - s * .9, hd - 3, -1, '#2a9d8f'); } sol(hw - 4.8, hd - 3, 4.4, .6);
      board('挂号 · 药房|Registration & pharmacy', 4, -hw + 5, 2.2, hd - 4.4, '#ffffff', '#c8201c');
      F.shelf(B, hw - 3, 0, 3, ['#ffffff', '#d8231c', '#2a9d8f']); sol(hw - 3, 0, 3, .6); F.plant(B, hw - 1, hd - 1.2);
      keeper(world, P, -hw + 5, hd - 5, { seed: 3, female: true, name: '护士|Nurse' });
      keeper(world, P, 0, -hd + 4.2, { seed: 5, name: '医生|Doctor' });
      spot(world, P, -2, 0);
    } else if (id === 'bank') {
      F.counter(B, 0, -hd + 3, w - 5, '#e9d58a', '#0b3d2e'); sol(0, -hd + 3, w - 4.8, .9);
      B.box(std('#bfe4f7', { transparent: true, opacity: .25 }), w - 5, .9, .04, 0, 1.08, -hd + 3.3);
      [-4, 0, 4].forEach(function (x4) { B.box(std('#14161c'), .5, .34, .05, x4, 1.12, -hd + 2.9); });
      B.cyl(std('#aeb4bd', { metalness: .85, roughness: .3 }), 1.3, 1.3, .2, hw - 2.6, 0, -hd + .5, 24);
      var vd = new T.CylinderGeometry(1.25, 1.25, .22, 28); vd.rotateX(PI / 2); vd.translate(hw - 2.6, 1.55, -hd + .42); B.add(vd, std('#aeb4bd', { metalness: .85, roughness: .3 }));
      [-1.6, 0, 1.6].forEach(function (x5) { B.cyl(std('#c9a227', { metalness: .7, roughness: .3 }), .05, .08, 1, x5, 0, 1.4, 8); B.ball(std('#c9a227', { metalness: .7 }), .09, x5, 1.04, 1.4); });
      B.box(std('#a3231c'), 3.2, .06, .04, 0, .94, 1.4);
      [-1.4, 0].forEach(function (k5) { B.box(std('#12324f'), .9, 1.7, .6, -hw + .9, 0, k5 + 1.6); B.box(std('#7ee0c0', { emissive: col('#2aa882'), emissiveIntensity: .6 }), .02, .4, .42, -hw + 1.36, 1.05, k5 + 1.6); sol(-hw + .9, k5 + 1.6, .9, .6); });
      board('储蓄 · 投资 · 贷款 · 保险|Save · Invest · Borrow · Insure', 6, 0, 2.45, -hd + .4, '#0b3d2e', '#e9d58a');
      keeper(world, P, -3, -hd + 2.1, { seed: 2, female: true, name: '理财顾问|Banker' });
      spot(world, P, 0, -hd + 4.3);
    } else if (id === 'mall') {
      [-13, -9].forEach(function (x6) { [-5, -1, 3].forEach(function (z6) { F.shelf(B, x6, z6, 3, colors, 1.5); sol(x6, z6, 3, .6); }); });
      board('超级市场|Supermarket', 4, -11, 2.6, -hd + .42, '#2f8f4e', '#ffffff'); board('家具电器|Home & appliances', 4, 11, 2.6, -hd + .42, '#2457a8', '#ffffff'); board('时装 · 电影院|Fashion · Cinema', 4.4, 0, 2.6, -hd + .42, '#8c2a6a', '#ffffff');
      F.sofa(B, 11, -hd + 2.2, 2.6, '#c8553d'); sol(11, -hd + 2.2, 2.6, 1);
      F.bed(B, 15.5, -hd + 2.6); sol(15.5, -hd + 2.6, 1.7, 2.3);
      B.box(std('#14161c'), 2.2, 1.25, .08, 8, .8, -hd + 2); B.box(std('#3d7bd9', { emissive: col('#3d7bd9'), emissiveIntensity: .45 }), 2.05, 1.1, .02, 8, .875, -hd + 2.05); F.table(B, 8, -hd + 2, 1.8, .5); sol(8, -hd + 2, 2.2, .6);
      for (var i2 = 0; i2 < 3; i2++) { var cx = -3 + i2 * 3; B.cyl(std('#55585f'), .03, .03, 1.5, cx - .9, 0, -4, 6); B.cyl(std('#55585f'), .03, .03, 1.5, cx + .9, 0, -4, 6); B.box(std('#c9ccd2'), 1.9, .04, .04, cx, 1.5, -4); for (var k6 = -.75; k6 <= .76; k6 += .25) B.box(std(colors[(R() * 6) | 0]), .08, .8, .5, cx + k6, .68, -4); sol(cx, -4, 2, .6); }
      F.counter(B, 7, 4, 3, '#ffffff', '#6a2a8c'); sol(7, 4, 3.2, .9);
      F.plant(B, -4, hd - 2, 1.6); F.plant(B, 4, hd - 2, 1.6);
      keeper(world, P, 7, 3.1, { seed: 3, female: true, name: '收银员|Cashier' });
      keeper(world, P, -5.5, -2, { seed: 4, name: '店员|Shop assistant' });
      spot(world, P, 0, 1, { r: 2.6 });
    } else if (id === 'restaurant') {
      F.counter(B, 0, -hd + 2.6, w - 3, '#d9dee4', '#a3231c'); sol(0, -hd + 2.6, w - 2.8, .9);
      B.box(std('#c9ccd2', { metalness: .7, roughness: .3 }), 3.4, .9, .8, -1.8, 0, -hd + .7); B.cyl(std('#2b2b30', { metalness: .6 }), .42, .28, .2, -2.4, .9, -hd + .7, 14); B.cyl(std('#c9ccd2', { metalness: .8 }), .3, .3, .42, -.9, .9, -hd + .7, 14);
      [[-3, 1], [3, 1], [-3, 4.2], [3, 4.2]].forEach(function (p) { B.cyl(std('#b07a45', { map: TX.wood }), .8, .8, .07, p[0], .72, p[1], 20); B.cyl(std('#55585f'), .08, .2, .72, p[0], 0, p[1], 8); [[0, 1.05, 1], [0, -1.05, -1]].forEach(function (q) { F.chair(B, p[0] + q[0], p[1] + q[1], q[2], '#a3231c'); }); B.cyl(std('#ffffff'), .16, .1, .08, p[0] + .2, .79, p[1], 12); B.cyl(std('#ffffff'), .16, .1, .08, p[0] - .25, .79, p[1] + .15, 12); sol(p[0], p[1], 1.6, 1.6); });
      [-3.5, 0, 3.5].forEach(function (x7) { B.cyl(std('#d8231c', { emissive: col('#c01a10'), emissiveIntensity: .6 }), .26, .26, .4, x7, 2.45, -hd + 3.3, 14); });
      board('招牌：海南鸡饭 · 椰浆饭 · 火锅|Chicken rice · Nasi lemak · Hotpot', 6, 0, 2.3, -hd + .42, '#fff4d6', '#a3231c');
      keeper(world, P, 1.6, -hd + 1.5, { seed: 1, name: '厨师|Chef' });
      spot(world, P, 0, -.6);
    } else if (id === 'hall') {
      [-5.5, 5.5].forEach(function (x8) { [-4, -1, 2].forEach(function (z8) { F.shelf(B, x8, z8, 3.4, ['#8a2f22', '#2f5d8a', '#3f7a4a', '#c99a3f', '#5a3f7a'], 2.1); sol(x8, z8, 3.4, .6); }); });
      F.table(B, 0, 1, 2.6, 1.2); [-.8, .8].forEach(function (k7) { F.chair(B, k7, 1.9, 1, '#3f7a4a'); F.chair(B, k7, .1, -1, '#3f7a4a'); }); sol(0, 1, 2.6, 1.2);
      B.box(std('#8a5a35', { map: TX.wood }), 8, .3, 2.4, 0, 0, -hd + 1.5);
      board('图书馆 · 课程 · 义工|Library · Classes · Volunteering', 5.6, 0, 2.3, -hd + .42, '#2b5a34', '#ffffff');
      keeper(world, P, 2.6, 3.4, { seed: 6, female: true, name: '图书管理员|Librarian' });
      spot(world, P, 0, 3);
    } else if (id === 'biz') {
      B.box(std('#8a5a35', { map: TX.wood }), w - 2, .1, .3, 0, 2.6, -hd + .4);
      F.counter(B, -hw + 3.5, 1.5, 3, '#ffffff', '#8a3d12'); sol(-hw + 3.5, 1.5, 3.2, .9);
      board('创业服务 · 商铺出租|Start-up desk · Shop lots', 4.6, -hw + 3.5, 2.2, -hd + .42, '#fff1d8', '#8a3d12');
      keeper(world, P, -hw + 3.5, .6, { seed: 5, name: '创业顾问|Business adviser' });
      spot(world, P, -hw + 3.5, 3);
      P.lots = [[-3.5, -1.8], [3.5, -1.8], [10.5, -1.8]];
    } else if (id === 'cars') {
      var shown = [['hatch', '#2f7bd8', -6, -3], ['sedan', '#e8e8ee', 0, -3], ['suv', '#35604a', 6, -3], ['sport', '#e0a012', -5, 3.6], ['moto', '#d8432f', 5.5, 3.6]];
      shown.forEach(function (c4) { B.cyl(std('#cfd3da', { metalness: .5, roughness: .25 }), 2.5, 2.6, .12, c4[2], 0, c4[3], 28); var m = W.makeCar(c4[0], c4[1]); m.position.set(c4[2], .12, c4[3]); m.rotation.y = c4[2] < 0 ? .7 : -.7; extra.add(m); sol(c4[2], c4[3], 3.2, 3); });
      F.counter(B, 8.5, hd - 3, 2.6, '#ffffff', '#20242c'); sol(8.5, hd - 3, 2.8, .9);
      board('试驾 · 分期付款|Test drive · Instalments', 5, 0, 3, -hd + .42, '#20242c', '#ffd257');
      keeper(world, P, 8.5, hd - 3.9, { seed: 2, name: '销售员|Car seller' });
      spot(world, P, 0, 1.4, { r: 2.4 });
    } else if (id === 'realty') {
      [[-3, -2], [2.6, -2]].forEach(function (p, i3) { F.table(B, p[0], p[1], 2.4, 1.4, std('#f1ede4')); B.box(std('#6fa552'), 2.1, .04, 1.1, p[0], .8, p[1]); for (var k8 = -.7; k8 <= .71; k8 += .7) { var hh = i3 ? .35 + R() * .5 : .25; B.box(std(colors[(R() * 6) | 0]), .4, hh, .4, p[0] + k8, .84, p[1]); if (!i3) { var roof = new T.ConeGeometry(.34, .22, 4); roof.rotateY(PI / 4); roof.translate(p[0] + k8, .84 + hh + .11, p[1]); B.add(roof, std('#a3452f')); } } sol(p[0], p[1], 2.4, 1.4); });
      F.counter(B, 3.2, 2.6, 2.4, '#ffffff', '#0d6b63'); sol(3.2, 2.6, 2.6, .9); F.plant(B, -hw + 1, hd - 1.2);
      board('租房 · 买房 · 估价|Rent · Buy · Value', 4.4, 0, 2.2, -hd + .42, '#0d6b63', '#ffffff');
      keeper(world, P, 3.2, 1.7, { seed: 4, female: true, name: '房产经纪|Property agent' });
      spot(world, P, -.5, 1);
    } else if (id === 'airport') {
      [-4.5, 0, 4.5].forEach(function (x9) { F.counter(B, x9, -hd + 3, 2.6, '#ffffff', '#0f5fa8'); sol(x9, -hd + 3, 2.8, .9); B.box(std('#14161c'), 1.6, .5, .08, x9, 2.3, -hd + 3); });
      for (var s2 = -5; s2 <= 5; s2 += 1) F.chair(B, s2, 2.6, -1, '#0f5fa8'); sol(0, 2.6, 10.6, .6);
      board('出发 东京 · 巴黎 · 海岛|Departures: Tokyo · Paris · Islands', 8, 0, 3.6, -hd + .42, '#101820', '#ffd257');
      [[-7, '#d8432f'], [6.6, '#2f8f4e'], [5.8, '#2457a8']].forEach(function (l) { B.box(std(l[1], { roughness: .4 }), .5, .7, .3, l[0], 0, 1); });
      keeper(world, P, 0, -hd + 2.1, { seed: 5, female: true, name: '地勤|Ground staff' });
      spot(world, P, 0, -hd + 4.4);
    } else if (id === 'home') {
      /* fixed spots; the furniture itself depends on the home and what you bought (W.setHome) */
      spot(world, P, -4.9, -2.4, { ids: ['rest'], label: '🛏️ 休息|🛏️ Rest', r: 1.5 });
      spot(world, P, 4.6, -3.6, { ids: ['cook'], label: '🍳 厨房|🍳 Kitchen', r: 1.5 });
      spot(world, P, -4.6, 3.2, { ids: ['homework', 'hobby', 'piggy'], label: '📖 书桌|📖 Desk', r: 1.5 });
      spot(world, P, 2.4, 2.2, { ids: ['family', 'kids', 'decorate'], label: '🛋️ 客厅|🛋️ Living room', r: 1.6 });
    }
    B.build(extra);
  }

  /* ---------- home, which changes with where you live and what you own ---------- */
  W.setHome = function (world, homeId, owned) {
    var P = world.places.home, h = P.hz, hd = P.d / 2, hw = P.w / 2;
    var key = homeId + owned.join(',');
    if (P.key === key) return; P.key = key;
    if (P.dyn) { P.furn.remove(P.dyn.inner); P.top.remove(P.dyn.outer); [P.dyn.inner, P.dyn.outer].forEach(function (g) { g.traverse(function (o) { if (o.geometry) o.geometry.dispose(); }); }); }
    world.colliders = world.colliders.filter(function (c) { return c.tag !== 'homefurn'; });
    var inner = new T.Group(), outer = new T.Group(), B = new Batch(), U = new Batch();
    P.dyn = { inner: inner, outer: outer }; P.furn.add(inner); P.top.add(outer);
    var sol = function (x, z, w, d) { solid(world, P, x, z, w, d, 'homefurn'); };
    var has = function (f) { return owned.indexOf(f) >= 0; };
    var rank = { room: 0, parents: 2, studio: 1, flat: 2, condo_r: 3, terrace: 3, semid: 4, bungalow: 5 }[homeId];
    var accent = ['#8a8f99', '#4f8a8b', '#5d86b8', '#3f7a5a', '#7a5a8c', '#a8763a'][rank];
    /* bed, kitchen, desk, sofa: always there, nicer in better homes */
    F.bed(B, -4.9, -hd + 1.6, accent); sol(-4.9, -hd + 1.6, 1.8, 2.3);
    if (has('bed')) { B.box(std('#f2d8a0'), 1.68, .1, 1.3, -4.9, .56, -hd + 2); }
    F.counter(B, 4.4, -hd + .75, 4, '#2f333c', rank > 2 ? '#e8e2d6' : '#b9c0c8'); sol(4.4, -hd + .75, 4.2, .9);
    B.cyl(std('#14161c'), .2, .2, .05, 3.6, 1.08, -hd + .75, 14); B.cyl(std('#c9ccd2', { metalness: .8 }), .2, .16, .18, 3.6, 1.13, -hd + .75, 14); B.box(std('#c9ccd2', { metalness: .7 }), .7, .04, .5, 5.2, 1.08, -hd + .75);
    B.box(std(has('fridge') ? '#c9ccd2' : '#f4f4f2', { metalness: has('fridge') ? .7 : .1, roughness: .3 }), has('fridge') ? 1 : .75, has('fridge') ? 2.1 : 1.6, .75, hw - .9, 0, -hd + .75); sol(hw - .9, -hd + .75, 1, .8);
    F.table(B, -4.6, hd - 1.5, 1.5, .7); F.chair(B, -4.6, hd - 2.3, -1); sol(-4.6, hd - 1.5, 1.5, .8);
    B.box(std('#e4572e'), .22, .3, .05, -5.1, .8, hd - 1.4); B.box(std('#2f7bd8'), .22, .34, .05, -4.85, .8, hd - 1.4); B.ball(std('#f3a6b8'), .14, -4.1, .93, hd - 1.5);
    if (rank >= 1 || has('sofa')) { F.sofa(B, 3, .6, has('sofa') ? 2.8 : 2, has('sofa') ? '#c8553d' : accent); sol(3, .6, has('sofa') ? 2.8 : 2, 1); }
    else { F.chair(B, 3, .6, 1); }
    F.table(B, 3, 1.9, 1.2, .6); sol(3, 1.9, 1.2, .6);
    var tvw = has('tv') ? 2.1 : 1; B.box(std('#3b2c20', { map: TX.wood }), tvw + .4, .45, .45, 3, 0, hd - 1.1); B.box(std('#101217'), tvw, tvw * .58, .06, 3, .55, hd - 1.1); B.box(std('#5a8fe0', { emissive: col('#4a7fd0'), emissiveIntensity: .5 }), tvw - .1, tvw * .58 - .1, .01, 3, .6, hd - 1.14); sol(3, hd - 1.1, tvw + .4, .5);
    if (rank >= 2) { B.box(std(accent, { roughness: 1 }), 3.6, .02, 3, 3, .045, 1.4); }
    if (has('plant')) { F.plant(B, -hw + .9, 0, 1.3); F.plant(B, hw - .9, 1.5, 1.1); F.plant(B, 1, -hd + .9, .9); }
    if (has('shelf')) { F.shelf(B, -1.5, -hd + .6, 2.2, ['#8a2f22', '#2f5d8a', '#3f7a4a', '#c99a3f']); sol(-1.5, -hd + .6, 2.2, .6); }
    if (has('desk')) { B.box(std('#14161c'), .7, .42, .04, -4.6, .98, hd - 1.3); B.box(std('#3d7bd9', { emissive: col('#3d7bd9'), emissiveIntensity: .5 }), .64, .36, .01, -4.6, 1.01, hd - 1.33); }
    if (has('aircon')) { B.box(std('#f4f7fa'), 1.5, .42, .3, -4.9, 2.3, -hd + .42); }
    if (has('art')) { var a = sign('家和万事兴|A happy home', 2.4, '#fdf6e3', '#8a1f1f'); a.position.set(.5, 1.9, -hd + .3); inner.add(a); }
    if (has('piano')) { B.box(std('#16161a', { roughness: .2 }), 1.6, 1.15, .65, -hw + .75, 0, 2.2, { ry: PI / 2 }); B.box(std('#f7f5f0'), .25, .05, 1.45, -hw + 1.2, .78, 2.2); sol(-hw + .8, 2.2, .8, 1.7); }
    if (has('treadmill')) { B.box(std('#2b2f38'), .8, .18, 1.8, 6, 0, 3.4); B.box(std('#14161c'), .7, .2, .1, 6, 1.15, 4.15); [-1, 1].forEach(function (s) { B.cyl(std('#c9ccd2'), .03, .03, 1.2, 6 + s * .36, 0, 4.1, 6); }); sol(6, 3.4, .9, 1.8); }
    if (has('aquarium')) { B.box(std('#3b2c20'), 1.3, .7, .5, 0, 0, hd - .8); B.box(std('#6fd3f0', { transparent: true, opacity: .5, roughness: .05 }), 1.2, .6, .42, 0, .7, hd - .8); ['#ff8a2a', '#ffd23a', '#ff5a7a'].forEach(function (c, i) { B.ball(std(c), .06, -.35 + i * .35, .95 + i * .08, hd - .8, .6); }); sol(0, hd - .8, 1.3, .5); }
    B.build(inner);
    /* the outside: roof, floors and garden that match the home */
    var H = P.H, w = P.w, d = P.d;
    var roofMat = std('#ffffff', { map: TX.roof }), wall = std(['#d9dde2', '#f4e3c8', '#e6eef6', '#f4e3c8', '#f7f2e6', '#fdfaf2'][rank] || '#f4e3c8', { map: TX.plaster });
    if (homeId === 'studio' || homeId === 'flat' || homeId === 'condo_r' || homeId === 'room') {
      var floors = homeId === 'condo_r' ? 11 : homeId === 'room' ? 1 : 5;
      var wm = winMat(TX.win, homeId === 'condo_r' ? '#dfefff' : '#ffffff');
      var fw = w - .4, fd = d - .4, fh = floors * 3.1;
      var g = new T.BoxGeometry(fw, fh, fd), uv = g.attributes.uv, dims = [fd, fd, fw, fw, fw, fw];
      for (var f = 0; f < 6; f++) for (var i = 0; i < 4; i++) { var k = f * 4 + i; uv.setXY(k, uv.getX(k) * Math.round(dims[f] / 3), uv.getY(k) * (f === 2 || f === 3 ? 0 : floors)); }
      g.translate(0, H + .25 + fh / 2, 0); U.add(g, wm);
      for (var j = 1; j <= floors; j++) U.box(std('#f4f4f2'), w + .1, .14, d + .1, 0, H + .25 + j * 3.1 - .14, 0);
      U.box(std('#9aa0a8'), w, .4, d, 0, H + .25 + fh, 0);
    } else {
      var y = H + .25, uh = homeId === 'bungalow' ? 3.4 : 3;
      U.box(wall, w - .4, uh, d - .4, 0, y, 0, { su: 3 });
      for (var x = -w / 2 + 2.2; x < w / 2 - 1.5; x += 3.4) { U.box(std('#7fb0d4', { roughness: .15, metalness: .4 }), 1.6, 1.3, .08, x, y + .9, d / 2 - .18); U.box(std('#ffffff'), 1.8, .1, .2, x, y + .82, d / 2 - .14); }
      var rh = homeId === 'bungalow' ? 3.4 : 2.6, sh = new T.Shape(); sh.moveTo(-d / 2 - .6, 0); sh.lineTo(d / 2 + .6, 0); sh.lineTo(0, rh);
      var eg = new T.ExtrudeGeometry(sh, { depth: w + .8, bevelEnabled: false }); eg.rotateY(PI / 2); eg.translate(-(w + .8) / 2, y + uh, 0);
      U.add(eg, roofMat);
      if (homeId === 'semid' || homeId === 'bungalow') U.box(std('#b8b2a8'), 5, .2, 2.4, -w / 4, H + .3, d / 2 + 1);
      if (homeId === 'bungalow') { U.box(wall, 5, uh, 4, w / 2 - 2.4, y + .2, d / 2 - 1.6, { su: 3 }); U.cyl(std('#ffffff'), .2, .2, H, -w / 2 + 1, 0, d / 2 + 1.8, 12); U.cyl(std('#ffffff'), .2, .2, H, -w / 2 + 4, 0, d / 2 + 1.8, 12); }
    }
    U.build(outer);
  };

  /* your businesses appear as real shop counters in the plaza */
  W.setBiz = function (world, list) {
    var P = world.places.biz; var key = list.map(function (b) { return b.type + b.branches; }).join(',');
    if (P.key === key) return; P.key = key;
    if (P.dyn) P.furn.remove(P.dyn);
    world.colliders = world.colliders.filter(function (c) { return c.tag !== 'biz'; });
    var g = P.dyn = new T.Group(); P.furn.add(g); var B = new Batch();
    var color = { stall: '#d8432f', online: '#2457a8', tuition: '#2f8f4e', cafe: '#7a4a2a', wash: '#0f8fb8', tech: '#4a2f9a' };
    list.forEach(function (b, i) {
      var p = P.lots[i]; if (!p) return; var c = color[b.type];
      F.counter(B, p[0], p[1], 3.6, '#f1ede4', c); solid(world, P, p[0], p[1], 3.8, .9, 'biz');
      [-1.8, 1.8].forEach(function (x) { B.cyl(std('#55585f'), .05, .05, 2.6, p[0] + x, 0, p[1] + .3, 8); });
      for (var k = 0; k < 8; k++) B.box(std(k % 2 ? '#ffffff' : c), .5, .06, 1.2, p[0] - 1.75 + k * .5, 2.56, p[1] + .1, { rx: .22 });
      for (var j = -1.2; j <= 1.21; j += .6) B.box(std(['#ffc914', '#76b041', '#e4572e', '#17bebb', '#ffffff'][(j * 2 + 3) | 0]), .3, .22 + (j * j) * .1, .3, p[0] + j, 1.09, p[1]);
      var s = sign(D.biz[b.type].n, 3.4, c, '#ffffff'); s.position.set(p[0], 3.15, p[1] + .1); g.add(s);
      if (b.branches > 1) { var t = sign('×' + b.branches + ' 分店| branches ×' + b.branches, 1.8, '#ffd257', '#3a2a00'); t.position.set(p[0], 2.2, p[1] - .2); g.add(t); }
    });
    for (var e = list.length; e < 3; e++) { var q = P.lots[e]; var r = sign('招租 · 等你开张|Shop lot: open your business', 3.2, '#ffffff', '#8a3d12'); r.position.set(q[0], 1.7, q[1] - 2.5); g.add(r); }
    B.build(g);
  };

  /* ---------- central park ---------- */
  function park(world, root) {
    var g = new T.Group(); root.add(g); var B = new Batch();
    var pave = std('#ffffff', { map: TX.paver }), wood = std('#9a6a3f', { map: TX.wood }), iron = std('#3b4250', { metalness: .6, roughness: .4 });
    B.box(pave, 49, .06, 3.2, 0, -.02, 0, { su: 3 }).box(pave, 3.2, .062, 49, 0, -.022, 0, { su: 3 });
    var ring = new T.RingGeometry(15, 17.2, 64); ring.rotateX(-PI / 2); ring.translate(0, .035, 0); B.add(ring, std('#c8624a', { roughness: .95 }));
    var plaza = new T.CircleGeometry(5.6, 40); plaza.rotateX(-PI / 2); plaza.translate(0, .045, 0); B.add(plaza, pave);
    B.cyl(std('#d8d4cc'), 2.6, 2.8, .55, 0, 0, 0, 32); B.cyl(std('#d8d4cc'), .3, .45, 1.6, 0, .5, 0, 16); B.cyl(std('#d8d4cc'), 1.1, .5, .25, 0, 1.9, 0, 20);
    var water = new T.MeshStandardMaterial({ color: col('#3f9fd0'), roughness: .06, metalness: .5, transparent: true, opacity: .86 });
    var w1 = new T.Mesh(new T.CircleGeometry(2.45, 32), water); w1.rotation.x = -PI / 2; w1.position.y = .48; g.add(w1);
    var pond = new T.Mesh(new T.CircleGeometry(6.2, 48), water); pond.rotation.x = -PI / 2; pond.position.set(-13, .04, -13); pond.scale.set(1.25, .85, 1); g.add(pond);
    var rim = new T.TorusGeometry(6.3, .28, 8, 48); rim.rotateX(PI / 2); rim.scale(1.25, 1, .85); rim.translate(-13, .04, -13); B.add(rim, std('#b9b2a4'));
    for (var i = 0; i < 4; i++) world.colliders.push({ x0: -20 + i * .6, x1: -6 - i * .6, z0: -16 - i * .6, z1: -10 + i * .6 });
    world.colliders.push({ x0: -2.7, x1: 2.7, z0: -2.7, z1: 2.7 });
    /* jets of water */
    var jets = new T.BufferGeometry(), jp = new Float32Array(240 * 3); jets.setAttribute('position', new T.BufferAttribute(jp, 3));
    var pts = new T.Points(jets, new T.PointsMaterial({ color: col('#dff4ff'), size: .1, transparent: true, opacity: .85 })); pts.frustumCulled = false; g.add(pts);
    world.updates.push(function (dt, t) { for (var i = 0; i < 240; i++) { var a = (i % 12) / 12 * TAU, u = (t * .75 + i / 240 * 7) % 1, r = u * 1.5; jp[i * 3] = Math.cos(a) * r; jp[i * 3 + 1] = 2.15 + u * 2.4 - u * u * 3.9; jp[i * 3 + 2] = Math.sin(a) * r; } jets.attributes.position.needsUpdate = true; });
    /* playground */
    [-1, 1].forEach(function (s) { B.cyl(iron, .07, .07, 2.6, 11 + s * 1.8, 0, -13, 8); }); B.box(iron, 3.9, .12, .12, 11, 2.55, -13);
    var swings = [];
    [-.8, .8].forEach(function (x) { var s = new T.Group(); s.position.set(11 + x, 2.55, -13); [-.25, .25].forEach(function (o) { var r = new T.Mesh(new T.CylinderGeometry(.015, .015, 1.9, 5), iron); r.position.set(o, -.95, 0); s.add(r); }); var seat = new T.Mesh(new T.BoxGeometry(.6, .06, .28), std('#d8432f')); seat.position.y = -1.9; s.add(seat); g.add(s); swings.push(s); });
    world.updates.push(function (dt, t) { swings.forEach(function (s, i) { s.rotation.x = Math.sin(t * 1.6 + i * 2) * .42; }); });
    B.box(std('#ffc914'), 1.6, .15, 1.6, 17, 1.5, -10); [-1, 1].forEach(function (a) { [-1, 1].forEach(function (b) { B.cyl(std('#2457a8'), .08, .08, 1.5, 17 + a * .7, 0, -10 + b * .7, 8); }); }); B.box(std('#e4572e', { metalness: .3, roughness: .3 }), .8, .08, 3, 17, .8, -7.9, { rx: .5 }); B.box(std('#76b041'), 1.6, 1, .1, 17, 1.65, -10.8);
    world.colliders.push({ x0: 16, x1: 18, z0: -11, z1: -9 }, { x0: 9, x1: 13, z0: -13.4, z1: -12.6 });
    /* benches, gazebo, flowers */
    function bench(x, z, ry) { var b = new Batch(), m = new T.Group(); b.box(wood, 1.8, .08, .5, 0, .42, 0).box(wood, 1.8, .42, .07, 0, .55, -.24).box(iron, .08, .42, .44, -.75, 0, 0).box(iron, .08, .42, .44, .75, 0, 0); b.build(m); m.position.set(x, 0, z); m.rotation.y = ry; g.add(m); world.colliders.push({ x0: x - (Math.abs(Math.cos(ry)) > .5 ? .9 : .3), x1: x + (Math.abs(Math.cos(ry)) > .5 ? .9 : .3), z0: z - (Math.abs(Math.cos(ry)) > .5 ? .3 : .9), z1: z + (Math.abs(Math.cos(ry)) > .5 ? .3 : .9) }); }
    bench(-4, 6.6, PI); bench(4, 6.6, PI); bench(-4, -6.6, 0); bench(4, -6.6, 0); bench(-10, 2.3, PI); bench(10, -2.3, 0);
    for (var k = 0; k < 6; k++) { var a = k / 6 * TAU; B.cyl(std('#f4f1ea'), .11, .13, 2.7, 13 + Math.cos(a) * 2.6, 0, 12 + Math.sin(a) * 2.6, 10); }
    var cone = new T.ConeGeometry(3.7, 1.5, 6); cone.translate(13, 3.45, 12); B.add(cone, std('#2f7f78')); B.cyl(wood, 3, 3.1, .16, 13, 0, 12, 6);
    for (var f = 0; f < 420; f++) { var cx = f % 2 ? -12 : -15, cz = f % 3 ? 12 : 15, x = cx + (R() - .5) * 6, z = cz + (R() - .5) * 4; B.ball(std(['#e4572e', '#ffc914', '#e56399', '#ffffff', '#8a4fff'][f % 5]), .09, x, .24, z); if (f % 2) B.cyl(std('#3f8a44'), .02, .03, .22, x, 0, z, 4); }
    B.build(g);
    world.spots.push({ x: 7, z: 7, place: 'park', r: 3 }, { x: 13, z: -10, place: 'park', r: 3.2 }, { x: 13, z: 12, place: 'park', r: 3 }, { x: -12, z: 9, place: 'park', r: 3 });
    var s1 = sign(D.places.park.n, 4.4, '#2b5a34', '#ffffff'); s1.position.set(0, 2.9, 23.6); g.add(s1);
    var s2 = sign(D.places.park.n, 4.4, '#2b5a34', '#ffffff'); s2.position.set(0, 2.9, -23.6); s2.rotation.y = PI; g.add(s2);
    var posts = new Batch(); [-23.6, 23.6].forEach(function (z) { [-2.4, 2.4].forEach(function (x) { posts.cyl(iron, .09, .09, 3.6, x, 0, z, 8); world.colliders.push({ x0: x - .15, x1: x + .15, z0: z - .15, z1: z + .15 }); }); }); posts.build(g);
    world.places.park = { id: 'park', x: 0, z: 0, hx: 24, hz: 24, door: [0, 9], inside: [7, 7], yaw: 0, open: true };
  }

  /* ---------- street furniture, trees, lamps, signals, skyline ---------- */
  function inBuilding(x, z, m) { for (var id in LAYOUT) { var L = LAYOUT[id]; if (Math.abs(x - L.x) < L.w / 2 + m && Math.abs(z - L.z) < L.d / 2 + m) return true; } return false; }
  function street(world, root) {
    var trees = [];
    function tree(x, z, s, palm) { trees.push([x, z, s, palm]); world.colliders.push({ x0: x - .22, x1: x + .22, z0: z - .22, z1: z + .22 }); }
    for (var i = 0; i < 90; i++) { var x = (R() - .5) * 46, z = (R() - .5) * 46; var r = Math.hypot(x, z); if (Math.abs(x) < 3 || Math.abs(z) < 3 || (r > 13.5 && r < 18.5) || r < 7.5 || (x < -4 && x > -22 && z < -6 && z > -20) || (x > 7 && z < -5 && z > -17) || Math.hypot(x - 13, z - 12) < 5 || (x < -8 && z > 9 && z < 18 && x > -19)) continue; tree(x, z, .8 + R() * .5, false); }
    [-23, 23].forEach(function (c) { for (var k = -20; k <= 20; k += 8) { if (Math.abs(k) > 3) { tree(c, k, .9, true); tree(k, c, .9, true); } } });
    for (var j = 0; j < 420; j++) { var a = (R() - .5) * 190, b = (R() - .5) * 190; if (Math.abs(Math.abs(a) - 32) < 9 || Math.abs(Math.abs(b) - 32) < 9 || (Math.abs(a) < 27 && Math.abs(b) < 27) || inBuilding(a, b, 4)) continue; if (b < -72 && b > -86) continue; tree(a, b, .8 + R() * .7, R() < .18); }
    /* trunks and crowns drawn as instances */
    var trunkG = new T.CylinderGeometry(.14, .24, 1, 7); trunkG.translate(0, .5, 0);
    var crownG = new T.SphereGeometry(1, 12, 9);
    (function () { var p = crownG.attributes.position; for (var i = 0; i < p.count; i++) { var k = 1 + Math.sin(p.getX(i) * 7 + p.getY(i) * 4) * Math.cos(p.getZ(i) * 5 - p.getY(i) * 6) * .17; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * .85, p.getZ(i) * k); } crownG.computeVertexNormals(); })();
    var leafG = new T.ConeGeometry(.34, 2.3, 4); leafG.scale(1, 1, .18); leafG.translate(0, 1.15, 0);
    var normal = trees.filter(function (t) { return !t[3]; }), palms = trees.filter(function (t) { return t[3]; });
    var trunk = new T.InstancedMesh(trunkG, std('#7a5636'), trees.length);
    var leafTex = tex(canvas(128, 128, function (g) { g.fillStyle = '#d6dccf'; g.fillRect(0, 0, 128, 128); for (var i = 0; i < 700; i++) { g.fillStyle = ['#ffffff', '#f0f6e6', '#a9b39c', '#8d987f', '#e2ead6'][i % 5]; g.beginPath(); g.ellipse(R() * 128, R() * 128, 1.5 + R() * 3, 1 + R() * 2, R() * 3, 0, TAU); g.fill(); } }), true); leafTex.repeat.set(3, 2);
    var crowns = new T.InstancedMesh(crownG, std('#ffffff', { roughness: 1, map: leafTex }), normal.length * 3);
    var leaves = new T.InstancedMesh(leafG, std('#3f8f3e', { roughness: .9, side: T.DoubleSide }), palms.length * 8);
    var o = new T.Object3D(), c = new T.Color(), ti = 0, ci = 0, li = 0;
    trees.forEach(function (t) { var h = t[3] ? 4.2 * t[2] : 2.1 * t[2]; o.position.set(t[0], 0, t[1]); o.rotation.set(0, 0, 0); o.scale.set(t[2] * (t[3] ? .8 : 1), h, t[2] * (t[3] ? .8 : 1)); o.updateMatrix(); trunk.setMatrixAt(ti++, o.matrix); });
    normal.forEach(function (t) { [[0, 3, 0, 1.45], [.7, 2.5, .3, 1], [-.6, 2.6, -.4, .95]].forEach(function (q, k) { o.position.set(t[0] + q[0] * t[2], q[1] * t[2], t[1] + q[2] * t[2]); o.rotation.set(0, R() * TAU, 0); o.scale.setScalar(q[3] * t[2]); o.updateMatrix(); crowns.setMatrixAt(ci, o.matrix); c.set(['#3f8a44', '#57a14d', '#6fb050', '#2f7a3a'][(R() * 4) | 0]).convertSRGBToLinear(); crowns.setColorAt(ci++, c); }); });
    palms.forEach(function (t) { for (var k = 0; k < 8; k++) { o.position.set(t[0], 4.15 * t[2], t[1]); o.rotation.set(0, k / 8 * TAU, 0); o.rotateX(1.25 + (k % 2) * .35); o.scale.setScalar(t[2] * .95); o.updateMatrix(); leaves.setMatrixAt(li++, o.matrix); } });
    [trunk, crowns, leaves].forEach(function (m) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; root.add(m); });
    /* street lamps */
    var lamps = [];
    [-32, 32].forEach(function (c2) { for (var k = -88; k <= 88; k += 16) { if (Math.abs(Math.abs(k) - 32) < 9) continue; [-1, 1].forEach(function (s) { if ((k / 16 + s) % 2 === 0) return; lamps.push([c2 + s * 5.2, k, s < 0 ? 1 : -1, 0]); lamps.push([k, c2 + s * 5.2, 0, s < 0 ? 1 : -1]); }); } });
    var poleG = new T.CylinderGeometry(.07, .11, 5, 8); poleG.translate(0, 2.5, 0);
    var headG = new T.BoxGeometry(.42, .14, .42);
    var poles = new T.InstancedMesh(poleG, std('#4a515e', { metalness: .6, roughness: .4 }), lamps.length);
    var bulbMat = new T.MeshStandardMaterial({ color: col('#e8e4d8'), emissive: col('#ffd98a'), emissiveIntensity: 0 });
    var heads = new T.InstancedMesh(headG, bulbMat, lamps.length);
    var glowTex = tex(canvas(64, 64, function (g) { var gr = g.createRadialGradient(32, 32, 1, 32, 32, 31); gr.addColorStop(0, 'rgba(255,225,160,.95)'); gr.addColorStop(1, 'rgba(255,200,110,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }));
    var pool = new T.MeshBasicMaterial({ map: glowTex, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending });
    var poolG = new T.PlaneGeometry(9, 9); poolG.rotateX(-PI / 2);
    var pools = new T.InstancedMesh(poolG, pool, lamps.length);
    lamps.forEach(function (l, i) { o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); o.position.set(l[0], 0, l[1]); o.updateMatrix(); poles.setMatrixAt(i, o.matrix); o.position.set(l[0] + l[2] * .25, 5, l[1] + l[3] * .25); o.updateMatrix(); heads.setMatrixAt(i, o.matrix); o.position.set(l[0] + l[2] * 1.2, .06, l[1] + l[3] * 1.2); o.updateMatrix(); pools.setMatrixAt(i, o.matrix); world.colliders.push({ x0: l[0] - .12, x1: l[0] + .12, z0: l[1] - .12, z1: l[1] + .12 }); });
    [poles, heads, pools].forEach(function (m) { m.frustumCulled = false; root.add(m); });
    world.bulbs = bulbMat; world.pools = pool;
    /* neighbours' houses and a distant skyline */
    var B = new Batch(), roofMat = std('#ffffff', { map: TX.roof });
    function house(x, z, color, ry) {
      var g = new T.Group(), b = new Batch(); b.box(std(color, { map: TX.plaster }), 8, 4.6, 8, 0, 0, 0, { su: 3 });
      var sh = new T.Shape(); sh.moveTo(-4.5, 0); sh.lineTo(4.5, 0); sh.lineTo(0, 2.4); var eg = new T.ExtrudeGeometry(sh, { depth: 8.8, bevelEnabled: false }); eg.translate(0, 4.6, -4.4); b.add(eg, roofMat);
      b.box(std('#7a4d2b'), 1.1, 2.1, .1, -1.6, 0, 4.02); [[1.8, .9], [1.8, 2.9], [-1.8, 2.9]].forEach(function (p) { b.box(winMat(TX.win), 1.7, 1.3, .1, p[0], p[1], 4.02); });
      b.build(g); g.position.set(x, 0, z); g.rotation.y = ry; root.add(g); world.colliders.push({ x0: x - 4, x1: x + 4, z0: z - 4, z1: z + 4 });
    }
    house(-52, -17, '#cfe3f0', PI / 2); house(-52, 17, '#f4d6d0', PI / 2); house(-70, -17, '#e8efd0', PI / 2); house(-70, 0, '#f7ecc8', PI / 2); house(-70, 17, '#e3d8f0', PI / 2);
    var tower = [winMat(TX.winGlass, '#b9cfe2', .4), winMat(TX.win, '#e8dccb', .4), winMat(TX.winBrick, '#e0c4b0', .4)];
    for (var n = 0; n < 76; n++) {
      var ang = n / 76 * TAU + R() * .05, rad = 135 + R() * 90, w = 8 + R() * 12, h = 9 + R() * 34, x2 = Math.cos(ang) * rad, z2 = Math.sin(ang) * rad;
      var g2 = new T.BoxGeometry(w, h, w), uv = g2.attributes.uv; for (var f = 0; f < 6; f++) for (var q = 0; q < 4; q++) { var k2 = f * 4 + q; uv.setXY(k2, uv.getX(k2) * Math.round(w / 3), uv.getY(k2) * (f === 2 || f === 3 ? 0 : Math.round(h / 3.2))); }
      g2.translate(x2, h / 2, z2); B.add(g2, tower[n % 3]);
    }
    B.build(root, { cast: false });
    /* traffic lights */
    var red = new T.MeshBasicMaterial({ color: '#ff3b2f' }), dimR = new T.MeshBasicMaterial({ color: '#4a1410' }), green = new T.MeshBasicMaterial({ color: '#2fe06a' }), dimG = new T.MeshBasicMaterial({ color: '#0f3a1c' });
    var sig = { ns: [], ew: [] };
    var poleMat = std('#3b4250'), lampG = new T.SphereGeometry(.17, 10, 8);
    [-32, 32].forEach(function (x) { [-32, 32].forEach(function (z) {
      [[-5, -5, 'ns'], [5, 5, 'ns'], [5, -5, 'ew'], [-5, 5, 'ew']].forEach(function (p) {
        var g = new T.Group(); g.position.set(x + p[0], 0, z + p[1]);
        var pole = new T.Mesh(new T.CylinderGeometry(.08, .1, 3.6, 8), poleMat); pole.position.y = 1.8; var box = new T.Mesh(new T.BoxGeometry(.42, .9, .42), poleMat); box.position.y = 3.75;
        var r1 = new T.Mesh(lampG, red); r1.position.y = 3.95; var g1 = new T.Mesh(lampG, dimG); g1.position.y = 3.55;
        r1.scale.set(1.35, 1.1, 1.35); g1.scale.set(1.35, 1.1, 1.35);
        g.add(pole, box, r1, g1); root.add(g); sig[p[2]].push([r1, g1]); world.colliders.push({ x0: x + p[0] - .12, x1: x + p[0] + .12, z0: z + p[1] - .12, z1: z + p[1] + .12 });
      });
    }); });
    world.green = { ns: false, ew: false };
    world.updates.push(function (dt, t) {
      var p = t % 18; var ns = p < 7.5, ew = p >= 9 && p < 16.5;
      world.green.ns = ns; world.green.ew = ew;
      sig.ns.forEach(function (s) { s[0].material = ns ? dimR : red; s[1].material = ns ? green : dimG; });
      sig.ew.forEach(function (s) { s[0].material = ew ? dimR : red; s[1].material = ew ? green : dimG; });
    });
  }

  /* ---------- traffic: keeps left, stops at red lights and for people ---------- */
  function traffic(world, root) {
    var cars = world.cars = [];
    var colors = ['#d8432f', '#2f7bd8', '#f4f4f2', '#2b2f38', '#2f8f4e', '#e0a012', '#8a4fff', '#c9ccd2'];
    var loopOut = [[-34.2, -34.2], [34.2, -34.2], [34.2, 34.2], [-34.2, 34.2]];
    var loopIn = [[29.8, -29.8], [-29.8, -29.8], [-29.8, 29.8], [29.8, 29.8]];
    var lines = [[[-98, -34.2], [98, -34.2]], [[98, -29.8], [-98, -29.8]], [[-98, 29.8], [98, 29.8]], [[98, 34.2], [-98, 34.2]], [[34.2, -98], [34.2, 98]], [[29.8, 98], [29.8, -98]], [[-29.8, -98], [-29.8, 98]], [[-34.2, 98], [-34.2, -98]]];
    function add(path, wrap, at, style, color) {
      var mesh = W.makeCar(style, color); root.add(mesh);
      var c = { mesh: mesh, path: path, wrap: wrap, i: 0, x: path[0][0], z: path[0][1], v: 0, max: style === 'bus' ? 6.5 : 7.5 + R() * 3, len: style === 'bus' ? 9 : style === 'moto' ? 2 : 4.4, hx: 1, hz: 0 };
      var left = at;
      while (left > 0) { var n = path[(c.i + 1) % path.length], d = Math.hypot(n[0] - c.x, n[1] - c.z); if (d > left) { c.x += (n[0] - c.x) / d * left; c.z += (n[1] - c.z) / d * left; left = 0; } else { left -= d; c.i = (c.i + 1) % path.length; c.x = path[c.i][0]; c.z = path[c.i][1]; if (wrap && c.i === path.length - 1) { c.i = 0; c.x = path[0][0]; c.z = path[0][1]; } } }
      cars.push(c);
    }
    var styles = ['hatch', 'sedan', 'suv', 'sedan', 'moto', 'hatch', 'sport', 'sedan'];
    add(loopOut, false, 20, 'sedan', colors[0]); add(loopOut, false, 110, 'bus', '#e8483a'); add(loopOut, false, 200, 'suv', colors[3]);
    add(loopIn, false, 40, 'hatch', colors[1]); add(loopIn, false, 160, 'moto', colors[5]);
    lines.forEach(function (l, i) { add(l, true, 20 + R() * 80, styles[i % styles.length], colors[(i + 2) % colors.length]); if (i % 2 === 0) add(l, true, 120 + R() * 60, styles[(i + 3) % styles.length], colors[(i + 5) % colors.length]); });
    world.updates.push(function (dt, t, player) {
      for (var k = 0; k < cars.length; k++) {
        var c = cars[k], n = c.path[(c.i + 1) % c.path.length], dx = n[0] - c.x, dz = n[1] - c.z, d = Math.hypot(dx, dz) || 1e-6, hx = dx / d, hz = dz / d;
        var turnD = d, want = c.max;
        if (!c.wrap && turnD < 8) want = Math.min(want, 3.6);
        /* red light */
        var axis = Math.abs(hx) > .5 ? 'ew' : 'ns';
        if (!world.green[axis]) {
          var pos = axis === 'ew' ? c.x : c.z, dir = axis === 'ew' ? Math.sign(hx) : Math.sign(hz);
          [-32, 32].forEach(function (j) { var ahead = (j - pos) * dir - 6.2 - c.len / 2; if (ahead > -.6 && ahead < 9) want = Math.min(want, Math.max(0, ahead * 1.1)); });
        }
        /* car ahead */
        for (var m = 0; m < cars.length; m++) { if (m === k) continue; var o = cars[m], ox = o.x - c.x, oz = o.z - c.z, f = ox * hx + oz * hz, s = Math.abs(ox * hz - oz * hx); if (f > 0 && s < 1.6 && f < 14) { var gap = f - (c.len + o.len) / 2 - 1.4; want = Math.min(want, Math.max(0, gap * 1.3)); } }
        /* a person in the way */
        if (player) { var px = player.x - c.x, pz = player.z - c.z, pf = px * hx + pz * hz, ps = Math.abs(px * hz - pz * hx); if (pf > -c.len / 2 && pf < c.len / 2 + 7 && ps < 1.9) want = Math.min(want, Math.max(0, (pf - c.len / 2 - 1.2) * 1.4)); }
        c.v += clamp(want - c.v, -16 * dt, 5 * dt);
        var step = c.v * dt;
        if (step >= d) { c.i = (c.i + 1) % c.path.length; c.x = n[0]; c.z = n[1]; if (c.wrap && c.i === c.path.length - 1) { c.i = 0; c.x = c.path[0][0]; c.z = c.path[0][1]; } }
        else { c.x += hx * step; c.z += hz * step; }
        c.hx = hx; c.hz = hz;
        var yaw = Math.atan2(hx, hz), diff = ((yaw - c.mesh.rotation.y + PI) % TAU + TAU) % TAU - PI;
        c.mesh.rotation.y += Math.abs(diff) > 2.6 ? diff : diff * Math.min(1, dt * 8);
        c.mesh.position.set(c.x, 0, c.z); c.mesh.userData.roll(step);
      }
    });
  }

  /* ---------- sky, sun, weather ---------- */
  function sky(world, scene) {
    var uni = { top: { value: col('#4f97e8') }, bot: { value: col('#d8ecff') }, sun: { value: new T.Vector3(0, 1, 0) }, sunC: { value: col('#fff2c8') } };
    var dome = new T.Mesh(new T.SphereGeometry(700, 24, 16), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: uni,
      vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'uniform vec3 top,bot,sun,sunC;varying vec3 p;void main(){vec3 d=normalize(p);float h=clamp(d.y*1.6,0.,1.);vec3 c=mix(bot,top,pow(h,.7));float s=max(dot(d,sun),0.);c+=sunC*(pow(s,900.)*3.+pow(s,8.)*.18);gl_FragColor=vec4(c,1.);\n#include <encodings_fragment>\n}' }));
    dome.frustumCulled = false; scene.add(dome);
    var sp = new Float32Array(600 * 3); for (var i = 0; i < 600; i++) { var a = R() * TAU, e = Math.asin(R() * .95 + .05); sp[i * 3] = Math.cos(a) * Math.cos(e) * 650; sp[i * 3 + 1] = Math.sin(e) * 650; sp[i * 3 + 2] = Math.sin(a) * Math.cos(e) * 650; }
    var sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(sp, 3));
    var stars = new T.Points(sg, new T.PointsMaterial({ color: '#ffffff', size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false })); scene.add(stars);
    var cloudTex = tex(canvas(256, 128, function (g) { for (var i = 0; i < 26; i++) { var x = 40 + R() * 176, y = 50 + R() * 36, r = 18 + R() * 26; var gr = g.createRadialGradient(x, y, 2, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); } }));
    var cloudMat = new T.SpriteMaterial({ map: cloudTex, transparent: true, opacity: .9, fog: false, depthWrite: false });
    var clouds = []; for (var k = 0; k < 26; k++) { var s = new T.Sprite(cloudMat); var an = R() * TAU, rr = 150 + R() * 300; s.position.set(Math.cos(an) * rr, 90 + R() * 90, Math.sin(an) * rr); s.scale.set(90 + R() * 90, 34 + R() * 30, 1); scene.add(s); clouds.push(s); }
    var hemi = new T.HemisphereLight('#ffffff', '#887766', .7), sun = new T.DirectionalLight('#ffffff', 1.4), amb = new T.AmbientLight('#ffffff', .12);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); var c = sun.shadow.camera; c.left = c.bottom = -38; c.right = c.top = 38; c.near = 1; c.far = 220; sun.shadow.bias = -.0004; sun.shadow.normalBias = .04;
    scene.add(hemi, sun, sun.target, amb);
    scene.fog = new T.Fog('#d8ecff', 90, 420);
    var N = 2200, rp = new Float32Array(N * 6), rg = new T.BufferGeometry(); rg.setAttribute('position', new T.BufferAttribute(rp, 3));
    var rain = new T.LineSegments(rg, new T.LineBasicMaterial({ color: '#bcd4ee', transparent: true, opacity: .55, depthWrite: false })); rain.frustumCulled = false; rain.visible = false; scene.add(rain);
    var drops = []; for (var d = 0; d < N; d++) drops.push([(R() - .5) * 50, R() * 18, (R() - .5) * 50]);
    var tmp = new T.Color(), mixc = function (a, b, t) { return tmp.copy(col(a)).lerp(col(b), t); };
    var wet = 0, flash = 0;
    world.sky = function (dt, hour, weather, camera, focus) {
      var ang = (hour - 6) / 12 * PI, el = Math.sin(ang);
      var day = clamp(el * 3 + .25, 0, 1), dusk = clamp(1 - Math.abs(el) * 3.2, 0, 1);
      var grey = weather === 'clear' ? 0 : weather === 'cloudy' ? .5 : weather === 'fog' ? .65 : weather === 'rain' ? .75 : .92;
      var top = mixc('#0b1330', '#4a92e6', day).clone(), bot = mixc('#243054', '#d4ebff', day).clone();
      top.lerp(col('#5a6aa8'), dusk * .45); bot.lerp(col('#ffb070'), dusk * .75);
      var g = col('#9aa6b4').multiplyScalar(.15 + day * .85); top.lerp(g, grey * .9); bot.lerp(g, grey * .8);
      uni.top.value.copy(top); uni.bot.value.copy(bot);
      var moon = el < -.08;
      var sd = new T.Vector3(Math.cos(ang) * .8, Math.abs(el) * .85 + .12, .45).normalize();
      uni.sun.value.copy(sd); uni.sunC.value.copy(moon ? col('#aebcff').multiplyScalar(.35) : col('#fff0c0').multiplyScalar(1 - grey));
      sun.position.copy(focus).addScaledVector(sd, 90); sun.target.position.copy(focus);
      sun.color.copy(moon ? col('#93a8ff') : mixc('#ffa257', '#fff6e4', clamp(el * 2, 0, 1)));
      sun.intensity = (moon ? .32 : 1.55 * day) * (1 - grey * .7);
      hemi.color.copy(mixc('#34437a', '#dcefff', day)); hemi.groundColor.copy(mixc('#14141c', '#8a7a62', day));
      hemi.intensity = .42 + day * .36 + grey * day * .14; amb.intensity = .12 + (1 - day) * .1 + flash;
      scene.fog.color.copy(bot); scene.fog.near = weather === 'fog' ? 14 : weather === 'storm' ? 40 : weather === 'rain' ? 60 : 110; scene.fog.far = weather === 'fog' ? 110 : weather === 'storm' ? 220 : weather === 'rain' ? 290 : 460;
      stars.material.opacity = clamp((1 - day) - grey, 0, 1); dome.position.copy(camera.position); stars.position.copy(camera.position);
      cloudMat.opacity = .35 + grey * .6; tmp.copy(col('#ffffff')).multiplyScalar(.14 + day * .86 - grey * .25); tmp.lerp(col('#ffb888'), dusk * .5); cloudMat.color.copy(tmp);
      clouds.forEach(function (c2, i) { c2.position.x += dt * (1.2 + (i % 3) * .5) * (weather === 'storm' ? 6 : 1); if (c2.position.x > 450) c2.position.x = -450; c2.visible = weather !== 'clear' || i % 3 === 0; });
      var night = 1 - day;
      for (var m = 0; m < winMats.length; m++) winMats[m].emissiveIntensity = clamp(night * 1.25 + grey * .12 - .05, 0, 1.1) * winMats[m].userData.glow;
      world.bulbs.emissiveIntensity = night > .45 || weather === 'storm' ? 1.8 : 0; world.pools.opacity = night > .45 ? .75 * night : 0;
      var raining = weather === 'rain' || weather === 'storm';
      wet = lerp(wet, raining ? 1 : 0, Math.min(1, dt * .6));
      world.roadMat.roughness = .92 - wet * .72; world.roadMat.metalness = wet * .25;
      rain.visible = raining && !world.indoors;
      if (rain.visible) {
        var sp2 = weather === 'storm' ? 24 : 17, slant = weather === 'storm' ? .16 : .04, cnt = weather === 'storm' ? N : N >> 1;
        for (var i2 = 0; i2 < N; i2++) { var q = drops[i2]; q[1] -= sp2 * dt; if (q[1] < 0) q[1] += 18; var x = focus.x + q[0] + q[1] * slant, z = focus.z + q[2], o = i2 * 6; rp[o] = x; rp[o + 1] = q[1]; rp[o + 2] = z; rp[o + 3] = x + slant * .6; rp[o + 4] = q[1] + .55; rp[o + 5] = z; }
        rg.setDrawRange(0, cnt * 2); rg.attributes.position.needsUpdate = true;
      }
      flash = Math.max(0, flash - dt * 3); if (weather === 'storm' && Math.random() < dt * .14) flash = 1.4;
      return { day: day, night: night };
    };
  }

  /* ---------- the city changes as the years pass ---------- */
  W.setYear = function (world, year) {
    var stage = (year >= 2032 ? 1 : 0) + (year >= 2037 ? 1 : 0) + (year >= 2045 ? 1 : 0) + (year >= 2055 ? 1 : 0);
    if (world.stage === stage) return; world.stage = stage;
    var g = world.evo; while (g.children.length) g.remove(g.children[0]);
    world.evoUpdate = null;
    var B = new Batch(), ups = [];
    if (stage >= 1) { [-20, -12, 12, 20].forEach(function (x) { B.box(std('#f4f7f9'), .5, 1.5, .3, x, 0, 38.6); B.box(std('#35e0a0', { emissive: col('#19a86e'), emissiveIntensity: .8 }), .36, .24, .02, x, 1.05, 38.44); }); var s = sign('充电站|EV charging', 3, '#0d6b63', '#ffffff'); s.position.set(16, 2.4, 38.6); s.rotation.y = PI; g.add(s); }
    if (stage >= 2) {
      for (var x2 = -96; x2 <= 96; x2 += 16) if (Math.abs(Math.abs(x2) - 32) > 6) B.box(std('#c9cdd4'), 1.2, 7.4, 1.2, x2, 0, -79);
      B.box(std('#b8bdc6'), 196, .7, 4.4, 0, 7.4, -79); B.box(std('#8d929c'), 196, .12, .2, 0, 8.1, -80); B.box(std('#8d929c'), 196, .12, .2, 0, 8.1, -78);
      var train = new T.Group(), tb = new Batch(); [0, 9.4, 18.8].forEach(function (o) { tb.box(std('#f4f7f9', { roughness: .3, metalness: .3 }), 9, 2.6, 2.8, o, 8.25, -79); tb.box(winMat(TX.winGlass), 8.2, 1, 2.84, o, 9.3, -79); tb.box(std('#d8231c'), 9.02, .3, 2.82, o, 8.6, -79); }); tb.build(train); g.add(train);
      ups.push(function (dt, t) { train.position.x = ((t * 14) % 300) - 160; });
    }
    if (stage >= 3) {
      [[-12, -90, 46], [20, -92, 58], [96, 10, 52], [-96, -20, 40]].forEach(function (p) { B.box(winMat(TX.winGlass, '#cfe6ff'), 10, p[2], 10, p[0], 0, p[1], { su: 3, sv: 3.2 }); B.cyl(std('#cfd6de', { metalness: .8 }), .1, .5, 9, p[0], p[2], p[1], 8); });
      ['school', 'uni', 'hall', 'biz', 'bank'].forEach(function (id) { var P = world.places[id], y = P.H + .25 + (P.L.floors - 1) * 3.2 + .05; for (var i = -2; i <= 2; i++) B.box(std('#16325c', { metalness: .7, roughness: .2 }), 1.6, .08, 3, P.x + i * 2, y + .7, P.z + 2, { rx: .35 }); });
    }
    if (stage >= 4) {
      var drones = [];
      for (var i2 = 0; i2 < 6; i2++) { var d = new T.Group(), db = new Batch(); db.box(std('#f4f7f9'), .7, .18, .7, 0, 0, 0); [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(function (q) { db.cyl(std('#2b2f38'), .32, .32, .04, q[0] * .55, .16, q[1] * .55, 12); }); db.box(std('#e0a012'), .4, .4, .4, 0, -.5, 0); db.build(d); g.add(d); drones.push(d); }
      ups.push(function (dt, t) { drones.forEach(function (d, i) { var a = t * (.12 + i * .012) + i * 1.05, r = 24 + i * 8; d.position.set(Math.cos(a) * r, 16 + i + Math.sin(t + i) * .6, Math.sin(a) * r); d.rotation.y = -a; }); });
    }
    B.build(g);
    world.evoUpdate = function (dt, t) { ups.forEach(function (f) { f(dt, t); }); };
  };
})(window);
