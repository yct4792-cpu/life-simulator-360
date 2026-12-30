/* Lifelike people: rigged, motion-captured 3D humans (Microsoft Rocketbox, MIT licence, (c) 2020 Microsoft).
   Loader and animation adapted from the lifelike-3d-walk kit, for three.js r149 without a bundler. */
(function (G) {
  'use strict';
  var T = G.THREE, P3 = G.LSPeople = {};
  var TAU = Math.PI * 2;
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var sm = function (a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  var V = function (x, y, z) { return new T.Vector3(x || 0, y || 0, z || 0); };
  var bytes = function (s) { var b = atob(s), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; };
  var DATA = null, loading = null;
  P3.ready = function () { return !!DATA; };

  P3.load = function () {
    return loading || (loading = (async function () {
      var src = G.PEOPLE; if (!src) return;
      var bin = bytes(src.bin), chars = {};
      for (var id in src.chars) {
        var c = src.chars[id], tex = {};
        await Promise.all(Object.keys(c.tex).map(async function (k) {
          var img = new Image(); img.src = c.tex[k];
          await new Promise(function (res) { img.onload = res; img.onerror = res; });
          var t = new T.Texture(img); t.flipY = false; t.anisotropy = 4; t.needsUpdate = true;
          if (!/N$/.test(k)) t.encoding = T.sRGBEncoding;
          tex[k] = t;
        }));
        chars[id] = unpack(id, c, bin, tex);
      }
      var clips = {};
      for (var g in src.clips) {
        clips[g] = {};
        for (var name in src.clips[g]) {
          var q = src.clips[g][name], pos = new Float32Array(bin, q.pos[0], q.pos[1]), rot = {};
          for (var bone in q.rot) rot[bone] = Float32Array.from(new Int16Array(bin, q.rot[bone][0], q.rot[bone][1]), function (v) { return v / 32767; });
          clips[g][name] = { pos: pos, rot: rot, frames: q.frames, duration: (q.n - 1) / q.fps, step: q.step / q.fps, speed: q.speed };
        }
      }
      DATA = { chars: chars, clips: clips };
    })().catch(function (e) { console.warn('people', e && e.message); loading = null; }));
  };

  function unpack(id, c, bin, tex) {
    var n = c.n;
    var i16 = function (a) { return new Int16Array(bin, a[0], a[1]); };
    var u8 = function (a) { return new Uint8Array(bin, a[0], a[1]); };
    var pos = Float32Array.from(i16(c.pos), function (v) { return v / 8000; });
    var nrm = Float32Array.from(new Int8Array(bin, c.nrm[0], c.nrm[1]), function (v) { return v / 127; });
    var uv = Float32Array.from(i16(c.uv), function (v) { return v / 8192; });
    var joints = new Uint16Array(u8(c.joints)), weights = Float32Array.from(u8(c.weights), function (v) { return v / 255; });
    var morphs = Object.keys(c.morphs).map(function (name) {
      var ix = c.morphs[name][0], d = c.morphs[name][1];
      var a = new Float32Array(n * 3), I = new Uint16Array(bin, ix[0], ix[1]), D = i16(d);
      for (var k = 0; k < I.length; k++) for (var j = 0; j < 3; j++) a[I[k] * 3 + j] = D[k * 3 + j] / 400000;
      var at = new T.BufferAttribute(a, 3); at.name = name; return at;
    });
    var groups = {};
    for (var m in c.groups) groups[m] = new Uint16Array(bin, c.groups[m][0], c.groups[m][1]);
    var bones = c.bones, W = [];
    bones.forEach(function (b, i) {
      var p = b[1], t = b[2], q = b[3];
      var mm = new T.Matrix4().compose(V(t[0], t[1], t[2]), new T.Quaternion(q[0], q[1], q[2], q[3]), V(1, 1, 1));
      W[i] = p < 0 ? mm : W[p].clone().multiply(mm);
    });
    var where = {};
    bones.forEach(function (b, i) { where[b[0]] = V().setFromMatrixPosition(W[i]); });
    var attr = { position: new T.BufferAttribute(pos, 3), normal: new T.BufferAttribute(nrm, 3), uv: new T.BufferAttribute(uv, 2), skinIndex: new T.BufferAttribute(joints, 4), skinWeight: new T.BufferAttribute(weights, 4) };
    return { id: id, c: c, n: n, pos: pos, nrm: nrm, groups: groups, morphs: morphs, bones: bones, where: where, attr: attr, tex: tex, g: c.g, cache: {} };
  }

  var MATS = {};
  function skinMat(ch, m, tone) {
    var key = ch.id + m + tone;
    return MATS[key] || (MATS[key] = (function () {
      var o = { map: ch.tex[m] || null, roughness: m === 'head' ? .62 : m === 'helmet' ? .45 : .74, metalness: 0 };
      if (ch.tex[m + 'N']) { o.normalMap = ch.tex[m + 'N']; o.normalScale = new T.Vector2(.8, -.8); }
      if (m === 'opacity') { o.alphaTest = .42; o.side = T.DoubleSide; }
      var mat = new T.MeshStandardMaterial(o);
      if (tone && m !== 'opacity') mat.color.set(tone).convertSRGBToLinear();
      /* lift the faces a little so they are not lost in shade on a phone */
      if (o.map) { mat.emissive = new T.Color(1, 1, 1); mat.emissiveMap = o.map; mat.emissiveIntensity = .12; }
      return mat;
    })());
  }

  /* one group per texture; the head can come from another avatar, cut at the neck */
  function geometry(ch, names, keep) {
    var g = new T.BufferGeometry(), idx = [], start = 0, used = [];
    for (var k in ch.attr) g.setAttribute(k, ch.attr[k]);
    names.forEach(function (m) {
      var src = ch.groups[m]; if (!src) return;
      var list = [];
      for (var t = 0; t < src.length; t += 3) if (!keep || keep(src[t], src[t + 1], src[t + 2])) list.push(src[t], src[t + 1], src[t + 2]);
      if (!list.length) return;
      g.addGroup(start, list.length, used.length); start += list.length; used.push(m);
      for (var i = 0; i < list.length; i++) idx.push(list[i]);
    });
    g.setIndex(idx);
    g.morphAttributes.position = ch.morphs; g.morphTargetsRelative = true;
    g.userData.names = used;
    return g;
  }
  function avg(ch, a, b, c) { return (ch.pos[a * 3 + 1] + ch.pos[b * 3 + 1] + ch.pos[c * 3 + 1]) / 3; }

  /* [body, head]. Every body here is fully dressed; 'mb' only lends its head. */
  var MALE = [['mc', 'mb'], ['mc', 'mc'], ['mo', 'mo'], ['md', 'md'], ['mc', 'md'], ['md', 'mo'], ['mo', 'mc'], ['mo', 'mb'], ['md', 'mb']];
  var FEMALE = [['fc', 'fc'], ['fb', 'fb'], ['fc', 'fb'], ['fb', 'fc']];
  var TONES = ['', '', '#e8d4c4', '#d8c0ae', '#ffffff', '#cfe0ff', '#ffd9d0', '#d8f0d8'];

  var qa = new T.Quaternion(), qb = new T.Quaternion(), qc = new T.Quaternion(), qd = new T.Quaternion();
  var va = V(), vb = V();

  /* o: {female, seed, look, age, worker, tone} */
  function Human(o) {
    o = o || {};
    var seed = o.seed || 1, female = !!o.female;
    var set = female ? FEMALE : MALE, pick = o.worker ? ['mw', 'mw'] : set[(o.look != null ? o.look : seed) % set.length];
    /* the grey-haired head for older men */
    if (!female && !o.worker && o.age >= 62) pick = [pick[0], 'mo'];
    var ch = this.ch = DATA.chars[pick[0]], head = DATA.chars[pick[1]];
    this.clips = DATA.clips[ch.g];
    var bones = ch.bones.map(function (b) { var x = new T.Bone(); x.name = b[0]; x.position.fromArray(b[2]); x.quaternion.fromArray(b[3]); return x; });
    ch.bones.forEach(function (b, i) { if (b[1] >= 0) bones[b[1]].add(bones[i]); });
    bones[0].updateMatrixWorld(true);
    this.skeleton = new T.Skeleton(bones);
    var B = this.b = {}; bones.forEach(function (b) { B[b.name] = b; });
    this.root = new T.Group(); var inner = this.inner = new T.Group(); this.root.add(inner); inner.add(bones[0]);
    var swap = head !== ch, tone = o.tone != null ? o.tone : TONES[(seed * 3) % TONES.length];
    var key = swap ? 'swap' : 'own';
    var neck = ch.where.Bip01_Neck.y + .045;
    var body = ch.cache[key] || (ch.cache[key] = geometry(ch, Object.keys(ch.groups), swap ? function (a, b, c) { return avg(ch, a, b, c) <= neck; } : null));
    var self = this;
    this.meshes = [];
    function mesh(g, who) {
      var x = new T.SkinnedMesh(g, g.userData.names.map(function (m) { return skinMat(who, m, tone); }));
      x.bind(self.skeleton, new T.Matrix4());
      x.frustumCulled = false; x.castShadow = true; x.receiveShadow = false; inner.add(x); x.updateMorphTargets(); self.meshes.push(x); return x;
    }
    this.body = mesh(body, ch); this.head = this.body;
    if (swap) {
      var ny = head.where.Bip01_Neck.y + .045, d = ch.where.Bip01_Head.clone().sub(head.where.Bip01_Head);
      var hg = head.cache['head>' + ch.id] || (head.cache['head>' + ch.id] = (function () {
        var g = geometry(head, Object.keys(head.groups), function (a, b, c) { return avg(head, a, b, c) > ny; });
        var p = new Float32Array(head.pos.length);
        for (var i = 0; i < head.n; i++) { p[i * 3] = head.pos[i * 3] + d.x; p[i * 3 + 1] = head.pos[i * 3 + 1] + d.y; p[i * 3 + 2] = head.pos[i * 3 + 2] + d.z; }
        g.setAttribute('position', new T.BufferAttribute(p, 3));
        /* the head's bone numbers are translated to this skeleton by name */
        var map = head.bones.map(function (b) { var j = ch.bones.findIndex(function (q) { return q[0] === b[0]; }); return j < 0 ? ch.bones.findIndex(function (q) { return q[0] === 'Bip01_Head'; }) : j; });
        var si = new Uint16Array(head.attr.skinIndex.array.length); for (var k = 0; k < si.length; k++) si[k] = map[head.attr.skinIndex.array[k]];
        g.setAttribute('skinIndex', new T.BufferAttribute(si, 4));
        return g;
      })());
      this.head = mesh(hg, head);
    }
    this.female = female;
    this.setAge(o.age != null ? o.age : 30, seed);
    this.idle = seed % 3 ? 'idle' : 'look';
    this.phase = (seed * 1.7) % 10; this.t = this.phase; this.speed = 0; this.pose = 'stand'; this.talk = 0; this.blink = 1 + seed % 4; this.smile = 0; this.dist = 0; this.pending = 0; this.skip = 0;
    this.mi = this.head.morphTargetDictionary || {};
    this.clipName = null; this.play('breathe', 0); this.time = (seed * .37) % this.clip.duration;
    this.update(.001);
  }
  P3.Human = Human;

  Human.prototype.setAge = function (age, seed) {
    this.age = age;
    var ch = this.ch, full = this.female ? 1.64 : 1.75;
    var tall = age >= 18 ? full : age >= 13 ? full * (.86 + (age - 13) * .028) : 1.0 + Math.max(0, age - 4) * .056;
    if (age > 70) tall *= .96;
    var k = tall / ch.c.height;
    this.inner.scale.set(k, k, k); this.inner.position.y = -ch.c.foot * k;
    this.scaleK = k; this.hip = ch.c.hip;
    var headScale = age >= 18 ? 1 : age >= 13 ? 1.07 : 1.4 - Math.max(0, age - 6) * .035;
    if (age < 13) this.inner.scale.x *= 1.06;
    this.b.Bip01_Head.scale.setScalar(headScale);
    this.height = tall;
  };
  Human.prototype.play = function (name, blend) {
    if (blend == null) blend = .3;
    if (name === this.clipName || !this.clips[name]) return;
    if (this.clipName) { this.from = { q: {}, p: this.b.Bip01_Pelvis.position.clone() }; for (var n in this.clip.rot) if (this.b[n]) this.from.q[n] = this.b[n].quaternion.clone(); }
    this.clipName = name; this.clip = this.clips[name]; this.fade = 0; this.blendFor = blend;
    this.time = name === 'wave' || name === 'cheer' || name === 'clap' ? 0 : (this.phase || 0) % this.clip.duration;
  };
  Human.prototype.sample = function () {
    var c = this.clip, f = clamp(this.time / c.step, 0, c.frames - 1), i = Math.min(Math.floor(f), c.frames - 2), k = clamp(f - i, 0, 1);
    for (var n in c.rot) {
      var a = c.rot[n], b = this.b[n]; if (!b) continue;
      if (a.length === 4) b.quaternion.fromArray(a);
      else b.quaternion.fromArray(a, i * 4).slerp(qc.fromArray(a, (i + 1) * 4), k);
    }
    var p = this.b.Bip01_Pelvis, P = c.pos, j = i + 1;
    p.position.set(P[i * 3] + (P[j * 3] - P[i * 3]) * k, P[i * 3 + 1] + (P[j * 3 + 1] - P[i * 3 + 1]) * k, P[i * 3 + 2] + (P[j * 3 + 2] - P[i * 3 + 2]) * k).multiplyScalar(this.hip);
    if (this.fade < this.blendFor && this.from) {
      var w = 1 - sm(0, 1, this.fade / this.blendFor);
      for (var m in this.from.q) this.b[m].quaternion.slerp(this.from.q[m], w);
      p.position.lerp(this.from.p, w);
    }
  };
  Human.prototype.turn = function (name, ax, ay, az, angle) {
    var b = this.b['Bip01_' + name]; this.root.getWorldQuaternion(qd); va.set(ax, ay, az).applyQuaternion(qd); qa.setFromAxisAngle(va, angle);
    b.getWorldQuaternion(qb); b.parent.getWorldQuaternion(qc).invert();
    b.quaternion.copy(qc.multiply(qa.multiply(qb))); b.updateMatrixWorld(true);
  };
  Human.prototype.update = function (dt) {
    this.t += dt; this.pending += dt;
    var every = this.dist > 40 ? 4 : this.dist > 20 ? 2 : 1;
    if (this.clipName && ++this.skip < every) return;
    this.skip = 0; dt = this.pending; this.pending = 0;
    for (var m = 0; m < this.meshes.length; m++) this.meshes[m].castShadow = this.dist < 25;
    var p = this.pose, v = this.speed, name = 'breathe', rate = 1;
    if (p === 'sit') name = 'sit';
    else if (v > .08) { name = v > 2.6 ? 'run' : 'walk'; var c = this.clips[name]; rate = clamp(v / (c.speed * this.hip * this.scaleK), .55, 1.8); }
    else if (p === 'wave' || p === 'cheer' || p === 'clap' || p === 'work') name = p;
    else if (this.talk > 0) name = 'talk';
    else if (p === 'stand') name = this.idle;
    this.play(name, name === 'walk' || name === 'run' ? .22 : .35);
    this.time += dt * rate; this.fade += dt;
    var d = this.clip.duration; if (this.time > d) this.time %= d;
    this.sample();
    if (this.age > 68) { this.root.updateMatrixWorld(true); this.turn('Spine', 1, 0, 0, .16); this.turn('Head', 1, 0, 0, -.08); }
    if (this.talk > 0) this.talk -= dt;
    if (this.dist < 9) this.face(dt, p);
  };
  Human.prototype.face = function (dt, p) {
    var inf = this.head.morphTargetInfluences, I = this.mi; if (!inf) return;
    this.blink -= dt; var lid = this.blink < .16 ? Math.sin(clamp((.16 - this.blink) / .16, 0, 1) * Math.PI) : 0;
    if (this.blink < 0) this.blink = 1.8 + Math.random() * 3.4;
    var mouth = this.talk > 0 ? Math.max(0, Math.sin(this.t * 13)) * .5 : 0;
    if (I.aa != null) inf[I.aa] = mouth;
    this.smile += ((p === 'wave' || p === 'cheer' ? .6 : this.talk > 0 ? .25 : .08) - this.smile) * Math.min(1, dt * 4);
    if (I.blinkL != null) inf[I.blinkL] = inf[I.blinkR] = .05 + lid * .95;
    if (I.smileL != null) inf[I.smileL] = inf[I.smileR] = this.smile;
  };
  Human.prototype.dispose = function () { this.skeleton.dispose(); if (this.root.parent) this.root.parent.remove(this.root); };
})(window);
