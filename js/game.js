/* Life Simulator 360 — the living world: you, the camera, controls, driving, townspeople, clock and weather, saves. */
(function (G) {
  'use strict';
  var T = G.THREE, D = G.LSData, E = G.LSEcon, W = G.LSWorld, H = G.LSPeople;
  var PI = Math.PI, TAU = PI * 2;
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var angle = function (a) { return ((a + PI) % TAU + TAU) % TAU - PI; };
  var game = G.LSGame = { s: null, hour: 8.5, weather: 'clear', weatherLeft: 100, weatherLock: null, first: false, run: false, quality: 'high', sound: true, running: false, npcs: [], paused: false };

  var store = game.store = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return store.mem[k] || null; } },
    set: function (k, v) { store.mem[k] = v; try { localStorage.setItem(k, v); return true; } catch (e) { return false; } },
    mem: {}
  };
  var KEY = 'ls360.save.v1';
  game.save = function () {
    if (!game.s) return false;
    var p = game.pos || { x: 0, z: 0 };
    return store.set(KEY, JSON.stringify({ s: game.s, pos: [+p.x.toFixed(2), +p.z.toFixed(2)], yaw: +(game.yaw || 0).toFixed(2), hour: +game.hour.toFixed(2), car: game.car ? [+game.car.x.toFixed(2), +game.car.z.toFixed(2), +game.car.yaw.toFixed(2)] : null }));
  };
  game.savedGame = function () { try { var j = JSON.parse(store.get(KEY) || 'null'); return j && j.s && j.s.v === 1 ? j : null; } catch (e) { return null; } };
  game.clearSave = function () { store.set(KEY, 'null'); };

  var R, scene, camera, world, pos, keys = {}, stick = { x: 0, y: 0 }, last = 0, me = null, myCar = null, labelsEl, saveT = 0, simT = 0, fpsT = 0, frames = 0, slow = 0;

  game.init = function (canvasHost, labels) {
    labelsEl = labels;
    R = game.renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    R.outputEncoding = T.sRGBEncoding;
    R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.12;
    R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
    canvasHost.appendChild(R.domElement);
    scene = game.scene = new T.Scene();
    camera = game.camera = new T.PerspectiveCamera(65, 1, .1, 1600);
    world = game.world = W.create(scene);
    pos = game.pos = new T.Vector3(-36, 0, 6);
    game.yaw = PI / 2; game.pitch = -.16; game.face = -PI / 2;
    var ro = new ResizeObserver(resize); ro.observe(canvasHost); game.host = canvasHost;
    game.setQuality(store.get('ls360.quality') || 'high');
    resize(); controls(R.domElement);
  };
  function resize() { var w = game.host.clientWidth, h = game.host.clientHeight; if (!w || !h) return; R.setSize(w, h); camera.aspect = w / h; camera.fov = w < h ? 68 : 56; camera.updateProjectionMatrix(); }
  game.setQuality = function (q) {
    game.quality = q; store.set('ls360.quality', q);
    R.setPixelRatio(q === 'high' ? Math.min(G.devicePixelRatio || 1, 1.6) : 1);
    R.shadowMap.enabled = q === 'high';
    scene.traverse(function (o) { if (o.material) [].concat(o.material).forEach(function (m) { m.needsUpdate = true; }); });
    if (game.host) resize();
  };

  /* ---------- starting or loading a life ---------- */
  game.start = async function (state, saved) {
    await H.load();
    game.s = state;
    game.npcs.forEach(function (n) { if (n.h) n.h.dispose(); if (n.label) n.label.remove(); }); game.npcs = []; famKey = '';
    if (me) { me.dispose(); me = null; }
    if (myCar) { scene.remove(myCar); myCar = null; }
    game.car = null; game.driving = false;
    pos.set(-36, 0, 6); game.yaw = PI / 2; game.pitch = -.16; game.face = -PI / 2; game.hour = 8.5;
    if (saved) { pos.set(saved.pos[0], 0, saved.pos[1]); game.yaw = saved.yaw; game.hour = saved.hour; }
    else { var h = world.places.home.inside; pos.set(h[0], 0, h[1]); game.yaw = PI / 2; }
    game.refresh(saved && saved.car);
    townsfolk();
    if (!game.running) { game.running = true; last = performance.now(); requestAnimationFrame(loop); }
  };

  /* rebuild what depends on the life: your looks, home, car, shops, family and friends */
  game.refresh = function (carAt) {
    var s = game.s; if (!s || !H.ready()) return;
    var age = E.age(s), skin = s.gender + '/' + (s.look || 0) + '/' + (age >= 62 ? 'old' : 'young'), key = skin + '/' + age;
    if (!me || game.meKey.split('/').slice(0, 3).join('/') !== skin) {
      if (me) me.dispose();
      me = game.me = new H.Human({ female: s.gender === 'f', seed: 5, look: s.look || 0, age: age, tone: '' });
      scene.add(me.root);
    } else if (game.meKey !== key) me.setAge(age, 5);
    game.meKey = key;
    W.setHome(world, s.home.id, s.furniture);
    W.setBiz(world, s.biz);
    W.setYear(world, E.year(s));
    var ck = s.car ? s.car.id : '';
    if (ck !== game.carKey) {
      if (myCar) { scene.remove(myCar); myCar = null; }
      game.carKey = ck; game.driving = false;
      if (ck) {
        var C = D.cars[ck]; myCar = W.makeCar(C.style, C.color); scene.add(myCar);
        game.car = carAt ? { x: carAt[0], z: carAt[1], yaw: carAt[2], v: 0 } : { x: -41.6, z: 9.5, yaw: PI, v: 0 };
        myCar.position.set(game.car.x, 0, game.car.z); myCar.rotation.y = game.car.yaw;
      } else game.car = null;
    }
    family();
  };

  function npc(o) { var n = Object.assign({ h: null, x: 0, z: 0, yaw: 0, speed: 0, mode: 'idle', wait: 0 }, o); game.npcs.push(n); return n; }
  function drop(filter) { game.npcs = game.npcs.filter(function (n) { if (!filter(n)) return true; if (n.h) n.h.dispose(); if (n.label) n.label.remove(); return false; }); }
  function townsfolk() {
    var r = 3;
    var rnd = function () { r = (r * 48271) % 2147483647; return r / 2147483647; };
    /* people at work in every building */
    (world.staff || []).forEach(function (st) { npc({ kind: 'staff', x: st.x, z: st.z, yaw: st.face, o: st.o, place: st.place, name: st.o.name, sit: st.o.sit }); });
    /* walkers on the pavements */
    var loops = [[[-26, -26], [26, -26], [26, 26], [-26, 26]], [[-38, -38], [38, -38], [38, 38], [-38, 38]], [[-16.1, 0], [0, -16.1], [16.1, 0], [0, 16.1]], [[-92, -38], [92, -38], [92, -26.2], [-92, -26.2]], [[-92, 26.2], [92, 26.2], [92, 38], [-92, 38]], [[26.2, -92], [38, -92], [38, 92], [26.2, 92]]];
    for (var i = 0; i < 20; i++) {
      var L = loops[i % loops.length], k = i % L.length, a = L[k], b = L[(k + 1) % L.length], t = rnd();
      var dir = i % 2 ? 1 : -1;
      npc({ kind: 'walker', x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, path: L, i: dir > 0 ? (k + 1) % L.length : k, dir: dir, v: i % 6 === 2 ? 2.9 : 1.05 + rnd() * .5, off: (rnd() - .5) * 1.4, o: { seed: 10 + i, female: i % 2 === 1, age: i % 9 === 4 ? 10 : i % 7 === 3 ? 72 : 22 + (i * 7) % 35, worker: i === 6 } });
    }
  }
  var famKey = '';
  function family() {
    var s = game.s;
    /* only rebuild when the household or friends actually change, so nobody jumps mid-chat */
    var key = [s.rng === 0 ? 0 : '', s.name, E.age(s), s.parents.alive, s.married, s.partner && s.partner.name, s.kids.map(function (c) { return c.name + Math.floor(c.age / 12); }).join(), s.friends.map(function (f) { return f.id; }).join()].join('/');
    if (key === famKey && game.npcs.some(function (n) { return n.kind === 'family' || n.kind === 'friend'; })) return;
    famKey = key;
    drop(function (n) { return n.kind === 'family' || n.kind === 'friend'; });
    var P = world.places.home, at = function (lx, lz) { var p = P.toWorld(lx, lz); return { x: p[0], z: p[1] }; };
    var look = function (name) { var h = 0; for (var i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) % 997; return h; };
    var homeSpots = [[1.2, .2], [-1.6, 1.4], [.2, -2.4], [-2.4, -.6], [1.4, 3.4], [-1, 3.8]], k = 0;
    var atHome = function (o) { var q = homeSpots[k++ % homeSpots.length]; var p = at(q[0], q[1]); npc(Object.assign({ kind: 'family', x: p.x, z: p.z, yaw: P.yaw, place: 'home' }, o)); };
    if (s.parents.alive && E.age(s) < 22) {
      atHome({ name: '妈妈|Mum', who: 'parent', o: { female: true, look: 1, seed: 8, tone: '', age: Math.min(75, E.age(s) + 28) } });
      atHome({ name: '爸爸|Dad', who: 'parent', o: { female: false, look: 1, seed: 9, tone: '', age: Math.min(78, E.age(s) + 31) } });
    }
    if (s.partner && s.married) atHome({ name: s.partner.name, who: 'partner', o: { female: s.partner.g === 'f', seed: look(s.partner.name), age: E.age(s) } });
    s.kids.forEach(function (c) { var a = Math.floor(c.age / 12); if (a >= 2 && a < 22) atHome({ name: c.name, who: 'kid', o: { female: c.g === 'f', seed: look(c.name), age: a } }); });
    var meet = [[7, 9], [-6, 8], [10, -8], [-9, -4], [12, 10], [-11, 8], [4, -9], [-3, 11]];
    s.friends.forEach(function (f, i) {
      var p = meet[i % meet.length];
      npc({ kind: 'friend', x: p[0], z: p[1], yaw: Math.atan2(-p[0], -p[1]), name: f.name, fid: f.id, o: { female: f.g === 'f', seed: look(f.name), age: f.age } });
    });
    if (s.partner && !s.married) npc({ kind: 'friend', x: 2.5, z: 7.8, yaw: 0, name: s.partner.name, partner: true, o: { female: s.partner.g === 'f', seed: look(s.partner.name), age: E.age(s) } });
  }

  function updateNpcs(dt) {
    var made = 0;
    for (var i = 0; i < game.npcs.length; i++) {
      var n = game.npcs[i];
      if (n.kind === 'walker') {
        var t = n.path[n.i], tx = t[0] + n.off, tz = t[1] + n.off, dx = tx - n.x, dz = tz - n.z, d = Math.hypot(dx, dz);
        var near = Math.hypot(n.x - pos.x, n.z - pos.z);
        /* wait at the kerb for cars */
        var blocked = false;
        for (var c = 0; c < world.cars.length; c++) { var q = world.cars[c]; var ax = q.x - n.x, az = q.z - n.z; var fwd = ax * (dx / (d || 1)) + az * (dz / (d || 1)); if (fwd > .3 && fwd < 3.4 && Math.hypot(ax, az) < 3.6) { blocked = true; break; } }
        if (near < 1) blocked = true;
        n.speed = blocked ? 0 : n.v;
        if (d < .4) { n.i = (n.i + n.dir + n.path.length) % n.path.length; }
        else if (!blocked) { n.x += dx / d * n.v * dt; n.z += dz / d * n.v * dt; n.yaw += angle(Math.atan2(dx, dz) - n.yaw) * Math.min(1, dt * 6); }
      }
      var dist = Math.hypot(n.x - pos.x, n.z - pos.z), show = dist < (game.quality === 'high' ? 55 : 32);
      if (show && !n.h && made < 2) { n.h = new H.Human(n.o); n.h.root.position.set(n.x, 0, n.z); scene.add(n.h.root); made++; }
      if (!n.h) continue;
      n.h.root.visible = show;
      if (!show) continue;
      n.h.dist = dist; n.h.speed = n.speed;
      var yaw = n.yaw;
      if (n.kind !== 'walker' && dist < 3.4 && !n.sit) {
        yaw = Math.atan2(pos.x - n.x, pos.z - n.z);
        if (!n.greeted) { n.greeted = 1; n.wave = 1.6; }
      } else if (dist > 6) n.greeted = 0;
      if (n.wave > 0) n.wave -= dt;
      n.h.pose = n.sit ? 'sit' : n.wave > 0 ? 'wave' : n.kind === 'staff' && n.place !== 'mall' && (i % 2) ? 'work' : 'stand';
      n.h.root.position.set(n.x, n.sit ? -.04 : 0, n.z);
      n.h.root.rotation.y += angle(yaw - n.h.root.rotation.y) * Math.min(1, dt * 6);
      n.h.update(dt);
    }
  }

  /* floating name tags you can tap */
  function labels() {
    var v = new T.Vector3(), w = game.host.clientWidth, h = game.host.clientHeight;
    for (var i = 0; i < game.npcs.length; i++) {
      var n = game.npcs[i]; if (!n.name) continue;
      var dist = Math.hypot(n.x - pos.x, n.z - pos.z), show = n.h && dist < 9 && !game.paused;
      if (show) { v.set(n.x, (n.sit ? 1.45 : n.h.height + .28), n.z).project(camera); show = v.z < 1 && Math.abs(v.x) < .95 && v.y < .9 && v.y > -.8; }
      /* don't show names through walls */
      if (show && n.place && game.inside !== n.place) show = false;
      if (!show) { if (n.label) n.label.style.display = 'none'; continue; }
      if (!n.label) { n.label = document.createElement('button'); n.label.className = 'tag ' + n.kind; n.label.type = 'button'; labelsEl.appendChild(n.label); (function (m) { m.label.onclick = function () { game.onPerson && game.onPerson(m); }; })(n); }
      n.label.style.display = '';
      n.label.textContent = (n.kind === 'friend' ? '💬 ' : '') + G.LSUI.t(n.name);
      n.label.style.transform = 'translate(-50%,-100%) translate(' + ((v.x + 1) / 2 * w) + 'px,' + ((1 - v.y) / 2 * h) + 'px)';
    }
  }

  /* ---------- controls ---------- */
  function controls(el) {
    var drag = null;
    el.addEventListener('pointerdown', function (e) { drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { el.setPointerCapture(e.pointerId); } catch (x) {} });
    el.addEventListener('pointermove', function (e) { if (!drag || e.pointerId !== drag.id) return; game.yaw -= (e.clientX - drag.x) * .0058; game.pitch = clamp(game.pitch - (e.clientY - drag.y) * .0045, game.first ? -1.1 : -.9, game.first ? 1.1 : .12); drag.x = e.clientX; drag.y = e.clientY; game.dragging = 1.2; });
    var up = function (e) { if (drag && e.pointerId === drag.id) drag = null; };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    G.addEventListener('keydown', function (e) { if (/INPUT|TEXTAREA|SELECT/.test((e.target || {}).tagName)) return; keys[e.code] = true; if (/^Arrow|Space/.test(e.code)) e.preventDefault(); if (e.code === 'KeyV') game.toggleView(); if (e.code === 'KeyE' || e.code === 'Enter') game.onUse && game.onUse(); if (e.code === 'KeyM') game.onMap && game.onMap(); if (e.code === 'Escape') game.onEscape && game.onEscape(); });
    G.addEventListener('keyup', function (e) { keys[e.code] = false; });
    G.addEventListener('blur', function () { keys = {}; stick.x = stick.y = 0; });
  }
  game.joystick = function (el) {
    var id = null, knob = el.firstElementChild;
    var move = function (e) { var r = el.getBoundingClientRect(), x = (e.clientX - r.left - r.width / 2) / (r.width / 2), y = (e.clientY - r.top - r.height / 2) / (r.height / 2), m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } stick.x = x; stick.y = y; knob.style.transform = 'translate(' + x * 34 + 'px,' + y * 34 + 'px)'; };
    var end = function (e) { if (e.pointerId !== id) return; id = null; stick.x = stick.y = 0; knob.style.transform = ''; };
    el.addEventListener('pointerdown', function (e) { id = e.pointerId; try { el.setPointerCapture(id); } catch (x) {} move(e); e.preventDefault(); });
    el.addEventListener('pointermove', function (e) { if (e.pointerId === id) move(e); });
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  };
  game.toggleView = function () { game.first = !game.first; game.pitch = game.first ? 0 : -.16; };

  function input() {
    var x = stick.x, y = stick.y;
    if (keys.KeyA || keys.ArrowLeft) x -= 1; if (keys.KeyD || keys.ArrowRight) x += 1;
    if (keys.KeyW || keys.ArrowUp) y -= 1; if (keys.KeyS || keys.ArrowDown) y += 1;
    var m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; }
    return { x: x, y: y, m: Math.min(1, m), run: game.run || keys.ShiftLeft || keys.ShiftRight };
  }
  /* slide along walls */
  function collide(x, z, r, ignore) {
    var C = world.colliders;
    for (var it = 0; it < 2; it++) for (var i = 0; i < C.length; i++) {
      var b = C[i]; if (x < b.x0 - r || x > b.x1 + r || z < b.z0 - r || z > b.z1 + r) continue;
      var nx = clamp(x, b.x0, b.x1), nz = clamp(z, b.z0, b.z1), dx = x - nx, dz = z - nz, d = Math.hypot(dx, dz);
      if (d >= r) continue;
      if (d > 1e-4) { x = nx + dx / d * r; z = nz + dz / d * r; }
      else { var l = x - b.x0, ri = b.x1 - x, t = z - b.z0, bt = b.z1 - z, m = Math.min(l, ri, t, bt); if (m === l) x = b.x0 - r; else if (m === ri) x = b.x1 + r; else if (m === t) z = b.z0 - r; else z = b.z1 + r; }
    }
    return [clamp(x, -95, 95), clamp(z, -95, 95)];
  }
  game.collide = collide;
  /* your parked car is solid too */
  function aroundCar(x, z) {
    var c = game.car; if (!c || game.driving) return [x, z];
    var dx = x - c.x, dz = z - c.z, fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), lon = dx * fx + dz * fz, lat = dx * fz - dz * fx;
    var bike = game.carKey === 'moto', hl = (bike ? .9 : 2.35) + .3, hw = (bike ? .35 : .95) + .3;
    if (Math.abs(lon) >= hl || Math.abs(lat) >= hw) return [x, z];
    if (hl - Math.abs(lon) < hw - Math.abs(lat)) lon = hl * (lon < 0 ? -1 : 1); else lat = hw * (lat < 0 ? -1 : 1);
    return [c.x + fx * lon + fz * lat, c.z + fz * lon - fx * lat];
  }

  game.placeAt = function (x, z) {
    for (var id in world.places) { var P = world.places[id]; if (Math.abs(x - P.x) < P.hx && Math.abs(z - P.z) < P.hz) return id; }
    return null;
  };
  game.teleport = function (id) {
    var P = world.places[id]; if (!P) return;
    if (game.driving) { game.exitCar(); }
    var sp = world.spots.filter(function (p) { return p.place === id; })[0];
    var p = P.inside; if (id === 'home') p = P.inside; else if (id === 'park') p = [7, 7];
    var q = collide(p[0], p[1], .4);
    pos.set(q[0], 0, q[1]);
    var look = { x: P.x, z: P.z };
    if (P.toWorld && id !== 'home') { var far = P.toWorld(0, -P.d / 2); look = { x: far[0], z: far[1] }; }
    game.yaw = Math.atan2(-(look.x - pos.x), -(look.z - pos.z)); game.face = Math.atan2(look.x - pos.x, look.z - pos.z); game.pitch = -.16;
  };

  game.canDrive = function () { return game.car && !game.driving && Math.hypot(game.car.x - pos.x, game.car.z - pos.z) < 3.6; };
  game.enterCar = function () { if (!game.canDrive()) return; game.driving = true; game.car.v = 0; game.yaw = game.car.yaw + PI; if (me) me.root.visible = false; };
  game.exitCar = function () {
    if (!game.driving) return; game.driving = false; var c = game.car; c.v = 0;
    var q = collide(c.x + Math.cos(c.yaw) * 1.9, c.z - Math.sin(c.yaw) * 1.9, .4); pos.set(q[0], 0, q[1]);
    if (me) me.root.visible = !game.first;
  };
  game.bringCar = function () { if (!game.car) return false; var best = null; [[-32, 0], [32, 0], [0, -32], [0, 32]].forEach(function (r) { var x = r[0] ? r[0] + (r[0] > 0 ? 3 : -3) : clamp(pos.x, -88, 88), z = r[1] ? r[1] + (r[1] > 0 ? 3 : -3) : clamp(pos.z, -88, 88); var d = Math.hypot(x - pos.x, z - pos.z); if (!best || d < best.d) best = { x: x, z: z, d: d, yaw: r[0] ? 0 : PI / 2 }; }); game.car.x = best.x; game.car.z = best.z; game.car.yaw = best.yaw; game.car.v = 0; myCar.position.set(best.x, 0, best.z); myCar.rotation.y = best.yaw; game.yaw = Math.atan2(pos.x - best.x, pos.z - best.z); return true; };

  function drive(dt, inp) {
    var c = game.car, C = D.cars[game.carKey], max = C.speed;
    var gas = -inp.y;
    var want = gas > .08 ? max * gas : gas < -.08 ? 4 * gas : 0;
    var rate = Math.abs(want) < Math.abs(c.v) || want * c.v < 0 ? 16 : 6;
    c.v += clamp(want - c.v, -rate * dt, rate * dt);
    var turn = -inp.x * clamp(Math.abs(c.v) / 4, 0, 1) * (1.8 - Math.min(1, Math.abs(c.v) / max) * .8) * (c.v < 0 ? -1 : 1);
    c.yaw += turn * dt;
    var nx = c.x + Math.sin(c.yaw) * c.v * dt, nz = c.z + Math.cos(c.yaw) * c.v * dt;
    var fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), half = C.style === 'moto' ? .6 : 1.4, rad = C.style === 'moto' ? .5 : 1.05;
    var hit = false;
    [half, -half].forEach(function (o) { var q = collide(nx + fx * o, nz + fz * o, rad); var ex = q[0] - (nx + fx * o), ez = q[1] - (nz + fz * o); if (Math.abs(ex) > 1e-3 || Math.abs(ez) > 1e-3) { nx += ex; nz += ez; hit = true; } });
    world.cars.forEach(function (o) { var dx = nx - o.x, dz = nz - o.z, d = Math.hypot(dx, dz); if (d < 2.6 && d > 1e-3) { nx += dx / d * (2.6 - d); nz += dz / d * (2.6 - d); hit = true; } });
    if (hit) c.v *= .82;
    c.x = nx; c.z = nz; myCar.position.set(nx, 0, nz); myCar.rotation.y = c.yaw; myCar.userData.roll(c.v * dt);
    pos.set(nx, 0, nz);
    if (!game.dragging || game.dragging <= 0) game.yaw += angle(c.yaw + PI - game.yaw) * Math.min(1, dt * 2.6);
  }

  var camT = new T.Vector3(), camP = new T.Vector3();
  function segBox(ax, az, bx, bz, b) {
    var t0 = 0, t1 = 1, d = [bx - ax, bz - az], o = [ax, az], lo = [b.x0 - .25, b.z0 - .25], hi = [b.x1 + .25, b.z1 + .25];
    for (var i = 0; i < 2; i++) { if (Math.abs(d[i]) < 1e-6) { if (o[i] < lo[i] || o[i] > hi[i]) return 1; continue; } var u = (lo[i] - o[i]) / d[i], v = (hi[i] - o[i]) / d[i]; if (u > v) { var s = u; u = v; v = s; } t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 > t1) return 1; }
    return t0 > 0 ? t0 : 1;
  }
  function placeCamera(dt) {
    var h = game.driving ? 1.5 : me ? me.height * .86 : 1.5;
    var cy = Math.cos(game.pitch), sy = Math.sin(game.pitch), fx = -Math.sin(game.yaw) * cy, fz = -Math.cos(game.yaw) * cy;
    if (game.first && !game.driving) {
      camera.position.set(pos.x, h + .03, pos.z); camT.set(pos.x + fx, h + .03 + sy, pos.z + fz); camera.lookAt(camT);
    } else {
      var inside = !!game.inside && game.inside !== 'park';
      var dist = game.driving ? 8.5 : inside ? 5.4 : me ? 2.1 + me.height * 1.4 : 4.5;
      var pitch = game.pitch - (inside ? .42 : game.driving ? .1 : 0);
      var c2 = Math.cos(pitch), s2 = Math.sin(pitch);
      var tx = pos.x, ty = h + (game.first && game.driving ? 0 : .12), tz = pos.z;
      var bx = tx + Math.sin(game.yaw) * c2 * dist, bz = tz + Math.cos(game.yaw) * c2 * dist, by = Math.max(.5, ty - s2 * dist);
      if (!inside) {
        var t = 1, C = world.colliders;
        for (var i = 0; i < C.length; i++) { var b = C[i]; if (b.x1 - b.x0 < 2.5 && b.z1 - b.z0 < 2.5) continue; if (by > 3.6) continue; t = Math.min(t, segBox(tx, tz, bx, bz, b)); }
        t = Math.max(t, .18); bx = tx + (bx - tx) * t; bz = tz + (bz - tz) * t; by = ty + (by - ty) * t + (1 - t) * .8;
      }
      /* rise above your parked car instead of looking from inside it */
      if (game.car && !game.driving && Math.hypot(bx - game.car.x, bz - game.car.z) < 2.9) by = Math.max(by, 2.9);
      camP.set(bx, by, bz); camera.position.lerp(camP, Math.min(1, dt * 14));
      if (camera.position.distanceTo(camP) > 12) camera.position.copy(camP);
      camT.set(tx, ty + (game.driving ? .2 : 0), tz); camera.lookAt(camT);
    }
  }

  /* ---------- weather and time ---------- */
  var ODDS = [['clear', .46], ['cloudy', .25], ['rain', .17], ['storm', .07], ['fog', .05]];
  function weather(dt) {
    if (game.weatherLock) { game.weather = game.weatherLock; return; }
    game.weatherLeft -= dt; if (game.weatherLeft > 0) return;
    var r = Math.random(), i = 0; while (i < ODDS.length - 1 && (r -= ODDS[i][1]) > 0) i++;
    game.weather = ODDS[i][0]; game.weatherLeft = 60 + Math.random() * 90;
  }
  game.passHours = function (h) { game.hour = (game.hour + h) % 24; };
  game.act = function (pose, secs) { if (me && !game.driving) { game.pose = pose; game.poseT = secs || 1.8; } };

  /* ---------- the loop ---------- */
  function loop(now) {
    requestAnimationFrame(loop);
    var dt = Math.min(.06, Math.max(0, (now - last) / 1000)); last = now;
    if (document.hidden || !game.s) return;
    game.tick(dt);
  }
  game.tick = function (dt) {
    simT += dt;
    var inp = game.paused ? { x: 0, y: 0, m: 0 } : input();
    if (game.dragging > 0) game.dragging -= dt;
    game.hour = (game.hour + dt / 20) % 24;
    weather(dt);
    var speed = 0;
    if (game.driving) drive(dt, inp);
    else if (inp.m > .08) {
      var fx = -Math.sin(game.yaw), fz = -Math.cos(game.yaw), rx = -fz, rz = fx;
      var mx = fx * -inp.y + rx * inp.x, mz = fz * -inp.y + rz * inp.x, mm = Math.hypot(mx, mz) || 1;
      var v = (inp.run ? 6.2 : 3.1) * inp.m * (me && me.age < 13 ? .82 : me && me.age > 70 ? .7 : 1);
      var steps = Math.ceil(v * dt / .15), px = pos.x, pz = pos.z;
      for (var k = 0; k < steps; k++) { var q = collide(px + mx / mm * v * dt / steps, pz + mz / mm * v * dt / steps, .32); q = aroundCar(q[0], q[1]); px = q[0]; pz = q[1]; }
      speed = Math.hypot(px - pos.x, pz - pos.z) / Math.max(dt, 1e-3);
      pos.x = px; pos.z = pz;
      game.face += angle(Math.atan2(mx, mz) - game.face) * Math.min(1, dt * 12);
      game.poseT = 0;
      if (!game.first && !(game.dragging > 0)) game.yaw += angle(Math.atan2(-mx, -mz) - game.yaw) * Math.min(1, dt * .55) * (1 - Math.abs(inp.x) * .4) * (inp.y > .5 ? 0 : 1);
    }
    /* inside a building? then open it up so you can see */
    var here = game.driving ? null : game.placeAt(pos.x, pos.z);
    game.inside = here;
    for (var id in world.places) { var P = world.places[id]; if (P.setView) P.setView(here === id, game.first); }
    world.indoors = !!here && here !== 'park' && game.first;
    if (me) {
      me.root.visible = !game.driving && !game.first;
      me.root.position.set(pos.x, 0, pos.z); me.root.rotation.y = game.face;
      me.speed = speed; me.dist = 3;
      if (game.poseT > 0) game.poseT -= dt;
      me.pose = game.poseT > 0 ? game.pose : 'stand';
      me.update(dt);
    }
    for (var u = 0; u < world.updates.length; u++) world.updates[u](dt, simT, pos);
    if (world.evoUpdate) world.evoUpdate(dt, simT);
    updateNpcs(dt);
    placeCamera(dt);
    var light = world.sky(dt, game.hour, game.weather, camera, camT.set(pos.x, 0, pos.z));
    game.light = light;
    placeCamera(0);
    R.render(scene, camera);
    labels();
    if (game.onFrame) game.onFrame(dt);
    saveT += dt; if (saveT > 8) { saveT = 0; game.save(); }
    /* drop quality on a phone that cannot keep up */
    frames++; fpsT += dt;
    if (fpsT > 4) { game.fps = frames / fpsT; if (game.fps < 20 && game.quality === 'high' && !store.get('ls360.qualitySet')) { if (++slow >= 3) { game.setQuality('low'); game.onSlow && game.onSlow(); } } else slow = 0; frames = 0; fpsT = 0; }
  };
})(window);
