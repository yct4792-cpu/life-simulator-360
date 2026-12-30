/* Life Simulator 360 — screens, panels, dashboard and buttons. */
(function (G) {
  'use strict';
  var D = G.LSData, E = G.LSEcon, A = G.LSActions, V = G.LSEvents, O = A.ops, game = G.LSGame;
  var UI = G.LSUI = {};
  var doc = document, $ = function (s, el) { return (el || doc).querySelector(s); };
  var lang = game.store.get('ls360.lang') || (/^zh/i.test(navigator.language || '') ? 'zh' : 'en');
  var t = UI.t = function (s) { if (s == null) return ''; return lang === 'zh' ? E.zh(s) : E.en(s); };
  var T2 = function (zh, en) { return lang === 'zh' ? zh : en; };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var x = function (s) { return esc(t(s)); };
  var rm = function (v) { var a = Math.abs(v), s = a >= 1e7 ? (a / 1e6).toFixed(1) + 'M' : Math.round(a).toLocaleString('en-US'); return (v < -0.5 ? '−' : '') + 'RM' + s; };
  var short = function (v) { var a = Math.abs(v), s = a >= 1e9 ? (a / 1e9).toFixed(1) + 'B' : a >= 1e6 ? (a / 1e6).toFixed(2) + 'M' : a >= 1e4 ? (a / 1e3).toFixed(1) + 'k' : Math.round(a) + ''; return (v < -0.5 ? '−' : '') + 'RM' + s; };
  var pct = function (v) { return Math.round(v) + '%'; };
  var bar = function (v, color) { return '<i class="bar"><i style="width:' + Math.max(0, Math.min(100, v)) + '%;background:' + color + '"></i></i>'; };
  var btn = function (a, label, o) { o = o || {}; return '<button type="button" class="b ' + (o.cls || '') + '" data-a="' + esc(a) + '"' + (o.off ? ' disabled' : '') + '>' + label + '</button>'; };
  var S = function () { return game.s; };
  var sheet = null, sheetArg = null, el = {}, modalQ = [];

  /* ---------- sound ---------- */
  var ac = null, rainGain = null, chirpAt = 0;
  function audio() {
    if (ac || !game.sound) return ac;
    try {
      ac = new (G.AudioContext || G.webkitAudioContext)();
      var len = ac.sampleRate * 2, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0); for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      var src = ac.createBufferSource(); src.buffer = buf; src.loop = true; var f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1400; rainGain = ac.createGain(); rainGain.gain.value = 0; src.connect(f); f.connect(rainGain); rainGain.connect(ac.destination); src.start();
    } catch (e) { ac = null; }
    return ac;
  }
  function tone(freq, dur, delay, type, vol) { if (!game.sound || !ac) return; var o = ac.createOscillator(), g = ac.createGain(), at = ac.currentTime + (delay || 0); o.type = type || 'sine'; o.frequency.value = freq; g.gain.setValueAtTime(vol || .08, at); g.gain.exponentialRampToValueAtTime(.001, at + dur); o.connect(g); g.connect(ac.destination); o.start(at); o.stop(at + dur); }
  var sfx = { ok: function () { tone(660, .12); tone(880, .18, .09); }, no: function () { tone(220, .2, 0, 'square', .04); }, coin: function () { tone(1040, .08, 0, 'triangle'); tone(1560, .2, .07, 'triangle'); }, big: function () { [523, 659, 784, 1046].forEach(function (f, i) { tone(f, .3, i * .1, 'triangle'); }); } };
  function ambient() {
    if (!ac) return;
    var wet = game.sound && (game.weather === 'rain' || game.weather === 'storm');
    rainGain.gain.setTargetAtTime(wet ? (game.weather === 'storm' ? .09 : .05) * (game.inside && game.inside !== 'park' ? .4 : 1) : 0, ac.currentTime, .8);
    if (game.sound && game.light && game.light.day > .6 && !wet && Date.now() > chirpAt) { chirpAt = Date.now() + 2500 + Math.random() * 6000; var f = 2400 + Math.random() * 1400; for (var i = 0; i < 3; i++) tone(f + i * 180, .06, i * .09, 'sine', .018); }
  }

  /* ---------- toast ---------- */
  var toastT = null;
  function toast(msg, tip) { var n = el.toast; n.innerHTML = '<b>' + esc(t(msg)) + '</b>' + (tip ? '<small>💡 ' + esc(t(tip)) + '</small>' : ''); n.hidden = false; clearTimeout(toastT); toastT = setTimeout(function () { n.hidden = true; }, Math.min(8000, 2600 + (t(msg).length + (tip ? t(tip).length : 0)) * 55)); }
  UI.toast = toast;

  /* ---------- the shell ---------- */
  function build() {
    var app = $('#app');
    app.innerHTML = '<header id="hud"></header>' +
      '<div id="view"><div id="gl"></div><div id="labels"></div><div id="fade" hidden></div>' +
      '<div id="stick" aria-label="joystick"><i></i></div>' +
      '<div id="side"><button type="button" data-a="view" aria-label="view">👁</button><button type="button" data-a="run" aria-label="run">🏃</button></div>' +
      '<button type="button" id="use" data-a="use" hidden></button><button type="button" id="next" data-a="next"></button>' +
      '<div id="toast" hidden></div><section id="sheet" hidden></section></div>' +
      '<nav></nav><div id="modal" hidden></div><div id="cover"></div>';
    ['hud', 'gl', 'labels', 'fade', 'stick', 'use', 'next', 'toast', 'sheet', 'modal', 'cover', 'view', 'side'].forEach(function (id) { el[id] = $('#' + id); });
    el.nav = $('nav');
    nav();
  }
  var TABS = [['map', '🗺️', '地图|Map'], ['do', '🎯', '行动|Actions'], ['life', '📊', '人生|My life'], ['people', '👪', '关系|People'], ['more', '⚙️', '更多|More']];
  function nav() { el.nav.innerHTML = TABS.map(function (tb) { return '<button type="button" data-a="tab:' + tb[0] + '" class="' + (sheet === tb[0] ? 'on' : '') + '"><span class="ic">' + tb[1] + '</span><span class="tx">' + x(tb[2]) + '</span></button>'; }).join(''); }

  var W_ICON = { clear: '☀️', cloudy: '⛅', rain: '🌧️', storm: '⛈️', fog: '🌫️' };
  function clock() { var h = Math.floor(game.hour), m = Math.floor((game.hour % 1) * 6) * 10; var icon = W_ICON[game.weather]; if (icon === '☀️' && (game.hour < 6 || game.hour > 19)) icon = '🌙'; return icon + ' ' + (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m; }
  function hud() {
    var s = S(); if (!s) return;
    var mini = function (e, v, c) { return '<span class="m" title="' + Math.round(v) + '">' + e + bar(v, c) + '</span>'; };
    var html = '<div class="r1"><button type="button" class="who" data-a="tab:life"><b>' + x(s.name) + '</b> <small>' + E.age(s) + T2('岁', ' yrs') + ' · ' + E.year(s) + '</small></button>' +
      '<button type="button" class="cash" data-a="tab:life">💰 ' + short(s.cash + s.savings) + '</button>' +
      '<button type="button" class="lang" data-a="lang">' + (lang === 'zh' ? 'EN' : '中') + '</button></div>' +
      '<div class="r2">' + mini('❤️', s.health, '#e5484d') + mini('😊', s.happy, '#f5a623') + mini('😰', s.stress, '#7c6cf0') + '<span class="clk">' + clock() + '</span></div>';
    if (html !== el.hud.innerHTML_) { el.hud.innerHTML = html; el.hud.innerHTML_ = html; }
    var st = E.stage(s), m = E.turnMonths(s);
    var nx = '⏭ ' + (m === 3 ? T2('过3个月', '3 months') : T2('过半年', '6 months')) + ' <small>⚡' + s.ap + '/' + E.apMax(s) + '</small>';
    if (el.next.innerHTML_ !== nx) { el.next.innerHTML = nx; el.next.innerHTML_ = nx; }
    el.next.classList.toggle('spent', s.ap === 0);
  }

  /* ---------- the context button ---------- */
  var useWhat = null;
  function nearUse() {
    var w = game.world, p = game.pos;
    if (game.driving) return { k: 'exit', label: '🅿️ ' + T2('下车', 'Get out') };
    if (game.canDrive()) return { k: 'drive', label: '🚗 ' + T2('开车', 'Drive') };
    var best = null;
    w.spots.forEach(function (sp) { var d = Math.hypot(sp.x - p.x, sp.z - p.z); if (d < sp.r && (!best || d < best.d) && (sp.place === 'park' || game.inside === sp.place)) best = { d: d, sp: sp }; });
    if (best) return { k: 'spot', sp: best.sp, label: best.sp.label ? esc(t(best.sp.label)) : D.places[best.sp.place].e + ' ' + x(D.places[best.sp.place].n) };
    if (game.inside) return { k: 'place', place: game.inside, label: D.places[game.inside].e + ' ' + x(D.places[game.inside].n) };
    for (var id in w.places) { var P = w.places[id]; if (P.door && !P.open && Math.hypot(P.door[0] - p.x, P.door[1] - p.z) < 3) return { k: 'place', place: id, label: D.places[id].e + ' ' + x(D.places[id].n) }; }
    return null;
  }
  function useButton() {
    var u = sheet || !S() ? null : nearUse(); useWhat = u;
    el.use.hidden = !u;
    if (u && el.use.innerHTML_ !== u.label) { el.use.innerHTML = u.label; el.use.innerHTML_ = u.label; }
  }
  game.onUse = function () { var u = nearUse(); if (!u || !el.modal.hidden) return; if (u.k === 'drive') { game.enterCar(); toast('用摇杆开车：上=前进，左右=转弯。|Drive with the stick: up to go, left and right to steer.'); } else if (u.k === 'exit') game.exitCar(); else if (u.k === 'spot') open('place', { place: u.sp.place, ids: u.sp.ids }); else open('place', { place: u.place }); };
  game.onPerson = function (n) { if (n.kind === 'friend' || n.kind === 'family') open('person', n); else toast(T2(t(n.name) + '：“你好！”', t(n.name) + ': "Hello!"') + '|' + t(n.name) + ': "Hello!"'); };
  game.onMap = function () { open(sheet === 'map' ? null : 'map'); };
  game.onEscape = function () { if (el.modal.hidden) open(null); };
  game.onSlow = function () { toast('手机有点吃力，已自动调低画质（可在“更多”改回）。|Graphics lowered to keep things smooth (change it under More).'); };

  /* ---------- sheets ---------- */
  function open(name, arg) { sheet = name; sheetArg = arg || null; el.sheet.scrollTop = 0; render(); nav(); }
  UI.open = open;
  function render() {
    if (!sheet) { el.sheet.hidden = true; el.view.classList.remove('has'); return; }
    var s = S(); if (!s) return;
    var r = SHEETS[sheet](s, sheetArg), top = el.sheet.scrollTop;
    el.sheet.innerHTML = '<div class="sh"><b>' + r[0] + '</b><button type="button" data-a="closeSheet" aria-label="close">✕</button></div><div class="sc">' + r[1] + '</div>';
    el.sheet.hidden = false; el.view.classList.add('has'); el.sheet.scrollTop = top;
    if (r[2]) r[2]();
  }

  function actionRow(s, a, place) {
    var c = a.can ? a.can(s) : true, noTime = s.ap < a.ap;
    var sub = [a.ap ? '⚡' + a.ap : '', c !== true ? esc(t(c)) : '', c === true && noTime ? T2('这段时间没精力了', 'No time left this period') : ''].filter(Boolean).join(' · ');
    return '<button type="button" class="row act" data-a="do:' + a.id + (place ? ':' + place : '') + '"' + (c !== true || noTime ? ' disabled' : '') + '><span class="e">' + a.e + '</span><span class="n"><b>' + x(a.n) + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</span><span class="go">▶</span></button>';
  }

  var SHEETS = {};
  SHEETS.place = function (s, arg) {
    var P = D.places[arg.place], list = A.forPlace(s, arg.place);
    if (arg.ids) list = list.filter(function (a) { return arg.ids.indexOf(a.id) >= 0; });
    var body = list.map(function (a) { return actionRow(s, a); }).join('') || '<p class="mute">' + T2('这个人生阶段在这里还没什么可做。', 'Nothing to do here at this stage of life yet.') + '</p>';
    if (arg.place === 'home') body = '<p class="mute">' + D.homes[s.home.id].e + ' ' + x(D.homes[s.home.id].n) + ' · ' + T2('舒适度 ', 'comfort ') + D.homes[s.home.id].comfort + ' · ' + T2('食材 ', 'groceries ') + s.pantry + '</p>' + body + (arg.ids ? '<p>' + btn('tab:homeall', T2('家里的全部活动', 'All home activities')) + '</p>' : '');
    return [P.e + ' ' + x(P.n), body];
  };
  SHEETS.do = function (s) {
    var order = Object.keys(D.places);
    if (game.inside) { order.splice(order.indexOf(game.inside), 1); order.unshift(game.inside); }
    var body = '<p class="mute">⚡ ' + T2('本阶段精力 ', 'Time points left ') + s.ap + '/' + E.apMax(s) + T2('。用完就按“过…个月”。', '. When they run out, move to the next period.') + '</p>' + hints(s);
    order.forEach(function (id) { var list = A.forPlace(s, id); if (!list.length) return; body += '<h4>' + D.places[id].e + ' ' + x(D.places[id].n) + (id === game.inside ? ' <em>' + T2('你在这里', 'you are here') + '</em>' : '') + '</h4>' + list.map(function (a) { return actionRow(s, a, id); }).join(''); });
    return ['🎯 ' + T2('可以做的事', 'What you can do'), body];
  };
  function hints(s) {
    var h = [];
    if (s.edu.stage === 'choose') h.push(['tab:path', '🧭 ' + T2('中学毕业了：选升学还是工作', 'School is over: choose study or work')]);
    var st = E.stage(s);
    if (st === 'adult' && !s.job && !s.biz.length) h.push(['tab:jobs', '📄 ' + T2('你还没有工作：去找工作', 'You have no job: find one')]);
    if (s.health < 45) h.push(['go:hospital', '🏥 ' + T2('健康偏低：去医院', 'Health is low: see a doctor')]);
    if (s.stress > 65) h.push(['go:park', '🌳 ' + T2('压力很大：休息运动一下', 'Stress is high: rest or exercise')]);
    return h.map(function (q) { return '<button type="button" class="hint" data-a="' + q[0] + '">' + q[1] + '</button>'; }).join('');
  }

  SHEETS.map = function (s) {
    var list = Object.keys(D.places).map(function (id) { return '<button type="button" class="chip" data-a="go:' + id + '">' + D.places[id].e + ' ' + x(D.places[id].n) + '</button>'; }).join('');
    var car = s.car ? '<p>' + btn('bringCar', '🚗 ' + T2('把我的车开到附近', 'Bring my car nearby')) + '</p>' : '';
    return ['🗺️ ' + T2('和谐湾', 'Harmony Bay'), '<canvas id="mini" width="600" height="600"></canvas><p class="mute">' + T2('点地图或名字可直接前往，也可以自己走过去。', 'Tap the map or a name to go straight there, or walk.') + '</p><div class="chips">' + list + '</div>' + car, drawMap];
  };
  function drawMap() {
    var c = $('#mini'); if (!c) return; var g = c.getContext('2d'), k = 600 / 196, X = function (v) { return (v + 98) * k; };
    g.fillStyle = '#d9ecc9'; g.fillRect(0, 0, 600, 600);
    g.fillStyle = '#8a9099'; [-32, 32].forEach(function (r) { g.fillRect(X(r - 4.5), 0, 9 * k, 600); g.fillRect(0, X(r - 4.5), 600, 9 * k); });
    g.fillStyle = '#b8dc9a'; g.fillRect(X(-24), X(-24), 48 * k, 48 * k);
    var w = game.world;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (var id in w.places) { var P = w.places[id]; if (id !== 'park') { g.fillStyle = id === 'home' ? '#ffd9a0' : '#ffffff'; g.strokeStyle = '#33415c'; g.lineWidth = 2; g.fillRect(X(P.x - P.hx), X(P.z - P.hz), P.hx * 2 * k, P.hz * 2 * k); g.strokeRect(X(P.x - P.hx), X(P.z - P.hz), P.hx * 2 * k, P.hz * 2 * k); } g.font = '26px sans-serif'; g.fillStyle = '#000'; g.fillText(D.places[id].e, X(P.x), X(P.z)); }
    if (game.car && !game.driving) { g.font = '18px sans-serif'; g.fillText('🚗', X(game.car.x), X(game.car.z)); }
    g.save(); g.translate(X(game.pos.x), X(game.pos.z)); g.rotate(-game.yaw); g.fillStyle = '#e5484d'; g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -14); g.lineTo(10, 10); g.lineTo(0, 5); g.lineTo(-10, 10); g.closePath(); g.stroke(); g.fill(); g.restore();
    c.onclick = function (ev) { var r = c.getBoundingClientRect(), mx = (ev.clientX - r.left) / r.width * 196 - 98, mz = (ev.clientY - r.top) / r.height * 196 - 98, best = null; for (var id in w.places) { var P = w.places[id], d = Math.hypot(P.x - mx, P.z - mz); if (!best || d < best.d) best = { id: id, d: d }; } if (best && best.d < 24) go(best.id); };
  }

  function chart(s) {
    var h = s.hist.concat([{ age: E.age(s), nw: E.netWorth(s), happy: s.happy, health: s.health }]);
    if (h.length < 3) return '';
    var W0 = 320, H0 = 110, a0 = h[0].age, a1 = Math.max(h[h.length - 1].age, a0 + 1);
    var max = Math.max.apply(null, h.map(function (p) { return p.nw; }).concat([1000])), min = Math.min.apply(null, h.map(function (p) { return p.nw; }).concat([0]));
    var X = function (a) { return 4 + (a - a0) / (a1 - a0) * (W0 - 8); }, Y = function (v, lo, hi) { return H0 - 6 - (v - lo) / (hi - lo || 1) * (H0 - 14); };
    var line = function (key, lo, hi, color) { return '<polyline fill="none" stroke="' + color + '" stroke-width="2.4" points="' + h.map(function (p) { return X(p.age).toFixed(1) + ',' + Y(p[key], lo, hi).toFixed(1); }).join(' ') + '"/>'; };
    return '<svg class="chart" viewBox="0 0 ' + W0 + ' ' + H0 + '">' + '<line x1="0" x2="' + W0 + '" y1="' + Y(0, min, max) + '" y2="' + Y(0, min, max) + '" stroke="#d5dbe5"/>' + line('health', 0, 100, '#f3a0a3') + line('happy', 0, 100, '#f7c877') + line('nw', min, max, '#1668d6') + '</svg><p class="legend"><span style="color:#1668d6">● ' + T2('净资产', 'Net worth') + ' ' + short(max) + T2(' 最高', ' peak') + '</span> <span style="color:#d9902a">● ' + T2('快乐', 'Happiness') + '</span> <span style="color:#e5686c">● ' + T2('健康', 'Health') + '</span></p>';
  }
  var BD = { cash: '现金|Cash', savings: '储蓄|Savings', invest: '投资|Investments', epf: '公积金 EPF|EPF', home: '房产|Property', car: '车辆|Vehicle', biz: '生意|Businesses', debt: '债务|Debts' };
  SHEETS.life = function (s) {
    var nw = E.netWorth(s), b = E.breakdown(s), inc = E.incomeLines(s), out = E.budget(s);
    var sumI = inc.reduce(function (a, l) { return a + l.v; }, 0), sumO = out.reduce(function (a, l) { return a + l.v; }, 0);
    var bizP = s.biz.reduce(function (a, q) { return a + (q.last ? q.last.profit : 0); }, 0);
    var row = function (k, v, cls) { return '<tr class="' + (cls || '') + '"><td>' + k + '</td><td>' + v + '</td></tr>'; };
    var body = '<div class="big"><small>' + T2('净资产', 'Net worth') + '</small><b>' + rm(nw) + '</b><small>' + E.stageName[E.stage(s)].split('|')[lang === 'zh' ? 0 : 1] + ' · ' + x(E.phaseName[s.econ.phase]) + ' · ' + T2('物价是起点的 ', 'prices ×') + s.cpi.toFixed(2) + (lang === 'zh' ? ' 倍' : '') + '</small></div>' + chart(s);
    body += '<h4>' + T2('资产与负债', 'What you own and owe') + '</h4><table>' + Object.keys(BD).filter(function (k) { return Math.abs(b[k]) > .5; }).map(function (k) { return row(x(BD[k]), rm(b[k]), b[k] < 0 ? 'neg' : ''); }).join('') + '</table>';
    body += '<h4>' + T2('每月现金流', 'Monthly cash flow') + '</h4><table>' + inc.map(function (l) { return row(x(l.n), rm(l.v), l.v < 0 ? 'neg' : 'pos'); }).join('') + (bizP ? row(T2('生意利润（上月）', 'Business profit (last month)'), rm(bizP), bizP < 0 ? 'neg' : 'pos') : '') + out.map(function (l) { return row(x(l.n), rm(-l.v), 'neg'); }).join('') + row('<b>' + T2('每月结余', 'Left each month') + '</b>', '<b>' + rm(sumI + bizP - sumO) + '</b>', sumI + bizP - sumO < 0 ? 'neg' : 'pos') + '</table>';
    var months = sumO > 0 ? (s.cash + s.savings) / sumO : 0;
    if (sumO > 0) body += '<p class="tip">💡 ' + T2('应急钱够用 ', 'Your emergency fund covers ') + (months > 99 ? '99+' : months.toFixed(1)) + T2(' 个月（建议 3–6 个月）。', ' months (aim for 3–6).') + '</p>';
    body += '<h4>' + T2('人生目标', 'Life goals') + '</h4>' + s.goals.map(function (g) { var p = E.goalProgress(s, g) * 100; return '<div class="kv"><span>' + D.goals[g].e + ' ' + x(D.goals[g].n) + '</span><b>' + pct(p) + '</b></div>' + bar(p, p >= 100 ? '#2f9e5b' : '#1668d6'); }).join('');
    body += '<h4>' + T2('事业与学业', 'Career and study') + '</h4>';
    if (s.job) { var C = D.careers[s.job.career]; body += '<p>' + C.e + ' <b>' + x(C.ladder[s.job.level][0]) + '</b> · ' + rm(s.job.salary) + T2('/月', '/month') + '</p><div class="kv"><span>' + T2('工作表现', 'Performance') + '</span><b>' + Math.round(s.job.perf) + '</b></div>' + bar(s.job.perf, '#2f9e5b') + '<p class="mute">' + (s.job.level < 4 ? T2('下一级：', 'Next: ') + x(C.ladder[s.job.level + 1][0]) + T2('（表现62+、', ' (performance 62+, ') + x(D.skills[C.key]) + T2('够高、任职2年）', ' high enough, 2 years in role)') : T2('已是最高职级！', 'Top of the ladder!')) + '</p>'; }
    else body += '<p class="mute">' + (s.retired ? T2('已退休，每月提取公积金生活。', 'Retired, living on EPF drawdown.') : s.edu.stage === 'uni' ? x(D.fields[s.edu.field].n) + T2('，还剩 ', ', ') + Math.ceil(s.edu.left / 12 * 10) / 10 + T2(' 年', ' years left') : T2('目前没有全职工作。', 'No full-time job right now.')) + '</p>';
    body += '<h4>' + T2('能力', 'Skills') + '</h4>' + Object.keys(D.skills).map(function (k) { return '<div class="kv"><span>' + x(D.skills[k]) + '</span><b>' + Math.round(s.skills[k]) + '</b></div>' + bar(s.skills[k], '#0d8a83'); }).join('');
    body += '<p class="btns">' + btn('skip', '⏩ ' + T2('快进一年', 'Skip a year')) + (E.age(s) >= 55 && !s.retired ? btn('retire', '🌅 ' + T2('退休', 'Retire'), { cls: 'main' }) : '') + '</p><p class="mute">' + T2('快进时遇到大事会停下来。', 'Skipping stops when something important happens.') + '</p>';
    body += '<h4>' + T2('人生故事', 'Life story') + '</h4><ul class="log">' + s.log.slice(-25).reverse().map(function (l) { return '<li><b>' + l.age + '</b> ' + x(l.t) + '</li>'; }).join('') + '</ul>';
    if (s.news.length) body += '<h4>📰 ' + T2('城市新闻', 'City news') + '</h4><ul class="log">' + s.news.slice(0, 6).map(function (l) { return '<li><b>' + l.y + '</b> ' + x(l.t) + '</li>'; }).join('') + '</ul>';
    return ['📊 ' + T2('人生面板', 'Life dashboard'), body];
  };

  SHEETS.people = function (s) {
    var body = '';
    var line = function (e, name, sub, bond, buttons) { return '<div class="card"><div class="kv"><span>' + e + ' <b>' + name + '</b>' + (sub ? ' <small>' + sub + '</small>' : '') + '</span><b>' + Math.round(bond) + '</b></div>' + bar(bond, '#e56399') + (buttons ? '<p class="btns">' + buttons + '</p>' : '') + '</div>'; };
    if (s.partner) body += '<h4>' + T2('伴侣', 'Partner') + '</h4>' + line(s.married ? '💍' : '💕', x(s.partner.name), x(s.partner.trait) + ' · ' + (s.married ? T2('已婚', 'married') : T2('交往中', 'dating')), s.partner.bond,
      btn('quality', T2('约会', 'Date night') + ' ⚡1') + (s.married ? btn('baby', '👶 ' + T2('生宝宝', 'Have a baby') + ' ⚡1') : Object.keys(O.weddings).map(function (k) { var w = O.weddings[k]; return btn('marry:' + k, '💍 ' + x(w.n) + ' ' + short(E.price(s, w.price))); }).join('')));
    if (s.kids.length) body += '<h4>' + T2('孩子', 'Children') + '</h4>' + s.kids.map(function (k) { return line(k.g === 'f' ? '👧' : '👦', x(k.name), Math.floor(k.age / 12) + T2('岁', ' yrs') + ' · ' + T2('功课 ', 'grades ') + Math.round(k.grades || 40), k.bond); }).join('');
    body += '<h4>' + T2('父母', 'Parents') + '</h4>';
    if (s.parents.alive) body += line('👵', T2('爸爸妈妈', 'Mum & Dad'), '', s.parents.bond, E.age(s) >= 20 ? '<span class="mute">' + T2('每月孝亲费：', 'Monthly allowance: ') + '</span>' + [0, 200, 500, 1000].map(function (v) { return btn('allow:' + v, v ? 'RM' + v : T2('不给', 'None'), { cls: s.parents.allow === v ? 'on' : '' }); }).join('') : ''); else body += '<p class="mute">' + T2('他们已经不在了，但你记得他们。', 'They have passed on, but you remember them.') + '</p>';
    body += '<h4>' + T2('朋友', 'Friends') + '</h4>' + (s.friends.map(function (f, i) { return line(f.g === 'f' ? '👩' : '👨', x(f.name), x(f.trait), f.bond, btn('chat:' + i, '💬 ' + T2('聊天', 'Chat') + ' ⚡1') + (E.age(s) >= 18 && !s.partner ? btn('date:' + i, '💗 ' + T2('表白', 'Ask out') + ' ⚡1') : '')); }).join('') || '<p class="mute">' + T2('去公园或学校认识新朋友。', 'Meet people at the park or school.') + '</p>');
    return ['👪 ' + T2('人际关系', 'People'), body];
  };
  SHEETS.person = function (s, n) {
    var f = s.friends.filter(function (q) { return q.id === n.fid; })[0], body = '';
    if (n.kind === 'friend' && f) { var i = s.friends.indexOf(f); body = '<p>' + x(f.trait) + '</p><div class="kv"><span>' + T2('亲密度', 'Closeness') + '</span><b>' + Math.round(f.bond) + '</b></div>' + bar(f.bond, '#e56399') + '<p class="btns">' + btn('chat:' + i, '💬 ' + T2('聊天', 'Chat') + ' ⚡1') + (E.age(s) >= 18 && !s.partner ? btn('date:' + i, '💗 ' + T2('表白', 'Ask out') + ' ⚡1') : '') + '</p>'; }
    else if (n.partner || n.who === 'partner') body = '<p class="btns">' + btn('quality', '💞 ' + T2('约会', 'Spend time together') + ' ⚡1') + btn('tab:people', T2('关系面板', 'People panel')) + '</p>';
    else body = '<p class="btns">' + btn('do:family', '👨‍👩‍👧 ' + T2('陪伴家人', 'Family time') + ' ⚡1') + '</p>';
    return ['💬 ' + x(n.name), body];
  };

  SHEETS.more = function (s) {
    var seg = function (key, opts, cur) { return '<p class="btns">' + opts.map(function (o) { return btn(key + ':' + o[0], o[1], { cls: String(cur) === String(o[0]) ? 'on' : '' }); }).join('') + '</p>'; };
    var body = '<h4>' + T2('语言', 'Language') + '</h4>' + seg('setlang', [['zh', '中文'], ['en', 'English']], lang) +
      '<h4>' + T2('视角', 'View') + '</h4>' + seg('cam', [['third', T2('第三人称', 'Third person')], ['first', T2('第一人称', 'First person')]], game.first ? 'first' : 'third') +
      '<h4>' + T2('天气', 'Weather') + '</h4>' + seg('wx', [['auto', T2('自动', 'Auto')], ['clear', '☀️'], ['cloudy', '⛅'], ['rain', '🌧️'], ['storm', '⛈️'], ['fog', '🌫️']], game.weatherLock || 'auto') +
      '<h4>' + T2('时间', 'Time of day') + '</h4>' + seg('time', [['7', T2('清晨', 'Morning')], ['13', T2('中午', 'Noon')], ['18.4', T2('黄昏', 'Sunset')], ['22', T2('夜晚', 'Night')]], '') +
      '<h4>' + T2('画质与声音', 'Graphics and sound') + '</h4>' + seg('quality', [['high', T2('高画质', 'High')], ['low', T2('省电流畅', 'Smooth')]], game.quality) + seg('snd', [['1', '🔊 ' + T2('开', 'On')], ['0', '🔇 ' + T2('关', 'Off')]], game.sound ? 1 : 0) +
      '<h4>' + T2('每月先存钱（自动）', 'Pay yourself first (automatic)') + '</h4>' + seg('auto', [['0', T2('不自动', 'Off')], ['10', '10%'], ['20', '20%'], ['30', '30%']], s.autoInvest.pct) + seg('autoto', [['savings', T2('存进储蓄', 'To savings')], ['index', T2('买指数基金', 'To index fund')]], s.autoInvest.to) +
      '<h4>' + T2('生活方式', 'Lifestyle') + '</h4>' + seg('life', Object.keys(D.lifestyles).map(function (k) { return [k, x(D.lifestyles[k].n)]; }), s.lifestyle) +
      '<h4>' + T2('存档', 'Saved game') + '</h4><p class="mute">' + T2('游戏自动存在这台设备上。想换设备，可导出存档文字。', 'The game saves itself on this device. To move it, export the save text.') + '</p><p class="btns">' + btn('savenow', '💾 ' + T2('现在保存', 'Save now')) + btn('export', T2('导出', 'Export')) + btn('import', T2('导入', 'Import')) + btn('newlife', '🔄 ' + T2('重新开始人生', 'Start a new life')) + '</p><div id="io"></div>' +
      '<h4>' + T2('怎么玩', 'How to play') + '</h4><p>' + T2('手机：左下摇杆走路，拖动画面看四周，靠近柜台按出现的按钮。电脑：WASD/方向键移动，Shift 跑，V 换视角，E 互动，M 地图。每段时间有几点精力，做完事按“过几个月”，经济和人生就往前走。', 'Phone: stick at lower left to walk, drag to look, and press the button that appears near a counter. Computer: WASD or arrows to move, Shift to run, V to change view, E to interact, M for the map. Each period gives a few time points; when you are done, move on and life and the economy advance.') + '</p>' +
      '<h4>' + T2('说明', 'About') + '</h4><p class="mute">' + T2('这是游戏，不是理财建议。税率、EPF、贷款、回报等都经过简化，数字只为体验。城市和人物均为虚构。', 'This is a game, not financial advice. Tax, EPF, loans and returns are simplified, and the numbers are only for play. The city and people are fictional.') + '</p><details><summary>' + T2('素材来源', 'Credits') + '</summary><p class="mute pre">' + esc(G.CREDITS || '') + '</p></details>';
    return ['⚙️ ' + T2('更多', 'More'), body];
  };

  /* panels opened by actions */
  SHEETS.cook = function (s) {
    var body = '<p class="mute">' + T2('厨艺 ', 'Cooking skill ') + Math.round(s.skills.cook) + ' · ' + (E.age(s) >= 18 ? T2('食材 ', 'groceries ') + s.pantry : T2('用家里的食材', 'using the family kitchen')) + '</p>';
    body += Object.keys(D.recipes).map(function (k) { var r = D.recipes[k], lack = s.skills.cook < r.level, few = E.age(s) >= 18 && s.pantry < r.need; return '<button type="button" class="row" data-a="recipe:' + k + '"' + (lack || few || s.ap < 1 ? ' disabled' : '') + '><span class="e">' + r.e + '</span><span class="n"><b>' + x(r.n) + '</b><small>' + (lack ? T2('厨艺需要 ', 'Needs cooking ') + r.level : T2('食材 ', 'Groceries ') + r.need + (few ? T2('（不够）', ' (not enough)') : '')) + '</small></span><span class="go">⚡1</span></button>'; }).join('');
    if (E.age(s) >= 18) body += '<p>' + btn('go:mall', '🛒 ' + T2('去买菜', 'Buy groceries at the mall')) + '</p>';
    return ['🍳 ' + T2('下厨', 'Cooking'), body];
  };
  SHEETS.meals = function (s) {
    return ['🍜 ' + T2('点餐', 'Menu'), Object.keys(D.meals).map(function (k) { var m = D.meals[k], p = E.age(s) < 18 ? Math.min(E.price(s, m.price), E.price(s, 10)) : E.price(s, m.price); return '<button type="button" class="row" data-a="meal:' + k + '"' + (E.funds(s) < p || s.ap < 1 ? ' disabled' : '') + '><span class="e">' + m.e + '</span><span class="n"><b>' + x(m.n) + '</b><small>' + rm(p) + '</small></span><span class="go">⚡1</span></button>'; }).join('') + '<p class="tip">💡 ' + T2('在家做饭通常更省钱，也更健康。', 'Cooking at home is usually cheaper and healthier.') + '</p>'];
  };
  SHEETS.travel = function (s) {
    var n = 1 + (s.married ? 1 : 0) + s.kids.filter(function (k) { return k.age < 216; }).length * .7;
    return ['✈️ ' + T2('旅行社', 'Travel'), '<p class="mute">' + T2('价格按同行家人计算。', 'Prices include the family travelling with you.') + '</p>' + Object.keys(D.trips).map(function (k) { var q = D.trips[k], p = E.price(s, q.price * n); return '<button type="button" class="row" data-a="trip:' + k + '"' + (E.funds(s) < p || s.ap < 2 ? ' disabled' : '') + '><span class="e">' + q.e + '</span><span class="n"><b>' + x(q.n) + (s.trips.indexOf(k) >= 0 ? ' ✓' : '') + '</b><small>' + rm(p) + '</small></span><span class="go">⚡2</span></button>'; }).join('')];
  };
  SHEETS.path = function (s) {
    var body = '<p>' + (s.edu.stage === 'choose' ? T2('SPM 成绩分数：', 'Your SPM score: ') + '<b>' + s.edu.score + '</b>. ' : '') + T2('选一条路。大学学费高但能做专业工作；文凭快一些；直接工作马上有收入。', 'Pick a road. A degree costs more but opens the professions; a diploma is quicker; working pays right away.') + '</p>';
    if (s.edu.level >= 1) {
      var fund = UI.fund || 'loan', priv = !!UI.priv;
      body += '<p class="btns">' + btn('fund:loan', T2('学贷（利息1%）', 'Study loan (1%)'), { cls: fund === 'loan' ? 'on' : '' }) + btn('fund:self', T2('自费', 'Pay myself'), { cls: fund === 'self' ? 'on' : '' }) + '</p><p class="btns">' + btn('priv:0', T2('公立大学', 'Public university'), { cls: !priv ? 'on' : '' }) + btn('priv:1', T2('私立（贵3.4倍）', 'Private (3.4× fees)'), { cls: priv ? 'on' : '' }) + '</p>';
      body += Object.keys(D.fields).map(function (k) { var F = D.fields[k], need = priv ? 40 : k === 'med' ? 75 : 55, fee = Math.round(F.fee * 2 * (priv ? 3.4 : 1) * s.cpi), ok = s.edu.score >= need; return '<div class="card"><b>' + x(F.n) + '</b><small>' + T2('每年约 ', 'about ') + rm(fee) + T2('', ' a year') + (ok ? '' : ' · ' + T2('学位需要分数 ', 'degree needs score ') + need) + '</small><p class="btns">' + btn('study:uni:' + k, '🎓 ' + T2('学位 ', 'Degree ') + F.yrs + T2('年', 'y'), { off: !ok }) + (k === 'med' ? '' : btn('study:diploma:' + k, '📘 ' + T2('文凭 2年', 'Diploma 2y'))) + '</p></div>'; }).join('');
    } else body += '<p class="mute">' + T2('成绩不够升学，但工作后仍可进修技能。', 'The score is too low for further study, but you can keep building skills at work.') + '</p>';
    if (s.edu.stage === 'choose') body += '<p class="btns">' + btn('study:work', '💼 ' + T2('直接工作', 'Go straight to work'), { cls: 'main' }) + '</p>';
    return ['🧭 ' + T2('升学与出路', 'After school'), body];
  };
  SHEETS.jobs = function (s) {
    var body = '<p class="mute">' + T2('面试花 1 点精力。经济景气时较容易录取。', 'An interview costs 1 time point. It is easier in good times.') + '</p>';
    body += Object.keys(D.careers).map(function (k) { var C = D.careers[k], ok = O.eligible(s, k), cur = s.job && s.job.career === k; return '<div class="card"><div class="kv"><span>' + C.e + ' <b>' + x(C.n) + '</b></span><small>' + rm(E.price(s, C.ladder[0][1])) + ' → ' + short(E.price(s, C.ladder[4][1])) + '</small></div><small>' + x(C.ladder[0][0]) + ' → ' + x(C.ladder[4][0]) + ' · ' + T2('看重', 'values ') + x(D.skills[C.key]) + '</small><p class="btns">' + (cur ? '<em>' + T2('你现在的工作', 'Your job now') + '</em>' : ok === true ? btn('apply:' + k, '📄 ' + T2('应征面试', 'Apply & interview') + ' ⚡1', { off: s.ap < 1 }) : '<span class="mute">🔒 ' + x(ok) + '</span>') + '</p></div>'; }).join('');
    return ['📄 ' + T2('招聘中心', 'Jobs'), body];
  };
  function spark(a) { var lo = Math.min.apply(null, a), hi = Math.max.apply(null, a); return '<svg viewBox="0 0 80 24" class="spark"><polyline fill="none" stroke="' + (a[a.length - 1] >= a[0] ? '#2f9e5b' : '#d8433a') + '" stroke-width="1.8" points="' + a.map(function (v, i) { return (i / Math.max(1, a.length - 1) * 80).toFixed(1) + ',' + (22 - (v - lo) / (hi - lo || 1) * 20).toFixed(1); }).join(' ') + '"/></svg>'; }
  SHEETS.bank = function (s) {
    var body = '<div class="kv"><span>👛 ' + T2('钱包/来往户口', 'Cash') + '</span><b>' + rm(s.cash) + '</b></div><div class="kv"><span>🏦 ' + T2('储蓄（利息2.2%）', 'Savings (2.2%)') + '</span><b>' + rm(s.savings) + '</b></div><p class="btns">' + btn('save:1000', T2('存 RM1k', 'Save RM1k')) + btn('save:all', T2('全部存入', 'Save all')) + btn('wd:1000', T2('取 RM1k', 'Take RM1k')) + btn('wd:all', T2('全部取出', 'Take all')) + '</p>';
    body += '<h4>' + T2('投资', 'Investments') + '</h4>' + Object.keys(D.assets).map(function (k) { var a = D.assets[k], v = s.inv[k] || 0, gain = v - (s.cost[k] || 0); return '<div class="card"><div class="kv"><span>' + a.e + ' <b>' + x(a.n) + '</b> <small>' + T2('风险', 'risk ') + x(a.risk) + '</small></span>' + spark(s.mkt[k]) + '</div>' + (v > 0 ? '<div class="kv"><span>' + T2('持有 ', 'Holding ') + rm(v) + '</span><b class="' + (gain < 0 ? 'neg' : 'pos') + '">' + (gain < 0 ? '' : '+') + rm(gain) + '</b></div>' : '') + '<p class="btns">' + btn('inv:' + k + ':1000', T2('买 RM1k', 'Buy RM1k'), { off: E.funds(s) < 1 }) + btn('inv:' + k + ':10000', T2('买 RM10k', 'Buy RM10k'), { off: E.funds(s) < 10000 }) + (v > 0 ? btn('sellinv:' + k, T2('全部卖出', 'Sell all')) : '') + '</p></div>'; }).join('');
    body += '<h4>' + T2('贷款与还款', 'Loans') + '</h4>' + s.debts.map(function (d, i) { var names = { home: '房贷|Mortgage', car: '车贷|Car loan', study: '学贷|Study loan', personal: '个人贷款|Personal loan', card: '信用卡|Credit card' }; return '<div class="kv"><span>' + x(names[d.type]) + ' <small>' + (d.rate * 100).toFixed(1) + '%</small></span><span>' + rm(d.bal) + ' ' + btn('repay:' + i, T2('提前还', 'Pay off'), { off: E.funds(s) < 1 }) + '</span></div>'; }).join('') + '<p class="btns">' + btn('borrow:10000', T2('借 RM10k', 'Borrow RM10k')) + btn('borrow:50000', T2('借 RM50k', 'Borrow RM50k')) + '</p><p class="mute">' + T2('个人贷款年利率 8.5%，分5年。', 'Personal loans: 8.5% a year over 5 years.') + '</p>';
    body += '<h4>' + T2('保险', 'Insurance') + '</h4>' + Object.keys(D.insurance).map(function (k) { var n = D.insurance[k]; return '<div class="card"><div class="kv"><span>' + n.e + ' <b>' + x(n.n) + '</b> <small>' + rm(E.price(s, n.monthly)) + T2('/月', '/mo') + '</small></span>' + btn('insure:' + k, s.ins[k] ? '✓ ' + T2('已投保', 'Covered') : T2('投保', 'Buy'), { cls: s.ins[k] ? 'on' : '' }) + '</div><small>' + x(n.note) + '</small></div>'; }).join('');
    return ['🏦 ' + x(D.places.bank.n), body];
  };
  SHEETS.furn = function (s) {
    return ['🛋️ ' + T2('家具与电器', 'Furniture & appliances'), Object.keys(D.furniture).map(function (k) { var f = D.furniture[k], has = s.furniture.indexOf(k) >= 0, p = E.price(s, f.price); return '<button type="button" class="row" data-a="buyf:' + k + '"' + (has || E.funds(s) < p ? ' disabled' : '') + '><span class="e">' + f.e + '</span><span class="n"><b>' + x(f.n) + '</b><small>' + (has ? T2('已拥有', 'Owned') : rm(p)) + ' · ' + T2('舒适 +', 'comfort +') + f.comfort + '</small></span><span class="go">' + (has ? '✓' : '＋') + '</span></button>'; }).join('')];
  };
  SHEETS.decor = function (s) {
    return ['🛋️ ' + T2('我的家', 'My home'), '<p>' + T2('家里现在有：', 'In your home now: ') + (s.furniture.map(function (k) { return D.furniture[k].e; }).join(' ') || T2('只有基本家具', 'just the basics')) + '</p><p class="btns">' + btn('tab:furn', T2('订购家具（送货）', 'Order furniture (delivered)'), { cls: 'main' }) + btn('tab:homes', T2('换房子', 'Move home')) + '</p>'];
  };
  SHEETS.cars = function (s) {
    var body = s.car ? '<div class="card"><b>' + D.cars[s.car.id].e + ' ' + x(D.cars[s.car.id].n) + '</b><small>' + T2('现值 ', 'Worth ') + rm(s.car.value) + '</small><p class="btns">' + btn('sellcar', T2('卖掉', 'Sell it')) + btn('bringCar', T2('开到我身边', 'Bring it here')) + '</p></div>' : '<p class="mute">' + T2('车子是会贬值的资产，买之前算算每月开销。', 'A car loses value. Count the monthly cost before buying.') + '</p>';
    body += Object.keys(D.cars).map(function (k) { var c = D.cars[k], p = E.price(s, c.price); return '<div class="card"><div class="kv"><span>' + c.e + ' <b>' + x(c.n) + '</b></span><b>' + rm(p) + '</b></div><small>' + T2('每月养车约 ', 'Running cost about ') + rm(E.price(s, c.run)) + '</small><p class="btns">' + btn('buycar:' + k + ':0', T2('现金买', 'Pay cash'), { off: !!s.car || E.funds(s) < p }) + btn('buycar:' + k + ':1', T2('分期（首付10%）', 'Loan (10% down)'), { off: !!s.car || E.funds(s) < p * .1 }) + '</p></div>'; }).join('');
    return ['🚗 ' + x(D.places.cars.n), body];
  };
  SHEETS.homes = function (s) {
    var body = '<p class="mute">' + T2('租房灵活；买房要首付10%加手续费2.5%，月供30年，房价可能涨也可能跌。', 'Renting is flexible. Buying needs 10% down plus 2.5% fees and a 30-year instalment; prices can rise or fall.') + '</p>';
    body += Object.keys(D.homes).map(function (k) {
      var h = D.homes[k], cur = s.home.id === k; if (k === 'parents' && (!s.parents.alive)) return '';
      var cost = '', act = '';
      if (h.kind === 'own') { var p = E.price(s, h.price), m = E.monthlyPayment(p * .9, .042, 360); cost = rm(p) + ' · ' + T2('首付+费用 ', 'upfront ') + short(p * .125) + ' · ' + T2('月供 ', '') + rm(m) + (lang === 'zh' ? '' : '/mo'); act = E.funds(s) >= p * 1.025 + E.price(s, 20000) ? T2('全款买下', 'Buy in cash') : T2('贷款买下', 'Buy with mortgage'); }
      else { cost = h.rent ? T2('月租 ', 'Rent ') + rm(E.price(s, h.rent)) + ' · ' + T2('押金3个月', '3-month deposit') : T2('免租', 'No rent'); act = T2('搬进去', 'Move in'); }
      return '<div class="card' + (cur ? ' cur' : '') + '"><div class="kv"><span>' + h.e + ' <b>' + x(h.n) + '</b></span><small>' + T2('舒适 ', 'comfort ') + h.comfort + '</small></div><small>' + cost + '</small><p class="btns">' + (cur ? '<em>' + T2('你住在这里', 'You live here') + '</em>' : btn('move:' + k, act)) + '</p></div>';
    }).join('');
    return ['🔑 ' + x(D.places.realty.n), body];
  };
  SHEETS.biz = function (s) {
    var body = s.biz.map(function (b, i) {
      var T0 = D.biz[b.type], r = b.last || E.runBiz(s, b, true), cand = UI.cand && UI.cand.i === i ? UI.cand.list : null;
      var html = '<div class="card biz"><div class="kv"><span>' + T0.e + ' <b>' + x(b.name) + '</b></span><b class="' + (r.profit < 0 ? 'neg' : 'pos') + '">' + rm(r.profit) + T2('/月', '/mo') + '</b></div><div class="kv"><span>' + T2('口碑', 'Reputation') + '</span><b>' + Math.round(b.rep) + '</b></div>' + bar(b.rep, '#e0a012');
      html += '<small>' + (b.last ? '' : T2('预估：', 'Estimate: ')) + T2('营业额 ', 'sales ') + rm(r.rev) + ' · ' + T2('货物 ', 'goods ') + rm(r.cogs) + ' · ' + T2('工资 ', 'wages ') + rm(r.wages) + ' · ' + T2('租金杂费 ', 'rent & bills ') + rm(r.fixed) + (r.mk ? ' · ' + T2('广告 ', 'ads ') + rm(r.mk) : '') + (r.tax ? ' · ' + T2('税 ', 'tax ') + rm(r.tax) : '') + '</small>';
      if (r.demand > r.cap * 1.1) html += '<p class="tip">💡 ' + T2('客人多到接不完：请人吧。', 'More customers than you can serve: hire.') + '</p>';
      html += '<p class="btns"><span class="mute">' + T2('价格', 'Price') + '</span>' + [T2('平价', 'Low'), T2('适中', 'Normal'), T2('高价', 'High')].map(function (n, p) { return btn('bprice:' + i + ':' + p, n, { cls: b.price === p ? 'on' : '' }); }).join('') + '</p><p class="btns"><span class="mute">' + T2('广告', 'Ads') + '</span>' + [T2('无', 'None'), T2('一些', 'Some'), T2('大力', 'Big')].map(function (n, p) { return btn('bmk:' + i + ':' + p, n, { cls: b.marketing === p ? 'on' : '' }); }).join('') + '</p>';
      html += '<p><b>' + T2('员工 ', 'Staff ') + b.staff.length + '/' + T0.staffCap * b.branches + '</b></p>' + b.staff.map(function (p, j) { return '<div class="kv"><span>' + x(p.name) + ' · ' + T2('能力 ', 'skill ') + p.skill + '</span><span>' + rm(p.wage * (p.at ? s.cpi / p.at : 1)) + ' ' + btn('fire:' + i + ':' + j, T2('解雇', 'Let go')) + '</span></div>'; }).join('');
      if (cand) html += cand.map(function (p, j) { return '<div class="kv cand"><span>' + x(p.name) + ' · ' + T2('能力 ', 'skill ') + p.skill + '</span><span>' + rm(p.wage) + ' ' + btn('hire:' + i + ':' + j, T2('录用', 'Hire'), { cls: 'main' }) + '</span></div>'; }).join('');
      html += '<p class="btns">' + btn('cands:' + i, '🧑‍💼 ' + T2('招聘面试', 'Interview candidates')) + btn('branch:' + i, T2('开分店 ', 'Open branch ') + short(E.price(s, T0.capital * .8))) + btn('sellbiz:' + i, T2('卖掉 ', 'Sell ') + short(E.bizValue(s, b) * .9)) + '</p></div>';
      return html;
    }).join('');
    body += '<h4>' + T2('开新生意', 'Start a business') + '</h4>' + Object.keys(D.biz).filter(function (k) { return !s.biz.some(function (b) { return b.type === k; }); }).map(function (k) { var q = D.biz[k], p = E.price(s, q.capital); return '<button type="button" class="row" data-a="openbiz:' + k + '"' + (E.funds(s) < p || s.biz.length >= 3 ? ' disabled' : '') + '><span class="e">' + q.e + '</span><span class="n"><b>' + x(q.n) + '</b><small>' + T2('启动 ', 'start ') + rm(p) + ' · ' + T2('固定开销 ', 'fixed costs ') + rm(E.price(s, q.fixed)) + T2('/月 · 看重', '/mo · needs ') + x(D.skills[q.key]) + '</small></span><span class="go">＋</span></button>'; }).join('') + '<p class="tip">💡 ' + T2('生意可能亏钱。留好应急钱，别把全部身家押上。', 'A business can lose money. Keep an emergency fund and do not bet everything.') + '</p>';
    return ['🏪 ' + x(D.places.biz.n), body];
  };

  /* ---------- modals ---------- */
  function modal(html, cls) { el.modal.innerHTML = '<div class="box ' + (cls || '') + '">' + html + '</div>'; el.modal.hidden = false; game.paused = true; el.modal.firstChild.scrollTop = 0; }
  function closeModal() { el.modal.hidden = true; el.modal.innerHTML = ''; game.paused = false; var n = modalQ.shift(); if (n) n(); }

  function eventModal() {
    var s = S(), v = V.view(s); if (!v) return false;
    modal('<div class="emo">' + v.e + '</div><h3>' + x(v.title) + '</h3><p>' + x(v.text) + '</p>' + v.choices.map(function (c, i) { return btn('choose:' + i, x(c), { cls: 'wide' }); }).join(''));
    sfx.no(); return true;
  }
  function reportModal(rep, title) {
    var s = S(), dnw = rep.nw - rep.nwBefore;
    var lines = Object.keys(rep.lines).map(function (k) { return [k, rep.lines[k]]; }).filter(function (l) { return Math.abs(l[1]) >= 1; }).sort(function (a, b) { return b[1] - a[1]; });
    var delta = function (v) { var r = Math.round(v); return r > 0 ? '<b class="pos">+' + r + '</b>' : r < 0 ? '<b class="neg">' + r + '</b>' : '<b>0</b>'; };
    modal('<h3>' + title + '</h3><p class="mute">' + E.age(s) + T2('岁', ' years old') + ' · ' + E.year(s) + ' · ' + x(E.phaseName[s.econ.phase]) + '</p>' +
      rep.notes.map(function (n) { return '<p class="note">' + x(n) + '</p>'; }).join('') +
      (lines.length ? '<table>' + lines.map(function (l) { return '<tr class="' + (l[1] < 0 ? 'neg' : 'pos') + '"><td>' + x(l[0]) + '</td><td>' + rm(l[1]) + '</td></tr>'; }).join('') + '</table>' : '') +
      '<div class="kv"><span>' + T2('净资产', 'Net worth') + '</span><b>' + short(rep.nw) + ' <small class="' + (dnw < 0 ? 'neg' : 'pos') + '">(' + (dnw >= 0 ? '+' : '') + short(dnw) + ')</small></b></div>' +
      '<div class="kv"><span>' + T2('健康', 'Health') + '</span>' + delta(s.health - rep.healthBefore) + '</div><div class="kv"><span>' + T2('快乐', 'Happiness') + '</span>' + delta(s.happy - rep.happyBefore) + '</div>' +
      btn('closeModal', T2('继续', 'Continue'), { cls: 'wide main' }));
  }
  function goalsCheck() { var s = S(); s.goals.forEach(function (g) { if (!s.flags['g_' + g] && E.goalProgress(s, g) >= 1) { s.flags['g_' + g] = 1; E.log(s, E.J('达成人生目标：|Life goal reached: ', D.goals[g].n, '！|!')); toast(E.J('🎉 达成目标：|🎉 Goal reached: ', D.goals[g].n)); sfx.big(); } }); if (s.job && s.job.level >= 4) s.flags.topped = 1; }

  function fade(text, then) { el.fade.textContent = text; el.fade.hidden = false; el.fade.classList.remove('out'); setTimeout(function () { if (then) then(); el.fade.classList.add('out'); setTimeout(function () { el.fade.hidden = true; }, 500); }, 480); }

  function nextPeriod(auto) {
    var s = S(); if (!s || s.dead) return;
    if (s.edu.stage === 'choose') { toast('先选择升学或工作。|First choose study or work.'); return open('path'); }
    open(null);
    if (game.driving) game.exitCar();
    var turns = auto ? Math.ceil(12 / E.turnMonths(s)) : 1;
    var total = null;
    for (var i = 0; i < turns; i++) {
      var r = E.endTurn(s);
      if (!total) total = r; else { for (var k in r.lines) total.lines[k] = (total.lines[k] || 0) + r.lines[k]; total.notes = total.notes.concat(r.notes); total.nw = r.nw; total.months += r.months; total.stop = r.stop; }
      if (r.stop || s.dead) break;
    }
    goalsCheck();
    fade(total.months >= 12 ? T2('一年过去了…', 'A year goes by…') : T2(total.months + ' 个月过去了…', total.months + ' months later…'), function () {
      game.hour = 8 + Math.random() * 3; game.weatherLeft = 0; game.refresh(); game.save(); hud();
      modalQ = [];
      if (s.dead) modalQ.push(endModal); else if (s.event) modalQ.push(eventModal); else if (s.edu.stage === 'choose') modalQ.push(function () { open('path'); });
      reportModal(total, total.months >= 12 ? T2('这一年', 'This year') : T2('这 ' + total.months + ' 个月', 'These ' + total.months + ' months'));
    });
  }

  function endModal() {
    var s = S(), sc = E.score(s), heir = s.kids.filter(function (k) { return k.age >= 12; })[0] || s.kids[0];
    var grade = sc.total >= 80 ? T2('精彩的一生', 'A remarkable life') : sc.total >= 65 ? T2('丰盛的一生', 'A full life') : sc.total >= 50 ? T2('踏实的一生', 'A steady life') : T2('坎坷的一生', 'A hard road');
    var names = { goals: '目标|Goals', happiness: '快乐|Happiness', wealth: '财富|Wealth', bonds: '关系|Relationships', age: '寿命|Long life' };
    modal('<div class="emo">🌅</div><h3>' + grade + ' · ' + sc.total + '/100</h3><p>' + x(s.name) + T2('，享年 ', ', ') + s.dead.age + T2(' 岁 · ', ' years · ') + x(s.dead.why) + '</p>' +
      Object.keys(names).map(function (k) { return '<div class="kv"><span>' + x(names[k]) + '</span><b>' + sc[k] + '</b></div>' + bar(sc[k], '#1668d6'); }).join('') +
      '<div class="kv"><span>' + T2('留下净资产', 'Net worth left') + '</span><b>' + rm(E.netWorth(s)) + '</b></div>' + chart(s) +
      '<ul class="log">' + s.log.slice(-40).map(function (l) { return '<li><b>' + l.age + '</b> ' + x(l.t) + '</li>'; }).join('') + '</ul>' +
      (heir ? btn('heir', '👶 ' + T2('以孩子的身份继续', 'Continue as your child') + '（' + x(heir.name) + '）', { cls: 'wide main' }) : '') + btn('newlife', '🔄 ' + T2('换一种活法再来一次', 'Live again, differently'), { cls: 'wide' + (heir ? '' : ' main') }), 'tall');
  }

  function cookGame(id) {
    var s = S(), r = D.recipes[id], zone = Math.min(.34, .13 + s.skills.cook / 500), hits = [], at = .5, t0 = performance.now(), raf;
    modal('<div class="emo">' + r.e + '</div><h3>' + x(r.n) + '</h3><p>' + T2('指针走到绿色区域时按“翻炒”，一共3下。', 'Press "Toss!" while the needle is in the green. Three tries.') + '</p><div class="heat"><i class="z" style="left:' + (50 - zone * 50) + '%;width:' + (zone * 100) + '%"></i><i class="nd"></i></div><p id="hits">○ ○ ○</p><button type="button" class="b wide main" id="toss">🍳 ' + T2('翻炒！', 'Toss!') + '</button><button type="button" class="b wide" id="nocook">' + T2('取消', 'Cancel') + '</button>');
    var nd = $('.heat .nd');
    var tick = function (now) { var p = ((now - t0) / 1100) % 2; at = p < 1 ? p : 2 - p; nd.style.left = at * 100 + '%'; raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    UI.toss = function () {
      var off = Math.abs(at - .5), q = off <= zone / 2 ? 1 : Math.max(0, 1 - (off - zone / 2) * 3.5); hits.push(q); tone(300 + q * 500, .12, 0, 'triangle');
      $('#hits').textContent = [0, 1, 2].map(function (i) { return hits[i] == null ? '○' : hits[i] >= .99 ? '🔥' : hits[i] > .45 ? '👌' : '💨'; }).join(' ');
      if (hits.length === 3) { cancelAnimationFrame(raf); UI.toss = null; var res = O.cook(s, id, (hits[0] + hits[1] + hits[2]) / 3); setTimeout(function () { closeModal(); after(res, 'work'); }, 500); }
    };
    $('#toss').onclick = function () { UI.toss && UI.toss(); };
    $('#nocook').onclick = function () { cancelAnimationFrame(raf); UI.toss = null; closeModal(); };
  }

  function interview(career) {
    var s = S(), qs = O.questions(s, career), i = 0, correct = 0;
    if (!A.use(s, 1)) { toast('这段时间的精力用完了。|No time left this period.'); return; }
    open(null);
    function show() {
      var q = qs[i], order = [0, 1, 2].sort(function () { return Math.random() - .5; });
      modal('<p class="mute">' + D.careers[career].e + ' ' + x(D.careers[career].n) + ' · ' + T2('面试 ', 'Interview ') + (i + 1) + '/3</p><h3>' + x(q[0]) + '</h3>' + order.map(function (j) { return btn('answer:' + j, x(q[1][j]), { cls: 'wide' }); }).join(''));
    }
    UI.answer = function (j) {
      if (+j === qs[i][2]) correct++; i++;
      if (i < 3) return show();
      UI.answer = null; var res = O.interview(s, career, correct); game.passHours(3); game.act(res.pass ? 'cheer' : 'stand', 2.5); (res.pass ? sfx.big : sfx.no)();
      modal('<div class="emo">' + (res.pass ? '🎉' : '📭') + '</div><h3>' + x(res.msg) + '</h3><p class="mute">' + T2('答对 ', 'Good answers: ') + correct + '/3</p>' + btn('closeModal', T2('继续', 'Continue'), { cls: 'wide main' }));
      game.save(); hud();
    };
    show();
  }

  /* ---------- doing things ---------- */
  function after(res, pose) {
    var s = S();
    if (res.msg) toast(res.msg, res.tip);
    if (res.ok) { if (res.hours) game.passHours(Math.min(res.hours, 12)); if (pose) game.act(pose, 2); sfx.ok(); goalsCheck(); game.refresh(); game.save(); } else sfx.no();
    hud(); render();
  }
  var POSE = { rest: 'sit', homework: 'sit', 'class': 'sit', lecture: 'sit', read: 'sit', family: 'clap', exercise: 'cheer', play: 'cheer', picnic: 'clap', sportclub: 'cheer', artclub: 'clap', debate: 'work', counsel: 'sit' };
  function go(place) { fade(D.places[place].e + ' ' + t(D.places[place].n), function () { game.teleport(place); open(null); }); }
  function doAction(id, place) {
    var s = S(), a = A.byId[id]; if (!a) return;
    if (place && game.inside !== place) game.teleport(place);
    if (a.panel) {
      if (a.free && s.ap < a.ap) return toast('这段时间的精力用完了。|No time left this period.');
      return open(a.panel);
    }
    if (a.confirm && !UI.confirmed) { modal('<h3>' + x(a.confirm) + '</h3>' + btn('confirm:' + id, T2('确定', 'Yes'), { cls: 'wide main' }) + btn('closeModal', T2('取消', 'Cancel'), { cls: 'wide' })); return; }
    var look = s.look || 0, res = A.run(s, id);
    if (id === 'clothes' && res.ok) s.look = look + 1;
    after(res, POSE[id] || 'work');
    if (res.ok && sheet === 'place') open(null);
  }

  var H = {
    tab: function (a) { if (a === 'homeall') return open('place', { place: 'home' }); if (['map', 'do', 'life', 'people', 'more'].indexOf(a) >= 0) return open(sheet === a ? null : a); open(a); },
    closeSheet: function () { open(null); },
    closeModal: closeModal,
    use: function () { game.onUse(); },
    next: function () { nextPeriod(false); },
    skip: function () { nextPeriod(true); },
    view: function () { game.toggleView(); toast(game.first ? '第一人称视角|First-person view' : '第三人称视角|Third-person view'); },
    run: function () { game.run = !game.run; el.side.children[1].classList.toggle('on', game.run); },
    lang: function () { setLang(lang === 'zh' ? 'en' : 'zh'); },
    setlang: setLang,
    'do': doAction,
    confirm: function (id) { closeModal(); UI.confirmed = true; doAction(id); UI.confirmed = false; },
    go: go,
    bringCar: function () { if (game.bringCar()) { open(null); toast('车停在路边了。|Your car is waiting by the road.'); } },
    choose: function (i) {
      var s = S(), res = V.resolve(s, +i); goalsCheck(); game.refresh(); game.save(); hud();
      modal('<h3>' + x(res.msg) + '</h3>' + (res.lesson ? '<p class="tip">💡 ' + x(res.lesson) + '</p>' : '') + btn('closeModal', T2('继续', 'Continue'), { cls: 'wide main' })); sfx.ok();
      if (s.edu.stage === 'choose') modalQ = [function () { open('path'); }];
    },
    recipe: function (id) { if (S().ap < 1) return; open(null); cookGame(id); },
    meal: function (id) { var r = O.meal(S(), id); after(r, 'sit'); },
    trip: function (id) { var r = O.trip(S(), id); if (r.ok) { open(null); modal('<div class="emo">' + D.trips[id].e + '</div><h3>' + x(r.msg) + '</h3>' + btn('closeModal', T2('回家', 'Back home'), { cls: 'wide main' })); sfx.big(); game.refresh(); game.save(); hud(); } else after(r); },
    study: function (path, field) { E.choosePath(S(), path, field, UI.priv, UI.fund || 'loan'); open(null); toast(path === 'work' ? '决定先工作。去办公大楼找工作吧。|Off to work. Find a job at Skyline Offices.' : '开学啦！去大学上课。|Term begins. Head to the university.'); game.refresh(); game.save(); hud(); sfx.big(); },
    fund: function (v) { UI.fund = v; render(); },
    priv: function (v) { UI.priv = v === '1'; render(); },
    apply: interview,
    answer: function (j) { UI.answer && UI.answer(j); },
    save: function (v) { after(O.save(S(), v === 'all' ? S().cash : +v)); },
    wd: function (v) { after(O.withdraw(S(), v === 'all' ? S().savings : +v)); },
    inv: function (k, v) { var r = O.invest(S(), k, +v); after(r); if (r.ok) sfx.coin(); },
    sellinv: function (k) { after(O.sell(S(), k)); },
    borrow: function (v) { after(O.borrow(S(), +v)); },
    repay: function (i) { after(O.repay(S(), +i)); },
    insure: function (k) { after(O.insure(S(), k)); },
    buyf: function (k) { after(O.buyFurniture(S(), k)); },
    buycar: function (k, loan) { var r = O.buyCar(S(), k, loan === '1'); after(r); if (r.ok) { sfx.big(); game.bringCar(); open(null); } },
    sellcar: function () { after(O.sellCar(S())); },
    move: function (k) { var r = O.moveHome(S(), k); after(r); if (r.ok) sfx.big(); },
    openbiz: function (k) { after(O.openBiz(S(), k)); },
    bprice: function (i, p) { S().biz[i].price = +p; render(); game.save(); },
    bmk: function (i, p) { S().biz[i].marketing = +p; render(); game.save(); },
    cands: function (i) { UI.cand = { i: +i, list: O.candidates(S(), S().biz[i]) }; render(); },
    hire: function (i, j) { var r = O.hire(S(), S().biz[i], UI.cand.list[j]); if (r.ok) UI.cand = null; after(r); },
    fire: function (i, j) { after(O.fire(S(), S().biz[i], +j)); },
    branch: function (i) { after(O.branch(S(), S().biz[i])); },
    sellbiz: function (i) { modal('<h3>' + T2('确定卖掉这门生意？', 'Sell this business?') + '</h3>' + btn('sellbizok:' + i, T2('卖掉', 'Sell'), { cls: 'wide main' }) + btn('closeModal', T2('取消', 'Cancel'), { cls: 'wide' })); },
    sellbizok: function (i) { closeModal(); UI.cand = null; after(O.sellBiz(S(), S().biz[i])); },
    chat: function (i) { var f = S().friends[i]; if (!f) return; var r = O.chat(S(), f); game.npcs.forEach(function (n) { if (n.fid === f.id && n.h) n.h.talk = 4; }); after(r, 'clap'); },
    date: function (i) { var f = S().friends[i]; if (f) after(O.date(S(), f), 'work'); },
    quality: function () { after(O.quality(S()), 'clap'); },
    marry: function (k) { var r = O.marry(S(), k); if (r.ok) { after(r, 'cheer'); open(null); modal('<div class="emo">💒</div><h3>' + x(r.msg) + '</h3>' + btn('closeModal', T2('开心！', 'Wonderful!'), { cls: 'wide main' })); sfx.big(); } else after(r); },
    baby: function () { after(O.baby(S()), 'cheer'); },
    allow: function (v) { after(O.allow(S(), +v)); },
    retire: function () { if (E.retire(S())) { toast('退休快乐！|Happy retirement!'); game.refresh(); game.save(); sfx.big(); hud(); render(); } },
    cam: function (v) { if ((v === 'first') !== game.first) game.toggleView(); render(); },
    wx: function (v) { game.weatherLock = v === 'auto' ? null : v; if (v === 'auto') game.weatherLeft = 0; render(); },
    time: function (v) { game.hour = +v; open(null); },
    quality_: null,
    snd: function (v) { game.sound = v === '1'; game.store.set('ls360.sound', v); if (!game.sound && rainGain) rainGain.gain.value = 0; render(); },
    auto: function (v) { S().autoInvest.pct = +v; render(); game.save(); },
    autoto: function (v) { S().autoInvest.to = v; render(); game.save(); },
    life: function (v) { S().lifestyle = v; render(); game.save(); },
    savenow: function () { var ok = game.save(); toast(ok ? '已保存。|Saved.' : '这里无法保存到设备，请用“导出”。|This place cannot save to the device. Use Export.'); },
    'export': function () { game.save(); var txt = JSON.stringify({ s: S(), pos: [game.pos.x, game.pos.z], yaw: game.yaw, hour: game.hour }); var io = $('#io'); io.innerHTML = '<textarea rows="4" readonly></textarea><p class="btns">' + btn('copy', T2('复制', 'Copy')) + '</p>'; io.firstChild.value = txt; io.firstChild.select(); },
    copy: function () { var ta = $('#io textarea'); ta.select(); try { navigator.clipboard.writeText(ta.value).then(function () { toast('已复制。|Copied.'); }, function () { toast('请长按文字复制。|Long-press the text to copy.'); }); } catch (e) { toast('请长按文字复制。|Long-press the text to copy.'); } },
    'import': function () { $('#io').innerHTML = '<textarea rows="4" placeholder="' + T2('把存档文字贴在这里', 'Paste the save text here') + '"></textarea><p class="btns">' + btn('doimport', T2('读取', 'Load')) + '</p>'; },
    doimport: function () { var j; try { j = JSON.parse($('#io textarea').value); if (!j.s || j.s.v !== 1 || !j.s.skills || !Array.isArray(j.s.log)) throw 0; E.netWorth(j.s); E.budget(j.s); } catch (e) { return toast('存档文字不完整或格式不对。|That save text is not valid.'); } open(null); begin(j.s, j); },
    newlife: function () { el.modal.hidden = true; game.paused = false; modalQ = []; open(null); startScreen(true); },
    heir: function () {
      var old = S(), k = old.kids.filter(function (c) { return c.age >= 12; })[0] || old.kids[0];
      var start = 18, s = E.create({ name: k.name, gender: k.g, start: start, goals: old.goals });
      s.parents.alive = !!(old.married && old.partner); s.cash += Math.round(Math.max(0, E.netWorth(old)) * .5 / Math.max(1, old.kids.length) / old.cpi); s.cpi = 1; s.skills.know = Math.max(s.skills.know, k.grades || 40); s.edu.score = Math.round(k.grades || 50); s.edu.stage = 'choose'; s.gen = (old.gen || 1) + 1; s.born = old.born + Math.floor(old.m / 12) - start;
      E.log(s, E.J('第 |Generation ', s.gen + '', ' 代：带着父母留下的积蓄开始。|: starting with what your parents left.'));
      el.modal.hidden = true; game.paused = false; modalQ = []; begin(s); setTimeout(function () { open('path'); }, 600);
    }
  };

  function setLang(v) { lang = v; game.store.set('ls360.lang', v); doc.documentElement.lang = v === 'zh' ? 'zh-CN' : 'en'; el.hud.innerHTML_ = null; el.next.innerHTML_ = null; el.use.innerHTML_ = null; nav(); hud(); render(); if (!el.cover.hidden) startScreen(UI.canBack); }

  /* ---------- the start screen ---------- */
  var pickS = { gender: 'm', start: 6, field: 'eng', goals: ['home', 'family', 'retire'], name: '' };
  function startScreen(fromGame) {
    UI.canBack = fromGame;
    var saved = game.savedGame(), seg = function (key, opts, cur) { return '<p class="btns">' + opts.map(function (o) { return '<button type="button" class="b ' + (cur === o[0] ? 'on' : '') + '" data-s="' + key + ':' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</p>'; };
    var keep = $('#nm') ? $('#nm').value : pickS.name; pickS.name = keep;
    el.cover.innerHTML = '<div class="box"><p class="btns right"><button type="button" class="b" data-s="lang:x">' + (lang === 'zh' ? 'English' : '中文') + '</button></p><h1>🌆 ' + T2('人生模拟器 360', 'Life Simulator 360') + '</h1><p>' + T2('在和谐湾走过一生：上学、工作、安家、创业、养老。钱是虚拟的，学到的理财经验是你的。', 'Live a whole life in Harmony Bay: school, work, home, business and retirement. The money is pretend; the lessons are yours to keep.') + '</p>' +
      (saved ? '<button type="button" class="b wide main" data-s="continue:x">▶ ' + T2('继续：', 'Continue: ') + x(saved.s.name) + ' · ' + E.age(saved.s) + T2('岁', ' yrs') + '</button><h4>' + T2('或开始新的人生', 'Or start a new life') + '</h4>' : '') +
      '<input id="nm" maxlength="16" placeholder="' + T2('你的名字（可不填）', 'Your name (optional)') + '" value="' + esc(keep) + '">' +
      seg('gender', [['m', '👦 ' + T2('男', 'Male')], ['f', '👧 ' + T2('女', 'Female')]], pickS.gender) +
      '<h4>' + T2('从哪里开始', 'Where to begin') + '</h4>' + seg('start', [[6, T2('童年 6岁', 'Childhood, 6')], [18, T2('中学毕业 18岁', 'School leaver, 18')], [23, T2('大学毕业 23岁', 'Graduate, 23')]], pickS.start) +
      (pickS.start === 23 ? '<h4>' + T2('主修', 'Degree') + '</h4>' + seg('field', Object.keys(D.fields).map(function (k) { return [k, x(D.fields[k].n)]; }), pickS.field) : '') +
      '<h4>' + T2('人生目标（可多选）', 'Life goals (pick any)') + '</h4><p class="btns">' + Object.keys(D.goals).map(function (k) { return '<button type="button" class="b ' + (pickS.goals.indexOf(k) >= 0 ? 'on' : '') + '" data-s="goal:' + k + '">' + D.goals[k].e + ' ' + x(D.goals[k].n) + '</button>'; }).join('') + '</p>' +
      '<button type="button" class="b wide ' + (saved ? '' : 'main') + '" data-s="begin:x">🌱 ' + T2('开始新的人生', 'Begin a new life') + '</button>' + (fromGame ? '<button type="button" class="b wide" data-s="back:x">' + T2('返回', 'Back') + '</button>' : '') + (saved ? '<p class="mute">' + T2('开始新人生会覆盖现有存档。', 'A new life replaces the saved one.') + '</p>' : '') + '</div>';
    el.cover.hidden = false; game.paused = true;
  }
  function coverClick(e) {
    var b = e.target.closest('[data-s]'); if (!b) return; var p = b.getAttribute('data-s').split(':'), k = p[0], v = p[1];
    if ($('#nm')) pickS.name = $('#nm').value;
    if (e.isTrusted) audio();
    if (k === 'lang') setLang(lang === 'zh' ? 'en' : 'zh');
    else if (k === 'gender') pickS.gender = v; else if (k === 'start') pickS.start = +v; else if (k === 'field') pickS.field = v;
    else if (k === 'goal') { var i = pickS.goals.indexOf(v); if (i >= 0) pickS.goals.splice(i, 1); else pickS.goals.push(v); }
    else if (k === 'back') { el.cover.hidden = true; game.paused = false; return; }
    else if (k === 'continue') { var j = game.savedGame(); if (j) begin(j.s, j); return; }
    else if (k === 'begin') {
      var name = pickS.name.trim();
      var s = E.create({ gender: pickS.gender, start: pickS.start === 23 ? 23 : pickS.start, field: pickS.start === 23 ? pickS.field : null, goals: pickS.goals.length ? pickS.goals.slice() : ['home'], name: name ? name.replace(/\|/g, '') + '|' + name.replace(/\|/g, '') : null });
      if (pickS.start === 18) { s.edu.stage = 'choose'; s.edu.score = 66; }
      game.clearSave(); begin(s, null, true); return;
    }
    startScreen(UI.canBack);
  }
  function begin(state, saved, fresh) {
    el.cover.innerHTML = '<div class="box center"><div class="emo">🏙️</div><p>' + T2('正在搭建城市…', 'Building the city…') + '</p></div>'; el.cover.hidden = false;
    el.modal.hidden = true;
    setTimeout(function () {
      game.start(state, saved).then(function () {
        el.cover.hidden = true; game.paused = false; hud(); game.save();
        if (fresh) {
          modal('<div class="emo">👋</div><h3>' + T2('欢迎来到和谐湾', 'Welcome to Harmony Bay') + '</h3><p>' + T2('左下角摇杆走路，拖动画面看四周。靠近柜台会出现互动按钮；也可以从下方“行动”直接前往。精力 ⚡ 用完，就按“过几个月”。', 'Walk with the stick at lower left and drag to look around. A button appears near counters, or use Actions below to go straight there. When your ⚡ time points run out, move to the next period.') + '</p>' + btn('closeModal', T2('开始生活', 'Start living'), { cls: 'wide main' }));
          if (state.edu.stage === 'choose') modalQ = [function () { open('path'); }];
        } else if (state.dead) endModal(); else if (state.event) eventModal();
      }).catch(function (e) { console.error(e.stack || e); el.cover.innerHTML = '<div class="box center"><p>' + T2('这台设备无法打开 3D 世界。', 'This device could not open the 3D world.') + '<br><small>' + esc(e.message) + '</small></p></div>'; });
    }, 80);
  }

  UI.boot = function () {
    build();
    doc.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
    game.sound = game.store.get('ls360.sound') !== '0';
    var click = function (e) {
      var b = e.target.closest('[data-a]'); if (!b || b.disabled) return;
      if (e.isTrusted) { audio(); if (ac && ac.state === 'suspended') ac.resume(); }
      var p = b.getAttribute('data-a').split(':'), a = p.shift();
      if (a === 'quality' && p.length) { game.setQuality(p[0]); game.store.set('ls360.qualitySet', '1'); return render(); }
      if (H[a]) H[a].apply(null, p);
    };
    $('#app').addEventListener('click', click);
    el.cover.addEventListener('click', function (e) { e.stopPropagation(); coverClick(e); });
    try { game.init(el.gl, el.labels); } catch (e) { console.error(e.stack || e); el.cover.innerHTML = '<div class="box center"><p>' + T2('这台设备不支持 3D（WebGL）。', 'This device does not support 3D (WebGL).') + '</p></div>'; return; }
    game.joystick(el.stick);
    var hudT = 0;
    game.onFrame = function (dt) { hudT += dt; if (hudT > .25) { hudT = 0; hud(); useButton(); ambient(); if (sheet === 'map') drawMap(); } };
    doc.addEventListener('visibilitychange', function () { if (doc.hidden) game.save(); });
    G.addEventListener('pagehide', function () { game.save(); });
    startScreen(false);
  };
})(window);
