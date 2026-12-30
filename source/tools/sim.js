/* Plays many whole lives with random choices and reports anything broken.  node tools/sim.js [lives] */
const path = require('path');
for (const f of ['data', 'econ', 'actions', 'events']) require(path.join(__dirname, '../src/js/' + f + '.js'));
const D = globalThis.LSData, E = globalThis.LSEcon, A = globalThis.LSActions, V = globalThis.LSEvents, O = A.ops;
let errors = new Set(); const stats = [];
const bad = (s, where) => {
  for (const k of ['cash', 'savings', 'epf', 'health', 'happy', 'stress', 'cpi']) if (!Number.isFinite(s[k])) errors.add(where + ': ' + k + ' is ' + s[k]);
  if (!Number.isFinite(E.netWorth(s))) errors.add(where + ': netWorth');
  for (const k in s.skills) if (!(s.skills[k] >= 0 && s.skills[k] <= 100)) errors.add(where + ': skill ' + k + ' ' + s.skills[k]);
  if (s.cash < -1) errors.add(where + ': negative cash ' + s.cash);
  if (s.savings < -1) errors.add(where + ': negative savings ' + s.savings);
};
const checkText = (t, where) => { if (t == null || typeof t !== 'string' || (t && t.indexOf('|') < 0)) errors.add(where + ': text not bilingual: ' + t); };
const N = +process.argv[2] || 300;
let smartMode = false;
function life(i) {
  const smart = i % 2 === 0;
  let r = i * 7919 + 1; const R = () => (r = (r * 48271) % 2147483647) / 2147483647;
  const s = E.create({ seed: i + 1, gender: i % 2 ? 'f' : 'm' });
  const places = Object.keys(D.places);
  let guard = 0;
  while (!s.dead && guard++ < 900) {
    for (let k = 0; k < 8 && s.ap > 0; k++) {
      const acts = [].concat(...places.map(p => A.forPlace(s, p))).filter(a => a.run && !(smart && (a.id === 'quit' || a.id === 'clothes')));
      const a = acts[Math.floor(R() * acts.length)];
      try { const res = A.run(s, a.id); checkText(res.msg, a.id); } catch (e) { errors.add(a.id + ': ' + e.stack.split('\n').slice(0, 2).join(' ')); }
    }
    try {
      if (s.edu.stage === 'choose' || (s.edu.stage === 'done' && s.edu.level < 2 && E.age(s) < 20 && R() < .2)) {
        const f = Object.keys(D.fields)[Math.floor(R() * 7)], u = R();
        if (s.edu.level >= 1 && u < .8) E.choosePath(s, u < .55 ? 'uni' : 'diploma', f, R() < .2, R() < .8 ? 'loan' : 'self'); else E.choosePath(s, 'work');
      }
      const age = E.age(s);
      if (age >= 18 && !s.retired && !s.job && s.edu.stage !== 'uni' && s.edu.stage !== 'choose') {
        const ok = Object.keys(D.careers).filter(c => O.eligible(s, c) === true);
        const c = ok[Math.floor(R() * ok.length)]; O.questions(s, c).forEach(q => { checkText(q[0], 'q'); q[1].forEach(x => checkText(x, 'qo')); });
        checkText(O.interview(s, c, R() < .6 ? 3 : 2).msg, 'interview');
      }
      if (age >= 18 && R() < .25) {
        const ops = [() => O.save(s, s.cash * .5), () => O.invest(s, ['index', 'chip', 'fd', 'bond', 'gold', 'moon'][Math.floor(R() * (smart ? 5 : 6))], E.funds(s) * .3), () => O.insure(s, ['medical', 'life', 'home', 'car'][Math.floor(R() * 4)]),
          () => O.buyCar(s, Object.keys(D.cars)[Math.floor(R() * 6)], R() < .7), () => O.moveHome(s, Object.keys(D.homes)[Math.floor(R() * 8)]), () => R() < .3 ? O.sellCar(s) : null,
          () => O.borrow(s, 20000), () => s.debts.length ? O.repay(s, 0) : null, () => O.openBiz(s, Object.keys(D.biz)[Math.floor(R() * 6)]), () => O.allow(s, 300),
          () => Object.keys(s.inv).length ? O.sell(s, Object.keys(s.inv)[0]) : null, () => O.trip(s, 'local'), () => O.buyFurniture(s, Object.keys(D.furniture)[Math.floor(R() * 12)])];
        const res = ops[Math.floor(R() * ops.length)](); if (res && res.msg) checkText(res.msg, 'op');
        for (const b of s.biz) { if (b.staff.length < 2 && R() < .5) O.hire(s, b, O.candidates(s, b)[0]); if (R() < .1) O.branch(s, b); if (smart && b.hist.length > 12 && b.hist.slice(-6).every(x => x < 0)) O.sellBiz(s, b); }
      }
      if (age >= 18) {
        if (s.friends.length && R() < .4) checkText(O.chat(s, s.friends[0]).msg, 'chat');
        if (!s.partner && s.friends.length && R() < .5) checkText(O.date(s, s.friends[0]).msg, 'date');
        if (s.partner && !s.married && R() < .4) O.marry(s, R() < .5 ? 'small' : 'classic');
        if (s.partner && R() < .5) O.quality(s);
        if (s.married && R() < .08) O.baby(s);
        if (smart && s.job) { s.autoInvest = { pct: 15, to: 'index' }; }
      }
      if (age >= 60 && !s.retired && R() < .2) E.retire(s);
      const rep = E.endTurn(s);
      rep.notes.forEach(n => checkText(n, 'note'));
      Object.keys(rep.lines).forEach(n => checkText(n, 'line'));
      if (s.event) {
        const v = V.view(s); checkText(v.title, 'ev ' + s.event.id); checkText(v.text, 'evt ' + s.event.id); v.choices.forEach(c => checkText(c, 'evc ' + s.event.id));
        const id = s.event.id, res = V.resolve(s, smart ? 0 : Math.floor(R() * v.choices.length)); checkText(res.msg, 'evr ' + id);
      }
      for (const k in D.goals) if (!Number.isFinite(E.goalProgress(s, k))) errors.add('goal ' + k);
      bad(s, 'age ' + E.age(s));
    } catch (e) { errors.add('turn: ' + e.stack.split('\n').slice(0, 3).join(' ')); break; }
  }
  if (smart && (i % 40) === 0) (globalThis.__bd = globalThis.__bd || []).push({ ...Object.fromEntries(Object.entries(E.breakdown(s)).map(([k, v]) => [k, Math.round(v / s.cpi)])), cpi: +s.cpi.toFixed(1), job: s.job && s.job.career, biz: s.biz.map(b => b.type + ":" + Math.round(b.hist.slice(-1)[0] / s.cpi)).join() });
  s.log.forEach(l => checkText(l.t, 'log'));
  s.news.forEach(l => checkText(l.t, 'news'));
  stats.push({ smart, age: E.age(s), nw: E.netWorth(s) / s.cpi, score: E.score(s).total, turns: s.turn, bankrupt: s.flags.bankrupt || 0, dead: !!s.dead, kids: s.kids.length, married: s.married, owned: s.home.value > 0 });
}
for (let i = 0; i < N; i++) life(i);
const med = a => a.sort((x, y) => x - y)[a.length >> 1];
for (const sm of [true, false]) {
  const g = stats.filter(x => x.smart === sm);
  console.log(sm ? 'careful' : 'random ', 'lives', g.length, 'ended', g.filter(x => x.dead).length, 'age', med(g.map(x => x.age)), 'turns', med(g.map(x => x.turns)), 'netWorth(today RM)', Math.round(med(g.map(x => x.nw))), 'score', med(g.map(x => x.score)), 'debtCrisis%', Math.round(100 * g.filter(x => x.bankrupt).length / g.length), 'married%', Math.round(100 * g.filter(x => x.married).length / g.length), 'ownsHome%', Math.round(100 * g.filter(x => x.owned).length / g.length));
}
console.log(errors.size ? 'PROBLEMS ' + errors.size + '\n' + [...errors].slice(0, 30).join('\n') : 'no problems found');

if (process.env.DEBUG) {
  const big = stats.filter(x => x.smart).sort((a, b) => b.nw - a.nw);
  console.log([0, 50, 100, 150, 199].map(i => Math.round(big[i].nw)));
  console.log(globalThis.__bd);
}
