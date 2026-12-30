/* Life Simulator 360 — the life rules. No drawing here, so it can be tested on its own (tools/sim.js). */
(function (G) {
  'use strict';
  var D = G.LSData, E = G.LSEcon = {};
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  E.clamp = clamp;
  var rm = function (v) { return 'RM' + Math.round(v).toLocaleString('en-US'); };
  E.rm = rm;
  E.zh = function (s) { var i = s.indexOf('|'); return i < 0 ? s : s.slice(0, i); };
  E.en = function (s) { var i = s.indexOf('|'); return i < 0 ? s : s.slice(i + 1); };
  /* join two bilingual strings piece by piece */
  var J = function () { var z = '', e = ''; for (var i = 0; i < arguments.length; i++) { var a = String(arguments[i]); z += E.zh(a); e += E.en(a); } return z + '|' + e; };
  E.J = J;

  /* ---------- random numbers kept inside the save ---------- */
  function rnd(s) { s.rng = (s.rng + 0x6D2B79F5) | 0; var t = Math.imul(s.rng ^ (s.rng >>> 15), 1 | s.rng); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  function gauss(s) { var a = rnd(s) || 1e-9, b = rnd(s); return Math.sqrt(-2 * Math.log(a)) * Math.cos(2 * Math.PI * b); }
  function pick(s, a) { return a[Math.floor(rnd(s) * a.length)]; }
  E.rnd = rnd; E.pick = pick;

  E.price = function (s, base) { return Math.round(base * s.cpi); };
  E.age = function (s) { return Math.floor(s.m / 12); };
  E.year = function (s) { return s.born + Math.floor(s.m / 12); };
  E.log = function (s, t) { s.log.push({ age: E.age(s), t: t }); if (s.log.length > 250) s.log.splice(1, 1); };
  E.news = function (s, t) { s.news.unshift({ y: E.year(s), t: t }); if (s.news.length > 30) s.news.pop(); };

  E.create = function (o) {
    o = o || {};
    var seed = o.seed != null ? o.seed : (Date.now() & 0x7fffffff);
    var start = o.start || 6;
    var s = {
      v: 1, rng: seed, name: o.name || (o.gender === 'f' ? '小晴|Sunny' : '小明|Ming'), gender: o.gender || 'm', born: 2027 - start, m: start * 12, start: start,
      cpi: 1, econ: { phase: 'normal', left: 24 }, cash: 120, savings: 0, epf: 0, inv: {}, cost: {}, autoInvest: { pct: 0, to: 'index' }, debts: [],
      home: { id: 'parents', value: 0 }, car: null, furniture: [], pantry: 2, cooked: {}, meals: 0,
      job: null, parttime: false, retired: false, edu: { stage: 'primary', level: 0, field: null, score: 0, n: 0 },
      skills: { know: 10, comm: 10, tech: 5, creat: 10, fit: 20, cook: 0, lead: 5, money: 5 },
      health: 92, happy: 75, stress: 10, friends: [], partner: null, married: false, kids: [], parents: { bond: 70, alive: true, age: start * 12 + 30 * 12, allow: 0 },
      biz: [], ins: {}, lifestyle: 'normal', goals: o.goals || ['home', 'family', 'retire'], trips: [], log: [], hist: [], news: [], event: null, seen: {}, ap: 4, turn: 0, dead: null, mkt: {}, flags: {}
    };
    s.skills.know += Math.floor(rnd(s) * 8); s.skills.creat += Math.floor(rnd(s) * 8); s.skills.fit += Math.floor(rnd(s) * 8);
    for (var k in D.assets) s.mkt[k] = [100];
    if (start >= 18) {
      s.edu = { stage: 'none', level: 1, field: null, score: 62, n: 1 };
      s.skills = { know: 45, comm: 35, tech: 25, creat: 30, fit: 40, cook: 8, lead: 18, money: 15 };
      s.cash = 1500; s.happy = 70; s.parents.age = (start + 30) * 12;
    }
    if (start >= 22) { s.skills.know = 58; s.skills.comm = 42; s.cash = 3000; s.edu = { stage: 'none', level: o.field ? 3 : 1, field: o.field || null, score: 70, n: 1 }; if (o.field) { s.skills[D.fields[o.field].skill] += 25; s.debts.push({ type: 'study', bal: D.fields[o.field].fee * 2 * D.fields[o.field].yrs, rate: .01, pay: 220 }); } }
    s.ap = E.apMax(s);
    addFriend(s, E.age(s)); addFriend(s, E.age(s));
    E.log(s, '在和谐湾开始了新的人生。|A new life begins in Harmony Bay.');
    s.hist.push({ age: start, nw: E.netWorth(s), happy: s.happy, health: s.health });
    return s;
  };

  E.stage = function (s) {
    var a = E.age(s);
    if (s.retired) return 'retired';
    if (s.edu.stage === 'uni') return 'student';
    if (a < 13) return 'child';
    if (a < 18) return 'teen';
    return 'adult';
  };
  E.stageName = { child: '童年|Childhood', teen: '中学时代|Teen years', student: '大学生活|University', adult: '成年|Adulthood', retired: '退休|Retirement' };
  E.turnMonths = function (s) { var st = E.stage(s); return st === 'adult' ? 3 : 6; };
  E.apMax = function (s) { var st = E.stage(s); return st === 'child' ? 4 : st === 'retired' ? 4 : 5; };

  /* ---------- people ---------- */
  function newName(s, g) {
    var used = {}; s.friends.forEach(function (f) { used[f.name] = 1; }); s.kids.forEach(function (f) { used[f.name] = 1; }); if (s.partner) used[s.partner.name] = 1;
    var list = D.people[g].filter(function (n) { return !used[n]; });
    return list.length ? pick(s, list) : pick(s, D.people[g]);
  }
  function addFriend(s, age) {
    var g = rnd(s) < .5 ? 'm' : 'f';
    var f = { id: 'f' + Math.floor(rnd(s) * 1e9), name: newName(s, g), g: g, bond: 25 + Math.floor(rnd(s) * 20), trait: pick(s, D.traits), age: age };
    s.friends.push(f); if (s.friends.length > 8) { s.friends.sort(function (a, b) { return b.bond - a.bond; }); s.friends.pop(); }
    return f;
  }
  E.addFriend = addFriend;

  /* ---------- money ---------- */
  E.annualTax = function (income) {
    var bands = [[5000, 0], [20000, .01], [35000, .03], [50000, .06], [70000, .11], [100000, .19], [400000, .25], [600000, .26], [2000000, .28], [Infinity, .3]];
    var tax = 0, last = 0;
    for (var i = 0; i < bands.length; i++) { if (income <= last) break; tax += (Math.min(income, bands[i][0]) - last) * bands[i][1]; last = bands[i][0]; }
    return tax;
  };
  E.payslip = function (s, gross) {
    var epf = gross * .11, socso = Math.min(gross, 6000) * .007, relief = 9000 + Math.min(epf * 12, 4000) + s.kids.filter(function (k) { return k.age < 18 * 12; }).length * 2000 + (s.married ? 4000 : 0);
    var tax = E.annualTax(Math.max(0, gross * 12 - relief)) / 12;
    return { gross: gross, epf: epf, socso: socso, tax: tax, net: gross - epf - socso - tax, boss: gross * (gross <= 5000 ? .13 : .12) };
  };
  E.invested = function (s) { var t = 0; for (var k in s.inv) t += s.inv[k]; return t; };
  E.debtTotal = function (s) { return s.debts.reduce(function (a, d) { return a + d.bal; }, 0); };
  E.bizValue = function (s, b) {
    var h = b.hist.slice(-6), avg = h.length ? h.reduce(function (a, v) { return a + v; }, 0) / h.length : 0;
    return Math.max(D.biz[b.type].capital * s.cpi * .45 * b.branches, avg * 18);
  };
  E.breakdown = function (s) {
    var o = { cash: s.cash, savings: s.savings, invest: E.invested(s), epf: s.epf, home: s.home.value || 0, car: s.car ? s.car.value : 0, biz: s.biz.reduce(function (a, b) { return a + E.bizValue(s, b); }, 0), debt: -E.debtTotal(s) };
    return o;
  };
  E.netWorth = function (s) { var b = E.breakdown(s), t = 0; for (var k in b) t += b[k]; return Math.round(t); };
  E.funds = function (s) { return s.cash + s.savings; };
  /* pay from wallet first, then savings; false if not enough */
  E.spend = function (s, amt) {
    if (amt > E.funds(s) + .001) return false;
    var c = Math.min(Math.max(s.cash, 0), amt); s.cash -= c; s.savings -= amt - c; return true;
  };
  E.monthlyPayment = function (principal, rate, months) { var r = rate / 12; return r ? principal * r / (1 - Math.pow(1 + r, -months)) : principal / months; };
  E.salaryNow = function (s) { return s.job ? s.job.salary : 0; };
  E.income = function (s) {
    if (s.job) return s.job.salary;
    return 0;
  };
  E.loanLimit = function (s) { var inc = E.income(s) + s.biz.reduce(function (a, b) { return a + Math.max(0, b.last ? b.last.profit : 0); }, 0) + (s.partner && s.married ? s.partner.salary * .5 : 0); var pays = s.debts.reduce(function (a, d) { return a + d.pay; }, 0); return Math.max(0, inc * .6 - pays); };

  /* ---------- monthly costs (the budget) ---------- */
  E.budget = function (s) {
    var L = [], c = s.cpi, a = E.age(s), st = E.stage(s);
    var add = function (key, n, v) { if (v > 0.5) L.push({ key: key, n: n, v: v }); };
    if (st === 'child' || st === 'teen') return L;
    var h = D.homes[s.home.id], life = D.lifestyles[s.lifestyle];
    if (st === 'student') { add('food', '生活费|Living costs', 650 * c); return L; }
    add('rent', '房租|Rent', h.rent * c);
    if (s.home.id === 'parents') add('rent', '给家里贴补|Contribution at home', (s.job ? 300 : 0) * c);
    add('util', '水电网费|Utilities & internet', (h.util + 90) * c);
    var mouths = 1 + (s.married && s.partner ? .8 : 0) + s.kids.filter(function (k) { return k.age < 22 * 12; }).length * .35;
    var save = s.furniture.indexOf('fridge') >= 0 ? .95 : 1;
    add('food', '伙食|Food', life.food * mouths * c * save);
    add('fun', '娱乐与杂费|Fun & everyday', life.fun * c);
    /* people tend to spend more as they earn more */
    var earn = (s.job ? s.job.salary : 0) + s.biz.reduce(function (t, b) { return t + Math.max(0, b.last ? b.last.profit : 0); }, 0);
    add('creep', '生活水平开销|Spending that grows with income', earn * { frugal: .06, normal: .18, comfy: .34 }[s.lifestyle]);
    var car = s.car && D.cars[s.car.id];
    add('car', car ? '养车|Car running costs' : '交通|Transport', (car ? car.run : 180) * c);
    var kc = 0; s.kids.forEach(function (k) { var y = k.age / 12; kc += y < 6 ? 700 : y < 13 ? 500 : y < 18 ? 750 : 0; });
    add('kids', '子女养育|Children', kc * c);
    var kedu = 0; s.kids.forEach(function (k) { var y = k.age / 12; if (y >= 18 && y < 22 && k.uni) kedu += 1100; });
    add('kids', '子女大学费用|Children\'s university', kedu * c);
    add('parents', '孝亲费|Parents allowance', s.parents.alive ? s.parents.allow * c : 0);
    var ins = 0; for (var i in s.ins) if (s.ins[i]) ins += D.insurance[i].monthly * (i === 'medical' && a > 50 ? 1.8 : 1);
    add('ins', '保险费|Insurance', ins * c);
    s.debts.forEach(function (d) {
      var pay = d.type === 'card' ? Math.max(100, d.bal * .05) : d.pay;
      add('loan', { home: '房贷|Mortgage', car: '车贷|Car loan', study: '学贷|Study loan', personal: '个人贷款|Personal loan', card: '信用卡还款|Credit card' }[d.type], Math.min(pay, d.bal * (1 + d.rate / 12)));
    });
    return L;
  };
  /* what comes in, per month, before anything random */
  E.incomeLines = function (s) {
    var L = [], st = E.stage(s), c = s.cpi;
    var add = function (n, v, k) { if (Math.abs(v) > .5) L.push({ n: n, v: v, key: k }); };
    if (st === 'child') add('零用钱|Pocket money', 40 * c, 'pocket');
    if (st === 'teen') add('零用钱|Pocket money', 120 * c, 'pocket');
    if (s.parttime) add('兼职收入|Part-time pay', (st === 'teen' ? 450 : 900) * c, 'part');
    if (st === 'student' && s.edu.funding === 'loan') add('贷款生活津贴|Loan living allowance', 400 * c, 'allow');
    if (st === 'student' && a(s) < 24) add('父母资助|Help from parents', 300 * c, 'allow');
    if (s.job) { var p = E.payslip(s, s.job.salary); add('薪水|Salary', p.gross, 'salary'); add('公积金 EPF (11%)|EPF (11%)', -p.epf, 'epf'); add('社险 SOCSO|SOCSO', -p.socso, 'tax'); add('所得税|Income tax', -p.tax, 'tax'); }
    if (s.married && s.partner && s.partner.salary) add('伴侣分担家用|Partner\'s share', s.partner.salary * .5, 'partner');
    if (s.retired) { var left = Math.max(60, 85 * 12 - s.m); add('公积金提取|EPF drawdown', s.epf / left, 'pension'); }
    return L;
    function a(x) { return Math.floor(x.m / 12); }
  };

  /* ---------- the economy ---------- */
  var PHASES = { boom: '经济繁荣|Economic boom', normal: '经济平稳|Steady economy', recession: '经济衰退|Recession' };
  E.phaseName = PHASES;
  function market(s) {
    var ph = s.econ.phase;
    if (--s.econ.left <= 0) {
      var r = rnd(s), next = ph === 'normal' ? (r < .5 ? 'boom' : r < .75 ? 'recession' : 'normal') : 'normal';
      s.econ.phase = next; s.econ.left = next === 'recession' ? 9 + Math.floor(rnd(s) * 12) : 18 + Math.floor(rnd(s) * 36);
      if (next !== ph) E.news(s, next === 'boom' ? '经济进入繁荣期：公司抢人，股市上涨。|The economy is booming: firms are hiring and markets rise.' : next === 'recession' ? '经济衰退来了：裁员增加，股市下跌。|A recession has begun: layoffs rise and markets fall.' : '经济回到平稳。|The economy settles down.');
    }
    for (var k in D.assets) {
      var A = D.assets[k], g = A.mean / 12;
      if (A.vol) g += A.vol / Math.sqrt(12) * gauss(s);
      if (s.econ.phase === 'boom' && k !== 'fd' && k !== 'gold' && k !== 'bond') g += .006;
      if (s.econ.phase === 'recession') { if (k === 'index' || k === 'chip' || k === 'moon') g -= .014; if (k === 'gold') g += .007; }
      g = Math.max(g, -.6);
      var h = s.mkt[k]; h.push(Math.max(1, h[h.length - 1] * (1 + g))); if (h.length > 48) h.shift();
      if (s.inv[k]) s.inv[k] *= 1 + g;
    }
  }
  function yearly(s, rep) {
    var inf = clamp(.024 + .01 * gauss(s) + (s.econ.phase === 'boom' ? .006 : s.econ.phase === 'recession' ? -.008 : 0), 0, .07);
    s.cpi *= 1 + inf;
    E.news(s, J('今年通货膨胀 |Inflation this year ', (inf * 100).toFixed(1) + '%', '，一碗面大约 ' + rm(8 * s.cpi) + '。|; a bowl of noodles is about ' + rm(8 * s.cpi) + '.'));
    if (s.home.value) s.home.value *= 1 + inf + .012 + .04 * gauss(s) - (s.econ.phase === 'recession' ? .05 : 0);
    if (s.car) s.car.value *= .87;
    s.epf *= 1.055;
    var age = E.age(s);
    s.kids.forEach(function (k) {
      var y = k.age / 12;
      if (y >= 18 && y < 19 && !k.decided) { k.decided = true; k.uni = k.grades > 45; E.log(s, J(k.name, k.uni ? ' 考上了大学！| got into university!' : ' 中学毕业，开始工作。| finished school and started work.')); }
      if (y >= 22 && y < 23) E.log(s, J(k.name, ' 长大独立了。| is now grown up and independent.'));
    });
    if (s.parents.alive) {
      var pa = s.parents.age / 12;
      if (pa > 72 && rnd(s) < (pa - 72) * .025) { s.parents.alive = false; s.happy -= 18 - s.parents.bond * .05; var inh = Math.round((20000 + rnd(s) * 60000) * s.cpi); s.savings += inh; E.log(s, J('父母离世了。他们留给你 |Your parents passed away. They left you ', rm(inh), '。|.')); rep.notes.push('父母离世了。多陪陪身边的人。|Your parents have passed away. Cherish the people around you.'); }
    }
    if (s.job) {
      var J0 = D.careers[s.job.career];
      var raise = (.01 + s.job.perf / 100 * .03 + (s.econ.phase === 'boom' ? .012 : 0) - (s.econ.phase === 'recession' ? .02 : 0));
      s.job.salary *= 1 + Math.max(0, raise);
      s.job.years += 1; s.job.inLevel += 1;
      var lv = s.job.level;
      if (lv < J0.ladder.length - 1 && s.job.inLevel >= 2 && s.job.perf >= 62 && s.skills[J0.key] + s.skills.lead * .4 >= 22 + lv * 20) {
        s.job.level++; s.job.inLevel = 0; s.job.perf = 50;
        s.job.salary = Math.max(s.job.salary * 1.14, J0.ladder[s.job.level][1] * s.cpi);
        s.happy = clamp(s.happy + 8, 0, 100); s.skills.lead = clamp(s.skills.lead + 4, 0, 100);
        var t = J('升职了！现在是 |Promoted! You are now ', J0.ladder[s.job.level][0], '，月薪 ' + rm(s.job.salary) + '。|, ' + rm(s.job.salary) + ' a month.');
        E.log(s, t); rep.notes.push(t);
      }
    }
    if (s.married && s.partner && !s.retired) s.partner.salary *= 1.035;
    if (age === 60 && !s.retired) rep.notes.push('你60岁了，可以在“人生”面板选择退休。|You are 60. You can retire from the Life panel.');
    s.hist.push({ age: age, nw: E.netWorth(s), happy: Math.round(s.happy), health: Math.round(s.health) });
  }

  /* ---------- business ---------- */
  E.runBiz = function (s, b, preview) {
    var T = D.biz[b.type], c = s.cpi, sk = s.skills;
    var owner = (s.job && !s.retired) ? .3 : 1;
    var cap = (owner + b.staff.length / b.branches) * T.base * .6 * b.branches;
    var price = [0.82, 1, 1.25][b.price], pf = [1.3, 1, .68][b.price];
    var demand = T.base * Math.pow(b.branches, .72) * (.35 + b.rep / 100 * 1.1) * pf * (1 + [0, .12, .35][b.marketing]) * (s.econ.phase === 'boom' ? 1.15 : s.econ.phase === 'recession' ? .74 : 1) * (1 + sk[T.key] / 250 + sk.lead / 350);
    if (b.type === 'tech') demand *= b.rep / 45;
    if (!preview) demand *= clamp(1 + gauss(s) * .12, .6, 1.4);
    var units = Math.min(demand, cap), rev = units * T.ticket * price * c, cogs = units * T.ticket * T.cost * c;
    var wages = b.staff.reduce(function (a, p) { return a + p.wage * (p.at ? c / p.at : 1); }, 0), fixed = T.fixed * c * b.branches, mk = [0, 500, 2200][b.marketing] * c * b.branches;
    var profit = rev - cogs - wages - fixed - mk, tax = profit > 0 ? profit * .24 : 0;
    return { units: Math.round(units), demand: Math.round(demand), cap: Math.round(cap), rev: rev, cogs: cogs, wages: wages, fixed: fixed, mk: mk, tax: tax, profit: profit - tax };
  };

  /* ---------- one month ---------- */
  function month(s, rep) {
    var st = E.stage(s);
    s.m++; if (s.parents.alive) s.parents.age++;
    s.kids.forEach(function (k) { k.age++; });
    var sum = function (n, v) { rep.lines[n] = (rep.lines[n] || 0) + v; };
    var inc = E.incomeLines(s), out = E.budget(s);
    inc.forEach(function (l) {
      sum(l.n, l.v); s.cash += l.v; if (l.v > 0) rep.income += l.v; else rep.expense -= l.v;
      if (l.key === 'pension') s.epf = Math.max(0, s.epf - l.v);
    });
    if (s.job) { var p = E.payslip(s, s.job.salary); s.epf += p.epf + p.boss; }
    out.forEach(function (l) { sum(l.n, -l.v); s.cash -= l.v; rep.expense += l.v; });
    /* loans: interest, then the payment counted above */
    s.debts.forEach(function (d) { var pay = d.type === 'card' ? Math.max(100, d.bal * .05) : d.pay; if (st === 'student' && d.type === 'study') return; d.bal *= 1 + d.rate / 12; d.bal -= Math.min(pay, d.bal); });
    s.debts = s.debts.filter(function (d) { return d.bal > 1; });
    s.biz.forEach(function (b) {
      var r = E.runBiz(s, b); b.last = r; b.hist.push(r.profit); if (b.hist.length > 24) b.hist.shift(); b.months++;
      s.cash += r.profit; sum(J(b.name, ' 生意利润| business profit'), r.profit); if (r.profit > 0) rep.income += r.profit; else rep.expense -= r.profit;
      var skillAvg = b.staff.length ? b.staff.reduce(function (a, q) { return a + q.skill; }, 0) / b.staff.length : 40;
      var quality = 22 + skillAvg * .45 + s.skills[D.biz[b.type].key] * .3 + s.skills.lead * .15 - (r.demand > r.cap * 1.15 ? 14 : 0) + Math.min(b.months, 24) * .4;
      b.rep = clamp(b.rep + (quality - b.rep) * .09 + gauss(s) * 1.5, 5, 100);
      s.stress += s.job ? 1.2 : .5; s.skills.lead = clamp(s.skills.lead + .35, 0, 100); s.skills.money = clamp(s.skills.money + .2, 0, 100);
    });
    var before = E.invested(s); market(s); var gain = E.invested(s) - before;
    if (Math.abs(gain) > .5) sum('投资涨跌（账面）|Investment gain or loss', gain);
    if (s.savings > 0) { var intr = s.savings * .022 / 12; s.savings += intr; sum('储蓄利息|Savings interest', intr); }
    /* pay yourself first */
    var net = rep.income - rep.expense;
    if (s.autoInvest.pct && s.cash > 0 && s.job) {
      var move = Math.min(s.cash, s.job.salary * s.autoInvest.pct / 100);
      s.cash -= move;
      if (s.autoInvest.to === 'savings') s.savings += move; else { s.inv[s.autoInvest.to] = (s.inv[s.autoInvest.to] || 0) + move; s.cost[s.autoInvest.to] = (s.cost[s.autoInvest.to] || 0) + move; }
    }
    /* shortfall: savings, then credit card, then trouble */
    if (s.cash < 0) {
      var use = Math.min(s.savings, -s.cash); s.savings -= use; s.cash += use;
      if (s.cash < 0 && E.age(s) >= 18) {
        var card = s.debts.filter(function (d) { return d.type === 'card'; })[0];
        if (!card) { card = { type: 'card', bal: 0, rate: .18, pay: 100 }; s.debts.push(card); }
        card.bal += -s.cash; s.cash = 0; s.stress += 4;
        if (!rep.carded) { rep.carded = true; rep.notes.push('钱不够花，欠款记到了信用卡（年利率18%）。|You ran short: the gap went on your credit card at 18% a year.'); }
        if (card.bal > Math.max(12000, E.income(s) * 6) * s.cpi) bankrupt(s, rep);
      } else if (s.cash < 0) s.cash = 0;
    }
    wellbeing(s, rep);
    if (s.m % 12 === 0) yearly(s, rep);
  }
  function bankrupt(s, rep) {
    for (var k in s.inv) s.cash += s.inv[k]; s.inv = {}; s.cost = {};
    if (s.car) { s.cash += s.car.value; s.car = null; }
    if (s.home.value) { s.cash += s.home.value * .85; s.home = { id: 'room', value: 0 }; }
    s.debts.forEach(function (d) { var p = Math.min(s.cash, d.bal); d.bal -= p; s.cash -= p; });
    s.debts = s.debts.filter(function (d) { return d.bal > 1; });
    s.debts.forEach(function (d) { if (d.type === 'card' || d.type === 'personal') { d.rate = .06; d.bal *= .7; d.type = 'personal'; d.pay = E.monthlyPayment(d.bal, .06, 84); } });
    s.happy -= 22; s.stress += 25; s.flags.bankrupt = (s.flags.bankrupt || 0) + 1; if (s.home.id !== 'parents') s.home = { id: 'room', value: 0 }; s.lifestyle = 'frugal';
    var t = '债务危机：资产被变卖，进入债务重整。从节俭开始重新站起来。|Debt crisis: assets were sold and debts restructured. Start again, frugally.';
    E.log(s, t); rep.notes.push(t); rep.stop = true;
  }
  function wellbeing(s, rep) {
    var a = E.age(s), st = E.stage(s), life = D.lifestyles[s.lifestyle];
    var h = D.homes[s.home.id];
    var comfort = h.comfort + s.furniture.reduce(function (t, f) { return t + D.furniture[f].comfort; }, 0) * .6;
    /* stress */
    var load = st === 'adult' && s.job ? 24 + s.job.level * 5 : st === 'teen' ? 22 : st === 'student' ? 28 : 8;
    load += E.debtTotal(s) > Math.max(20000, E.income(s) * 30) * s.cpi ? 18 : 0;
    if (E.funds(s) < 500 && st === 'adult') load += 15;
    load += s.kids.filter(function (k) { return k.age < 72; }).length * 8;
    s.stress = clamp(s.stress + (load - s.stress) * .14, 0, 100);
    /* happiness */
    var bonds = s.friends.reduce(function (t, f) { return t + (f.bond > 50 ? 1 : 0); }, 0);
    var target = 42 + comfort * .2 + Math.min(bonds, 4) * 3 + (s.partner ? s.partner.bond * .12 : 0) + s.kids.length * 3 + (st === 'adult' && st !== 'child' ? life.happy : 0) + (s.car ? D.cars[s.car.id].joy * .4 : 0) - s.stress * .28 + (st === 'adult' && !s.job && !s.biz.length && !s.retired ? -14 : 0);
    s.happy = clamp(s.happy + (target - s.happy) * .09, 0, 100);
    /* health */
    var d = 0;
    if (a < 45 && s.health < 88) d += .35;
    if (a >= 45) d -= (a - 45) * .0075;
    d += (s.skills.fit - 35) * .004 - Math.max(0, s.stress - 55) * .014 + (st === 'adult' ? life.health * .08 : 0);
    s.furniture.forEach(function (f) { d += (D.furniture[f].health || 0) * .05; });
    if (s.happy < 25) d -= .25;
    /* children and young adults never die in this game */
    s.health = clamp(s.health + d, a < 18 ? 40 : a < 40 ? 15 : 0, 100);
    s.skills.fit = clamp(s.skills.fit - .45 - (a > 50 ? .2 : 0), 5, 100);
    s.friends.forEach(function (f) { f.bond = clamp(f.bond - .5, 0, 100); });
    if (s.partner) { s.partner.bond = clamp(s.partner.bond - .9, 0, 100); if (s.partner.bond < 8 && rnd(s) < .2) { var t = J('你和 |You and ', s.partner.name, s.married ? ' 的婚姻走到了尽头。| have divorced.' : ' 分手了。| broke up.'); if (s.married) { var half = Math.max(0, s.savings + s.cash) * .4; E.spend(s, half); } s.partner = null; s.married = false; s.happy -= 20; E.log(s, t); rep.notes.push(t); rep.stop = true; } }
    s.kids.forEach(function (k) { k.bond = clamp(k.bond - .55, 0, 100); });
    s.parents.bond = clamp(s.parents.bond - .35, 0, 100);
    /* work */
    if (s.job) {
      var J0 = D.careers[s.job.career];
      s.job.perf = clamp(s.job.perf + (s.skills[J0.key] - 30 - s.job.level * 12) * .02 + (s.happy - 50) * .012 - .6, 0, 100);
      s.skills[J0.key] = clamp(s.skills[J0.key] + .3, 0, 100);
      s.skills.comm = clamp(s.skills.comm + .1, 0, 100);
      if (s.econ.phase === 'recession' && s.job.perf < 45 && rnd(s) < .035) { var tl = J('公司裁员，你失去了 |Layoffs: you lost your job as ', J0.ladder[s.job.level][0], ' 的工作。|.'); s.lastCareer = { c: s.job.career, lv: s.job.level }; s.job = null; s.happy -= 14; E.log(s, tl); rep.notes.push(tl); rep.stop = true; }
    }
  }

  function lifeCheck(s, rep) {
    if (s.dead) return;
    var a = E.age(s), why = null;
    if (s.health <= 1) why = '健康耗尽|failing health';
    else if (a >= 62 && rnd(s) < Math.pow((a - 60) / 40, 3) * (1.7 - s.health / 100) * (E.turnMonths(s) / 12) * 1.6) why = '年老安详离世|old age, peacefully';
    else if (a >= 100) why = '百岁高龄|a hundred full years';
    if (why) { s.dead = { age: a, why: why }; s.event = null; E.log(s, J('人生落幕：|Life ended: ', why, '。|.')); rep.stop = true; }
  }

  /* advance one turn; returns what happened */
  E.endTurn = function (s) {
    var rep = { months: E.turnMonths(s), lines: {}, income: 0, expense: 0, notes: [], stop: false, nwBefore: E.netWorth(s), happyBefore: s.happy, healthBefore: s.health };
    if (s.dead) return rep;
    var before = E.stage(s);
    for (var i = 0; i < rep.months; i++) month(s, rep);
    s.turn++;
    milestones(s, before, rep);
    lifeCheck(s, rep);
    s.ap = E.apMax(s); s.cooked = {}; s.done = {};
    if (!s.dead && !s.event) G.LSEvents && G.LSEvents.roll(s, rep);
    if (s.event) rep.stop = true;
    rep.nw = E.netWorth(s);
    return rep;
  };
  function milestones(s, before, rep) {
    var a = E.age(s);
    s.friends.forEach(function (f) { f.age = a; });
    if (before === 'child' && a >= 13) { s.edu.stage = 'secondary'; s.edu.score = 0; s.edu.n = 0; var t = '升上中学了！|Secondary school begins!'; E.log(s, t); rep.notes.push(t); rep.stop = true; addFriend(s, a); }
    if (s.edu.stage === 'secondary' && a >= 17) {
      var grade = clamp(Math.round(s.skills.know * .85 + (s.edu.n ? s.edu.score / s.edu.n : 0) * 6 + 8 + gauss(s) * 4), 0, 100);
      s.edu = { stage: 'choose', level: grade >= 40 ? 1 : 0, field: null, score: grade, n: 1 };
      var letter = grade >= 80 ? 'A' : grade >= 65 ? 'B' : grade >= 50 ? 'C' : grade >= 40 ? 'D' : 'E';
      var t2 = J('SPM 中学大考成绩：|SPM exam result: ', letter + ' (' + grade + ')', '。下一步怎么走？|. What next?');
      E.log(s, t2); rep.notes.push(t2); rep.stop = true;
    }
    if (s.edu.stage === 'uni') {
      var F = D.fields[s.edu.field];
      var sem = s.edu.diploma ? F.fee * .6 : F.fee;
      sem *= s.edu.priv ? 3.4 : 1;
      sem = Math.round(sem * s.cpi);
      if (s.edu.funding === 'loan') { var L = s.debts.filter(function (d) { return d.type === 'study'; })[0]; if (!L) { L = { type: 'study', bal: 0, rate: .01, pay: 0 }; s.debts.push(L); } L.bal += sem + 2400 * s.cpi; }
      else if (s.edu.funding === 'self') { if (!E.spend(s, sem)) { var L2 = s.debts.filter(function (d) { return d.type === 'study'; })[0]; if (!L2) { L2 = { type: 'study', bal: 0, rate: .01, pay: 0 }; s.debts.push(L2); } L2.bal += sem; rep.notes.push('学费不够，差额转成学贷。|Fees short: the gap became a study loan.'); } }
      s.skills[F.skill] = clamp(s.skills[F.skill] + 4 + (s.edu.priv ? 1 : 0), 0, 100); s.skills.know = clamp(s.skills.know + 2.5, 0, 100);
      s.edu.left -= 6;
      if (s.edu.left <= 0) {
        var gpa = clamp(2.2 + (s.edu.n ? s.edu.score / s.edu.n : 0) * .28 + (s.skills.know - 50) * .012, 2, 4);
        s.edu.level = s.edu.diploma ? 2 : 3; s.edu.stage = 'done'; s.edu.gpa = +gpa.toFixed(2);
        s.debts.forEach(function (d) { if (d.type === 'study') d.pay = Math.max(100, E.monthlyPayment(d.bal, .01, 120)); });
        var t3 = J('大学毕业！|Graduated! ', F.n, '，CGPA ' + gpa.toFixed(2) + '。去找第一份工作吧。|, CGPA ' + gpa.toFixed(2) + '. Time to find your first job.');
        s.parttime = false; s.happy += 10; E.log(s, t3); rep.notes.push(t3); rep.stop = true;
      }
    }
  }

  /* choose the path after school: 'uni' | 'diploma' | 'work' */
  E.choosePath = function (s, path, field, priv, funding) {
    if (path === 'work') { s.parttime = false; s.edu.stage = 'done'; E.log(s, '中学毕业后直接工作。|Went straight to work after school.'); }
    else {
      var F = D.fields[field];
      s.edu.stage = 'uni'; s.edu.field = field; s.edu.diploma = path === 'diploma'; s.edu.priv = !!priv; s.edu.funding = funding || 'loan';
      s.edu.left = s.edu.diploma ? 24 : F.yrs * 12; s.edu.score = 0; s.edu.n = 0;
      E.log(s, J('开始读 |Started studying ', F.n, s.edu.diploma ? '（文凭）。| (diploma).' : '（学位）。| (degree).'));
    }
    s.ap = E.apMax(s);
  };
  E.retire = function (s) { if (E.age(s) < 55 || s.retired) return false; s.retired = true; s.job = null; s.parttime = false; s.happy += 8; s.stress = 10; s.ap = E.apMax(s); E.log(s, '退休了！时间终于是自己的。|Retired! Your time is finally your own.'); return true; };

  /* ---------- goals ---------- */
  E.goalProgress = function (s, g) {
    if (g === 'home') return s.home.value ? 1 : clamp(E.funds(s) / (D.homes.flat.price * s.cpi * .1 + 1), 0, .9);
    if (g === 'million') return clamp(E.netWorth(s) / 1000000, 0, 1);
    if (g === 'family') return (s.married ? .5 : s.partner ? .2 : 0) + Math.min(.5, s.kids.length * .5);
    if (g === 'top') return s.job ? (s.job.level + 1) / 5 : s.flags.topped ? 1 : 0;
    if (g === 'boss') { var p = s.biz.reduce(function (a, b) { return a + (b.hist.slice(-6).reduce(function (x, y) { return x + y; }, 0) / 6); }, 0); return clamp(p / (6000 * s.cpi), 0, 1); }
    if (g === 'world') { var u = {}; s.trips.forEach(function (t) { u[t] = 1; }); return Object.keys(u).length / 5; }
    if (g === 'retire') { var need = 240 * 2500 * s.cpi; return clamp((s.epf + E.invested(s) + s.savings) / need, 0, 1); }
    return 0;
  };
  E.score = function (s) {
    var goals = s.goals.reduce(function (a, g) { return a + E.goalProgress(s, g); }, 0) / Math.max(1, s.goals.length);
    var hist = s.hist, hap = hist.reduce(function (a, h) { return a + h.happy; }, 0) / Math.max(1, hist.length);
    var wealth = clamp(Math.log10(Math.max(1, E.netWorth(s) / s.cpi)) / 6.5, 0, 1);
    var bonds = clamp((s.friends.filter(function (f) { return f.bond > 40; }).length * .1) + (s.partner ? .3 : 0) + s.kids.reduce(function (a, k) { return a + k.bond / 300; }, 0), 0, 1);
    var parts = { goals: Math.round(goals * 100), happiness: Math.round(hap), wealth: Math.round(wealth * 100), bonds: Math.round(bonds * 100), age: clamp(Math.round(E.age(s) / .9), 0, 100) };
    parts.total = Math.round(parts.goals * .3 + parts.happiness * .25 + parts.wealth * .2 + parts.bonds * .15 + parts.age * .1);
    return parts;
  };
})(typeof window !== 'undefined' ? window : globalThis);
