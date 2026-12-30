/* Life Simulator 360 — everything you can do, grouped by the place where you do it. */
(function (G) {
  'use strict';
  var D = G.LSData, E = G.LSEcon, J = E.J, rm = E.rm, clamp = E.clamp;
  var A = G.LSActions = {};
  var up = function (s, k, v) { s.skills[k] = clamp(s.skills[k] + v * (s.skills[k] > 75 ? .5 : 1), 0, 100); };
  var mood = function (s, happy, stress, health) { s.happy = clamp(s.happy + (happy || 0), 0, 100); s.stress = clamp(s.stress + (stress || 0), 0, 100); s.health = clamp(s.health + (health || 0), 0, 100); };
  var isKid = function (s) { return E.age(s) < 13; };
  var adult = function (s) { return E.age(s) >= 18; };
  var cost = function (s, base) { return E.price(s, base); };
  /* the same thing done again in one turn helps less */
  var wear = function (s, id) { s.done = s.done || {}; var n = s.done[id] = (s.done[id] || 0) + 1; return n === 1 ? 1 : n === 2 ? .6 : .3; };

  var list = [];
  function add(o) { list.push(o); }

  /* ---- home ---- */
  add({ id: 'rest', place: 'home', e: '😴', n: '好好睡一觉|Have a good rest', ap: 1, hours: 9, run: function (s, k) { mood(s, 2 * k, -14 * k, 3 * k); return '睡得很香，精神回来了。|A deep sleep. You feel restored.'; } });
  add({ id: 'homework', place: 'home', e: '📖', n: '在家温习|Study at home', ap: 1, hours: 3, show: function (s) { return E.age(s) < 18 || s.edu.stage === 'uni'; }, run: function (s, k) { var b = s.furniture.indexOf('desk') >= 0 ? 1.4 : 1; up(s, 'know', 3 * k * b); s.edu.score += 1 * k; s.edu.n = Math.max(s.edu.n, 1); mood(s, -1, 3); return '又弄懂了几道难题。|A few hard questions finally make sense.'; } });
  add({ id: 'cook', place: 'home', e: '🍳', n: '下厨做饭|Cook a meal', ap: 1, hours: 2, panel: 'cook' });
  add({ id: 'family', place: 'home', e: '👨‍👩‍👧', n: '陪伴家人|Family time', ap: 1, hours: 3, run: function (s, k) { s.parents.bond = clamp(s.parents.bond + (s.parents.alive ? 8 * k : 0), 0, 100); if (s.partner && s.married) s.partner.bond = clamp(s.partner.bond + 9 * k, 0, 100); s.kids.forEach(function (c) { c.bond = clamp(c.bond + 9 * k, 0, 100); }); mood(s, 6 * k, -7 * k); return '一起聊天、看节目、笑成一团。|Talking, watching a show and laughing together.'; } });
  add({ id: 'kids', place: 'home', e: '🧒', n: '辅导孩子功课|Help the children study', ap: 1, hours: 2, show: function (s) { return s.kids.some(function (k) { return k.age >= 48 && k.age < 216; }); }, run: function (s, k) { s.kids.forEach(function (c) { if (c.age >= 48 && c.age < 216) { c.grades = clamp((c.grades || 40) + 6 * k, 0, 100); c.bond = clamp(c.bond + 4 * k, 0, 100); } }); mood(s, 2, 2); return '孩子的功课进步了，也更黏你了。|Their schoolwork improves, and you grow closer.'; } });
  add({ id: 'hobby', place: 'home', e: '🎨', n: '玩兴趣爱好|Enjoy a hobby', ap: 1, hours: 2, run: function (s, k) { up(s, 'creat', 3 * k); if (s.furniture.indexOf('piano') >= 0) up(s, 'creat', 2 * k); mood(s, 6 * k, -8 * k); return '专注做喜欢的事，时间过得好快。|Lost in something you love.'; } });
  add({ id: 'piggy', place: 'home', e: '🐷', n: '存进储钱罐|Put money in the piggy bank', ap: 0, hours: 0, show: isKid, can: function (s) { return s.cash >= 10 || '钱包里不到 RM10。|Less than RM10 in your pocket.'; }, run: function (s) { var v = Math.floor(s.cash / 10) * 10; s.cash -= v; s.savings += v; up(s, 'money', 3 * wear(s, 'pig')); return J('存了 |Saved ', rm(v), '。先存后花！|. Save first, spend later!'); } });
  add({ id: 'decorate', place: 'home', e: '🛋️', n: '布置我的家|Arrange my home', ap: 0, hours: 0, show: adult, panel: 'decor' });

  /* ---- school ---- */
  add({ id: 'class', place: 'school', e: '✏️', n: '认真上课|Pay attention in class', ap: 1, hours: 5, show: function (s) { return E.age(s) < 18; }, run: function (s, k) { up(s, 'know', 3.5 * k); up(s, 'comm', 1 * k); s.edu.score += 1 * k; s.edu.n = Math.max(s.edu.n, 1); mood(s, -1, 2); return '老师讲的你都听懂了。|You followed the whole lesson.'; } });
  add({ id: 'sportclub', place: 'school', e: '⚽', n: '参加运动社团|Join sports club', ap: 1, hours: 2, show: function (s) { return E.age(s) < 18; }, run: function (s, k) { up(s, 'fit', 6 * k); up(s, 'lead', 2 * k); mood(s, 5 * k, -6 * k, 2 * k); return '汗流浃背，和队友击掌。|Sweaty, happy, high-fives all round.'; } });
  add({ id: 'artclub', place: 'school', e: '🎭', n: '美术·戏剧社|Art & drama club', ap: 1, hours: 2, show: function (s) { return E.age(s) < 18; }, run: function (s, k) { up(s, 'creat', 5 * k); up(s, 'comm', 2 * k); mood(s, 5 * k, -5 * k); return '上台表演，掌声响起。|You perform, and they clap.'; } });
  add({ id: 'robot', place: 'school', e: '🤖', n: '机器人编程社|Robotics & coding club', ap: 1, hours: 2, show: function (s) { return E.age(s) >= 9 && E.age(s) < 18; }, run: function (s, k) { up(s, 'tech', 5 * k); up(s, 'know', 1 * k); mood(s, 4 * k); return '你的小车终于会自己转弯了！|Your little robot finally turns by itself!'; } });
  add({ id: 'debate', place: 'school', e: '🗣️', n: '当班长·辩论|Class monitor & debate', ap: 1, hours: 2, show: function (s) { return E.age(s) >= 11 && E.age(s) < 18; }, run: function (s, k) { up(s, 'lead', 4 * k); up(s, 'comm', 3 * k); mood(s, 2, 4); return '学会了让别人愿意听你说。|You learn how to get people to listen.'; } });
  add({ id: 'classmate', place: 'school', e: '🤝', n: '认识新同学|Make a new friend', ap: 1, hours: 1, show: function (s) { return E.age(s) < 18; }, run: function (s) { var f = E.addFriend(s, E.age(s)); up(s, 'comm', 2); mood(s, 4); return J('认识了 |You met ', f.name, '（' + E.zh(f.trait) + '）。| (' + E.en(f.trait) + ').'); } });
  add({ id: 'teenjob', place: 'mall', e: '🧋', n: '周末兼职（开/关）|Weekend job (on/off)', ap: 0, hours: 0, show: function (s) { return (E.age(s) >= 15 && E.age(s) < 18) || s.edu.stage === 'uni'; }, run: function (s) { s.parttime = !s.parttime; if (s.parttime) { up(s, 'comm', 2 * wear(s, 'pt')); up(s, 'money', 2 * wear(s, 'ptm')); s.stress += 6; return '开始做兼职：有收入，但比较累。|Weekend job started: money in, energy out.'; } return '停了兼职，专心读书。|Weekend job stopped to focus on study.'; } });

  /* ---- university ---- */
  add({ id: 'path', place: 'uni', e: '🧭', n: '选择升学或工作|Choose study or work', ap: 0, hours: 0, show: function (s) { return s.edu.stage === 'choose' || (adult(s) && !s.retired && s.edu.stage !== 'uni' && s.edu.level < 3); }, panel: 'path' });
  add({ id: 'lecture', place: 'uni', e: '🧑‍🏫', n: '上课做研究|Lectures & lab work', ap: 1, hours: 6, show: function (s) { return s.edu.stage === 'uni'; }, run: function (s, k) { var F = D.fields[s.edu.field]; up(s, F.skill, 4 * k); up(s, 'know', 2 * k); s.edu.score += 1 * k; s.edu.n = Math.max(s.edu.n, 1) + .0; mood(s, 0, 5); return '实验数据终于对上了。|The lab results finally match.'; } });
  add({ id: 'campus', place: 'uni', e: '🎪', n: '社团与活动|Societies & events', ap: 1, hours: 4, show: function (s) { return s.edu.stage === 'uni'; }, run: function (s, k) { up(s, 'lead', 4 * k); up(s, 'comm', 4 * k); if (Math.random() < .5) { var f = E.addFriend(s, E.age(s)); mood(s, 7 * k, -5); return J('办活动时认识了 |Running an event you met ', f.name, '。|.'); } mood(s, 7 * k, -5); return '迎新晚会办得很成功。|The orientation night was a hit.'; } });
  add({ id: 'intern', place: 'office', e: '🧳', n: '当实习生|Do an internship', ap: 2, hours: 8, show: function (s) { return s.edu.stage === 'uni'; }, run: function (s, k) { up(s, D.fields[s.edu.field].skill, 7 * k); up(s, 'comm', 3 * k); var v = cost(s, 2400); s.cash += v; s.flags.intern = (s.flags.intern || 0) + 1; mood(s, 2, 6); return J('实习结束，赚到津贴 |Internship done. Allowance ', rm(v), '，面试时会加分。|. It will help at interviews.'); } });

  /* ---- jobs ---- */
  ['office', 'hospital', 'school', 'bank', 'restaurant', 'mall'].forEach(function (pl) {
    add({ id: 'work-' + pl, place: pl, e: '💼', n: '努力工作|Put in extra work', ap: 1, hours: 9, show: function (s) { return !!s.job && D.careers[s.job.career].place === pl; }, run: function (s, k) { var C = D.careers[s.job.career]; s.job.perf = clamp(s.job.perf + 11 * k, 0, 100); up(s, C.key, 1.8 * k); mood(s, -1, 9); return '项目按时交付，主管记住了你。|Delivered on time. Your boss noticed.'; } });
    add({ id: 'train-' + pl, place: pl, e: '📈', n: '进修培训|Take a training course', ap: 1, hours: 6, show: function (s) { return !!s.job && D.careers[s.job.career].place === pl; }, can: function (s) { return E.funds(s) >= cost(s, 600) || J('需要 |Needs ', rm(cost(s, 600))); }, run: function (s, k) { E.spend(s, cost(s, 600)); var C = D.careers[s.job.career]; up(s, C.key, 5 * k); up(s, 'lead', 2 * k); s.job.perf = clamp(s.job.perf + 3 * k, 0, 100); mood(s, 1, 4); return '考到了新的专业证书。|A new professional certificate.'; } });
    add({ id: 'raise-' + pl, place: pl, e: '🗣️', n: '争取加薪|Ask for a raise', ap: 1, hours: 1, show: function (s) { return !!s.job && D.careers[s.job.career].place === pl; }, can: function (s) { return s.job.asked !== E.year(s) || '今年已经谈过了。|You already asked this year.'; }, run: function (s) { s.job.asked = E.year(s); var p = (s.job.perf - 45) / 70 + s.skills.comm / 250; if (E.rnd(s) < p) { var r = 1.06 + E.rnd(s) * .05; s.job.salary *= r; mood(s, 8); return J('老板同意了！月薪 |Yes! Your pay is now ', rm(s.job.salary), '。|.'); } mood(s, -5, 4); return '这次没成功。先把成绩做出来再谈。|Not this time. Build a record first, then ask again.'; }, tip: '谈薪水前，先准备好你做到了什么。|Before asking, list what you have delivered.' });
  });
  add({ id: 'jobs', place: 'office', e: '📄', n: '找工作·面试|Find a job & interview', ap: 1, hours: 4, show: function (s) { return adult(s) && !s.retired && s.edu.stage !== 'choose' && s.edu.stage !== 'uni'; }, panel: 'jobs', free: true });
  add({ id: 'quit', place: 'office', e: '🚪', n: '辞职|Resign', ap: 0, hours: 0, show: function (s) { return !!s.job; }, confirm: '确定辞职吗？薪水会停止。|Resign? Your salary stops.', run: function (s) { E.log(s, J('辞去了 |Resigned as ', D.careers[s.job.career].ladder[s.job.level][0], '。|.')); s.lastCareer = { c: s.job.career, lv: s.job.level }; s.job = null; mood(s, 4, -15); return '你递交了辞呈。|You handed in your notice.'; } });

  /* ---- hospital ---- */
  add({ id: 'checkup', place: 'hospital', e: '🩺', n: '健康检查|Health check-up', ap: 1, hours: 3, can: function (s) { return !adult(s) || E.funds(s) >= cost(s, 250) || J('需要 |Needs ', rm(cost(s, 250))); }, run: function (s, k) { if (adult(s)) E.spend(s, cost(s, 250)); var h = 4 * k + (s.health < 60 ? 6 : 0); mood(s, 0, -3, h); return s.health < 55 ? '医生发现了问题，及早治疗，还来得及。|The doctor caught something early. Treatment helps.' : '指标大多正常。继续保持运动和睡眠。|Results look mostly fine. Keep moving and sleeping well.'; }, tip: '早发现早治疗，通常比晚治省很多钱。|Catching things early usually costs far less.' });
  add({ id: 'treat', place: 'hospital', e: '🏥', n: '住院治疗|Hospital treatment', ap: 2, hours: 24, show: function (s) { return s.health < 70; }, can: function (s) { var c = cost(s, s.ins.medical ? 800 : 9000); return !adult(s) || E.funds(s) >= c || J('需要 |Needs ', rm(c)); }, run: function (s) { if (adult(s)) E.spend(s, cost(s, s.ins.medical ? 800 : 9000)); mood(s, -3, -10, 22); return s.ins.medical ? '医药卡付了大部分账单。|Your medical card paid most of the bill.' : '身体好多了，但账单很贵——医药卡能分担这种风险。|Much better, but costly. A medical card would have carried most of it.'; } });
  add({ id: 'counsel', place: 'hospital', e: '💬', n: '心理辅导|Talk to a counsellor', ap: 1, hours: 1, show: function (s) { return s.stress > 35; }, can: function (s) { return !adult(s) || E.funds(s) >= cost(s, 150) || J('需要 |Needs ', rm(cost(s, 150))); }, run: function (s, k) { if (adult(s)) E.spend(s, cost(s, 150)); mood(s, 6 * k, -22 * k); return '说出来之后，肩膀轻了很多。|Saying it out loud lightens the load.'; } });

  /* ---- bank, shops, business, showroom, property ---- */
  add({ id: 'bank', place: 'bank', e: '🏦', n: '存款·投资·贷款·保险|Save, invest, borrow, insure', ap: 0, hours: 1, show: adult, panel: 'bank' });
  add({ id: 'kidbank', place: 'bank', e: '🐷', n: '开儿童储蓄户口|Children\'s savings account', ap: 1, hours: 1, show: function (s) { return !adult(s); }, run: function (s, k) { var v = Math.max(0, Math.floor(s.cash)); s.cash -= v; s.savings += v; up(s, 'money', 5 * k); return J('存入 |Deposited ', rm(v), '。银行会付利息，钱会自己长大。|. The bank pays interest, so it grows by itself.'); } });
  add({ id: 'grocery', place: 'mall', e: '🛒', n: '买菜（3份食材）|Buy groceries (3 portions)', ap: 0, hours: 1, show: adult, can: function (s) { return E.funds(s) >= cost(s, 45) || '钱不够。|Not enough money.'; }, run: function (s) { E.spend(s, cost(s, 45)); s.pantry += 3; return J('食材进冰箱了（现有 |Groceries in the fridge (now ', s.pantry + '', ' 份）。| portions).'); } });
  add({ id: 'furn', place: 'mall', e: '🛋️', n: '买家具电器|Buy furniture & appliances', ap: 0, hours: 2, show: adult, panel: 'furn' });
  add({ id: 'clothes', place: 'mall', e: '👔', n: '买新衣服|Buy new clothes', ap: 1, hours: 2, show: adult, can: function (s) { return E.funds(s) >= cost(s, 300) || '钱不够。|Not enough money.'; }, run: function (s, k) { E.spend(s, cost(s, 300)); up(s, 'comm', 1.5 * k); if (s.job) s.job.perf = clamp(s.job.perf + 2 * k, 0, 100); mood(s, 5 * k); return '整个人精神多了。|You look and feel sharper.'; } });
  add({ id: 'cinema', place: 'mall', e: '🎬', n: '看电影逛街|Cinema & window shopping', ap: 1, hours: 3, can: function (s) { return E.funds(s) >= cost(s, 25) || '钱不够。|Not enough money.'; }, run: function (s, k) { E.spend(s, cost(s, 25)); mood(s, 7 * k, -8 * k); return '放空两小时，心情好多了。|Two hours off. Much better.'; } });
  add({ id: 'snack', place: 'mall', e: '🍭', n: '买零食玩具|Buy snacks & toys', ap: 0, hours: 1, show: function (s) { return !adult(s); }, can: function (s) { return s.cash >= cost(s, 15) || '零用钱不够。|Not enough pocket money.'; }, run: function (s) { s.cash -= cost(s, 15); mood(s, 4 * wear(s, 'snack'), 0, -1); return '开心是开心，钱也没了。想要和需要不一样哦。|Fun, but the money is gone. Wants are not needs.'; } });
  add({ id: 'eat', place: 'restaurant', e: '🍜', n: '吃一顿|Have a meal', ap: 1, hours: 2, panel: 'meals', free: true });
  add({ id: 'biz', place: 'biz', e: '🏪', n: '创业·管理生意|Start & run businesses', ap: 0, hours: 2, show: adult, panel: 'biz' });
  add({ id: 'bizvisit', place: 'biz', e: '🧑‍🍳', n: '亲自坐镇|Work a shift in your business', ap: 1, hours: 8, show: function (s) { return s.biz.length > 0; }, run: function (s, k) { s.biz.forEach(function (b) { b.rep = clamp(b.rep + 5 * k, 0, 100); }); up(s, 'lead', 2 * k); mood(s, 2, 8); return '顾客看到老板亲自招呼，口碑变好了。|Customers like seeing the boss. Reputation rises.'; } });
  add({ id: 'cars', place: 'cars', e: '🚗', n: '看车·买车卖车|Browse, buy or sell cars', ap: 0, hours: 2, show: adult, panel: 'cars' });
  add({ id: 'realty', place: 'realty', e: '🔑', n: '租房·买房|Rent or buy a home', ap: 0, hours: 2, show: adult, panel: 'homes' });
  add({ id: 'travel', place: 'airport', e: '✈️', n: '订旅行|Book a trip', ap: 2, hours: 48, panel: 'travel', free: true, show: adult });
  add({ id: 'familytrip', place: 'airport', e: '🧳', n: '跟爸妈去旅行|Holiday with your parents', ap: 2, hours: 48, show: function (s) { return !adult(s) && s.parents.alive; }, run: function (s) { mood(s, 12, -10, 2); s.parents.bond = clamp(s.parents.bond + 10, 0, 100); up(s, 'know', 2); return '第一次看到那么大的海！|The biggest sea you have ever seen!'; } });

  /* ---- park and community ---- */
  add({ id: 'exercise', place: 'park', e: '🏃', n: '跑步运动|Run & exercise', ap: 1, hours: 2, run: function (s, k) { up(s, 'fit', 7 * k); mood(s, 4 * k, -10 * k, 2 * k); return '流了一身汗，睡得更好。|A good sweat. You will sleep better.'; } });
  add({ id: 'play', place: 'park', e: '🪁', n: '和朋友玩|Play with friends', ap: 1, hours: 3, show: function (s) { return !adult(s); }, run: function (s, k) { up(s, 'fit', 3 * k); up(s, 'comm', 2 * k); s.friends.slice(0, 3).forEach(function (f) { f.bond = clamp(f.bond + 8 * k, 0, 100); }); mood(s, 10 * k, -10 * k); return '放风筝、玩捉迷藏，笑到肚子痛。|Kites and hide-and-seek until your sides hurt.'; } });
  add({ id: 'picnic', place: 'park', e: '🧺', n: '约朋友野餐|Picnic with friends & family', ap: 1, hours: 4, show: adult, can: function (s) { return E.funds(s) >= cost(s, 60) || '钱不够。|Not enough money.'; }, run: function (s, k) { E.spend(s, cost(s, 60)); s.friends.forEach(function (f) { f.bond = clamp(f.bond + 6 * k, 0, 100); }); if (s.partner) s.partner.bond = clamp(s.partner.bond + 6 * k, 0, 100); s.kids.forEach(function (c) { c.bond = clamp(c.bond + 7 * k, 0, 100); }); mood(s, 9 * k, -10 * k); return '阳光、草地、好朋友。|Sunshine, grass and good company.'; } });
  add({ id: 'meet', place: 'park', e: '👋', n: '认识新朋友|Meet someone new', ap: 1, hours: 2, show: adult, run: function (s) { var f = E.addFriend(s, E.age(s)); up(s, 'comm', 2 * wear(s, 'meet')); mood(s, 3); return J('认识了 |You met ', f.name, '（' + E.zh(f.trait) + '）。在“关系”里继续联系。| (' + E.en(f.trait) + '). Stay in touch from People.'); } });
  add({ id: 'read', place: 'hall', e: '📚', n: '泡图书馆|Read at the library', ap: 1, hours: 3, run: function (s, k) { up(s, 'know', 3 * k); up(s, 'creat', 2 * k); mood(s, 2, -5 * k); return '一本好书，打开一个世界。|A good book opens a whole world.'; } });
  add({ id: 'moneyclass', place: 'hall', e: '💡', n: '上理财课|Money class', ap: 1, hours: 2, run: function (s, k) { up(s, 'money', 9 * k); var tips = ['先存下收入的两成，再花剩下的。|Save a fifth of your pay first, then spend the rest.', '留 3–6 个月开销当应急钱。|Keep 3–6 months of costs as an emergency fund.', '高收益总有高风险，“保本高息”多半是骗局。|High return means high risk. "Guaranteed high profit" is usually a scam.', '信用卡只还最低额，利息会越滚越大。|Paying only the card minimum makes interest snowball.', '投资要分散，时间越长波动越小。|Spread your money; time smooths the swings.', '买房前算清楚：月供最好不超过收入三成。|Before buying a home, keep the instalment near a third of income or less.']; var t = tips[(s.flags.tip = (s.flags.tip || 0) + 1) % tips.length]; return J('理财课重点：|Class takeaway: ', t); } });
  add({ id: 'cookclass', place: 'hall', e: '👩‍🍳', n: '上烹饪班|Cooking class', ap: 1, hours: 3, can: function (s) { return !adult(s) || E.funds(s) >= cost(s, 80) || '钱不够。|Not enough money.'; }, run: function (s, k) { if (adult(s)) E.spend(s, cost(s, 80)); up(s, 'cook', 9 * k); mood(s, 4 * k, -4); return '刀工进步了！|Your knife skills improve!'; } });
  add({ id: 'codecourse', place: 'hall', e: '🧑‍💻', n: '晚间技能班|Evening skills course', ap: 1, hours: 3, show: adult, can: function (s) { return E.funds(s) >= cost(s, 350) || '钱不够。|Not enough money.'; }, run: function (s, k) { E.spend(s, cost(s, 350)); up(s, 'tech', 6 * k); up(s, 'creat', 2 * k); up(s, 'comm', 2 * k); mood(s, 0, 5); return '下班后学新本事，履历更好看。|New skills after work. A better CV.'; } });
  add({ id: 'volunteer', place: 'hall', e: '🧡', n: '做义工|Volunteer', ap: 1, hours: 4, run: function (s, k) { up(s, 'comm', 2 * k); up(s, 'lead', 3 * k); mood(s, 9 * k, -5); return '帮到别人，自己也很满足。|Helping others fills you up.'; } });

  A.list = list;
  A.byId = {}; list.forEach(function (a) { A.byId[a.id] = a; });
  A.forPlace = function (s, place) { return list.filter(function (a) { return a.place === place && (!a.show || a.show(s)); }); };
  A.run = function (s, id, arg) {
    var a = A.byId[id];
    if (!a) return { ok: false, msg: '无法进行。|Not possible.' };
    if (a.show && !a.show(s)) return { ok: false, msg: '现在还不能做这件事。|You can\'t do that right now.' };
    if (s.ap < a.ap) return { ok: false, msg: '这段时间的精力用完了，按“下一段时间”继续。|No time left this period. Tap "Next period".' };
    var c = a.can ? a.can(s) : true;
    if (c !== true) return { ok: false, msg: c };
    if (!a.run) return { ok: false, msg: '' };
    var k = wear(s, id), msg = a.run(s, k, arg);
    s.ap -= a.ap;
    return { ok: true, msg: msg, hours: a.hours, tip: a.tip };
  };
  /* for panels that use up time themselves */
  A.use = function (s, ap) { if (s.ap < ap) return false; s.ap -= ap; return true; };

  /* ---------- panel operations ---------- */
  var O = A.ops = {};
  O.cook = function (s, id, quality) {
    var R = D.recipes[id];
    if (s.skills.cook < R.level) return { ok: false, msg: '厨艺还不够。|Cooking skill is too low.' };
    if (E.age(s) >= 18 && s.pantry < R.need) return { ok: false, msg: '食材不够，先去商场买菜。|Not enough groceries. Shop at the mall.' };
    if (!A.use(s, 1)) return { ok: false, msg: '这段时间的精力用完了。|No time left this period.' };
    if (E.age(s) >= 18) s.pantry -= R.need;
    var q = clamp(quality, 0, 1), k = wear(s, 'cook');
    up(s, 'cook', (3 + q * 6) * k);
    mood(s, R.happy * q * k, -4, R.health * q * k);
    if (R.bond && q > .4) { s.friends.forEach(function (f) { f.bond = clamp(f.bond + R.bond * k, 0, 100); }); if (s.partner) s.partner.bond = clamp(s.partner.bond + R.bond * k, 0, 100); s.parents.bond = clamp(s.parents.bond + R.bond * k, 0, 100); s.kids.forEach(function (c) { c.bond = clamp(c.bond + R.bond * k, 0, 100); }); }
    return { ok: true, msg: q > .75 ? J(R.n, '大成功！| came out brilliantly!') : q > .4 ? J(R.n, '还不错。| turned out fine.') : J(R.n, '有点焦了……下次会更好。| got a bit burnt... next time.'), hours: 2 };
  };
  O.meal = function (s, id) {
    var M = D.meals[id], price = cost(s, M.price);
    if (E.age(s) < 18) price = Math.min(price, cost(s, 10));
    if (E.funds(s) < price) return { ok: false, msg: '钱不够。|Not enough money.' };
    if (!A.use(s, 1)) return { ok: false, msg: '这段时间的精力用完了。|No time left this period.' };
    E.spend(s, price); var k = wear(s, 'meal');
    mood(s, M.happy * k, -3, M.health * k);
    if (M.bond) { if (s.partner) s.partner.bond = clamp(s.partner.bond + M.bond * k, 0, 100); s.friends.forEach(function (f) { f.bond = clamp(f.bond + M.bond * .6 * k, 0, 100); }); }
    return { ok: true, msg: J('吃得很满足，花了 |A satisfying meal for ', rm(price), '。|.'), hours: 2 };
  };
  O.trip = function (s, id) {
    var T = D.trips[id], n = 1 + (s.married ? 1 : 0) + s.kids.filter(function (k) { return k.age < 216; }).length * .7, price = cost(s, T.price * n);
    if (E.funds(s) < price) return { ok: false, msg: J('需要 |Needs ', rm(price), '。|.') };
    if (!A.use(s, 2)) return { ok: false, msg: '需要 2 点精力。|A trip needs 2 time points.' };
    E.spend(s, price); s.trips.push(id);
    var k = wear(s, 'trip');
    mood(s, T.happy * k, -25 * k, T.health * k);
    if (s.partner) s.partner.bond = clamp(s.partner.bond + 14 * k, 0, 100);
    s.kids.forEach(function (c) { c.bond = clamp(c.bond + 12 * k, 0, 100); });
    up(s, 'creat', 3 * k); up(s, 'comm', 1);
    E.log(s, J('旅行：|Trip: ', T.n, '。|.'));
    return { ok: true, msg: J(T.n, '：难忘的回忆。花费 |: memories for life. Cost ', rm(price), '。|.'), hours: 48 };
  };
  O.buyFurniture = function (s, id) {
    var F = D.furniture[id], price = cost(s, F.price);
    if (s.furniture.indexOf(id) >= 0) return { ok: false, msg: '已经有了。|You already have it.' };
    if (!E.spend(s, price)) return { ok: false, msg: '钱不够。|Not enough money.' };
    s.furniture.push(id); mood(s, 3);
    return { ok: true, msg: J('送到家了：|Delivered to your home: ', F.n, '。|.') };
  };
  O.sellCar = function (s) {
    if (!s.car) return { ok: false, msg: '你没有车。|You have no car.' };
    var v = Math.round(s.car.value * .92), loan = s.debts.filter(function (d) { return d.type === 'car'; })[0];
    s.cash += v;
    if (loan) { if (!E.spend(s, loan.bal)) { s.cash -= v; return { ok: false, msg: '卖车钱不够还清车贷。|The sale would not clear the car loan.' }; } s.debts = s.debts.filter(function (d) { return d !== loan; }); }
    s.car = null;
    return { ok: true, msg: J('车卖了 |Car sold for ', rm(v), loan ? '，车贷已还清。|; the loan is paid off.' : '。|.') };
  };
  O.buyCar = function (s, id, loan) {
    var C = D.cars[id], price = cost(s, C.price);
    if (s.car) return { ok: false, msg: '先卖掉现在的车。|Sell your current car first.' };
    if (!loan) { if (!E.spend(s, price)) return { ok: false, msg: '现金不够，可以考虑车贷。|Not enough cash. Consider a loan.' }; }
    else {
      var down = Math.round(price * .1), prin = price - down, pay = prin * (1 + .03 * 7) / 84;
      if (E.funds(s) < down) return { ok: false, msg: J('首付要 |Down payment is ', rm(down), '。|.') };
      if (pay > E.loanLimit(s)) return { ok: false, msg: J('银行不批：月供 |Bank says no: the instalment of ', rm(pay), ' 超过你的负担能力。| is more than your income supports.') };
      E.spend(s, down); s.debts.push({ type: 'car', bal: prin, rate: .055, pay: E.monthlyPayment(prin, .055, 84) });
    }
    s.car = { id: id, value: price * .85 }; mood(s, C.joy);
    E.log(s, J('买了|Bought a ', C.n, '。|.'));
    return { ok: true, msg: J('新车到手：|Your new ride: ', C.n, '！走到车旁就能开。|! Walk up to it to drive.') };
  };
  O.moveHome = function (s, id) {
    var H = D.homes[id], cur = s.home;
    if (cur.id === id) return { ok: false, msg: '你已经住在这里。|You already live here.' };
    var proceeds = 0, mort = s.debts.filter(function (d) { return d.type === 'home'; })[0];
    if (cur.value) proceeds = cur.value * .96 - (mort ? mort.bal : 0);
    if (H.kind === 'own') {
      var price = cost(s, H.price), down = Math.round(price * .1), fees = Math.round(price * .025), prin = price - down, pay = E.monthlyPayment(prin, .042, 360);
      /* enough money for the whole price: no mortgage needed */
      if (E.funds(s) + Math.max(0, proceeds) >= price + fees + cost(s, 20000)) {
        s.cash += proceeds; if (mort) s.debts = s.debts.filter(function (d) { return d !== mort; });
        E.spend(s, price + fees); s.home = { id: id, value: price }; mood(s, 14);
        E.log(s, J('全款买下了：|Bought outright: ', H.n, '（' + rm(price) + '）。| (' + rm(price) + ').'));
        return { ok: true, msg: J('全款买下 |Paid in full for your new home: ', H.n, '，没有房贷！|. No mortgage!') };
      }
      if (E.funds(s) + Math.max(0, proceeds) < down + fees) return { ok: false, msg: J('首付和手续费要 |Down payment and fees come to ', rm(down + fees), '。|.') };
      var limit = E.loanLimit(s) + (mort ? mort.pay : 0);
      if (pay > limit) return { ok: false, msg: J('银行不批：月供约 |Bank says no: about ', rm(pay), '，你目前最多能供 ' + rm(limit) + '。| a month, but you can carry at most ' + rm(limit) + '.') };
      s.cash += proceeds; if (mort) s.debts = s.debts.filter(function (d) { return d !== mort; });
      E.spend(s, down + fees); s.debts.push({ type: 'home', bal: prin, rate: .042, pay: pay }); s.home = { id: id, value: price };
      mood(s, 12);
      E.log(s, J('买下了自己的家：|Bought a home: ', H.n, '（' + rm(price) + '）。| (' + rm(price) + ').'));
      return { ok: true, msg: J('恭喜！钥匙到手：|Congratulations! The keys are yours: ', H.n, '。月供 ' + rm(pay) + '，30年。|. ' + rm(pay) + ' a month for 30 years.') };
    }
    if (H.rent) { var dep = cost(s, H.rent * 3); if (E.funds(s) + Math.max(0, proceeds) < dep) return { ok: false, msg: J('要先付押金 |You need a deposit of ', rm(dep), '。|.') }; s.cash += proceeds; E.spend(s, dep * (cur.kind === 'rent' ? .34 : 1)); }
    else s.cash += proceeds;
    if (mort) s.debts = s.debts.filter(function (d) { return d !== mort; });
    s.home = { id: id, value: 0 };
    if (s.cash < 0) { s.savings += s.cash; s.cash = 0; if (s.savings < 0) { s.debts.push({ type: 'personal', bal: -s.savings, rate: .08, pay: E.monthlyPayment(-s.savings, .08, 60) }); s.savings = 0; } }
    E.log(s, J('搬到了|Moved to: ', H.n, '。|.'));
    return { ok: true, msg: J('搬家完成：|Moved in: ', H.n, '。|.') };
  };

  /* bank */
  O.save = function (s, v) { v = Math.min(v, s.cash); if (v <= 0) return { ok: false, msg: '钱包是空的。|No cash to save.' }; s.cash -= v; s.savings += v; return { ok: true, msg: J('存入 |Saved ', rm(v)) }; };
  O.withdraw = function (s, v) { v = Math.min(v, s.savings); if (v <= 0) return { ok: false, msg: '储蓄是空的。|No savings to take out.' }; s.savings -= v; s.cash += v; return { ok: true, msg: J('取出 |Withdrew ', rm(v)) }; };
  O.invest = function (s, k, v) { v = Math.min(v, E.funds(s)); if (v < 1) return { ok: false, msg: '钱不够。|Not enough money.' }; E.spend(s, v); s.inv[k] = (s.inv[k] || 0) + v; s.cost[k] = (s.cost[k] || 0) + v; up(s, 'money', 2 * wear(s, 'inv')); return { ok: true, msg: J('买入 |Bought ', D.assets[k].n, ' ' + rm(v)) }; };
  O.sell = function (s, k) { var v = s.inv[k] || 0; if (v <= 0) return { ok: false, msg: '' }; var gain = v - (s.cost[k] || 0); s.cash += v; delete s.inv[k]; delete s.cost[k]; return { ok: true, msg: J('卖出得 |Sold for ', rm(v), gain >= 0 ? '，赚 ' + rm(gain) + '。|, a gain of ' + rm(gain) + '.' : '，亏 ' + rm(-gain) + '。|, a loss of ' + rm(-gain) + '.') }; };
  O.borrow = function (s, v) {
    if (E.age(s) < 21) return { ok: false, msg: '21岁以上才能贷款。|You must be 21 to borrow.' };
    var pay = E.monthlyPayment(v, .085, 60);
    if (pay > E.loanLimit(s)) return { ok: false, msg: '收入不足，银行不批。|Your income does not support this loan.' };
    s.debts.push({ type: 'personal', bal: v, rate: .085, pay: pay }); s.cash += v;
    return { ok: true, msg: J('贷款到账 |Loan paid out: ', rm(v), '，月供 ' + rm(pay) + '，5年。|; ' + rm(pay) + ' a month for 5 years.') };
  };
  O.repay = function (s, i) {
    var d = s.debts[i]; if (!d) return { ok: false, msg: '' };
    var v = Math.min(d.bal, E.funds(s)); if (v < 1) return { ok: false, msg: '钱不够。|Not enough money.' };
    E.spend(s, v); d.bal -= v; if (d.bal <= 1) s.debts.splice(i, 1);
    return { ok: true, msg: J('提前还款 |Paid off early: ', rm(v), '，省下利息。|; less interest to pay.') };
  };
  O.insure = function (s, k) { s.ins[k] = !s.ins[k]; return { ok: true, msg: J(D.insurance[k].n, s.ins[k] ? ' 已投保。| cover started.' : ' 已停保。| cover stopped.') }; };

  /* jobs */
  O.eligible = function (s, id) {
    var C = D.careers[id];
    if (s.edu.level < C.edu) return C.edu === 3 ? (C.field ? J('需要|Needs a degree in ', D.fields[C.field].n, '学位。|.') : '需要学位。|Needs a degree.') : C.edu === 2 ? '需要文凭或学位。|Needs a diploma or degree.' : '需要 SPM 合格。|Needs a school certificate.';
    if (C.field && s.edu.field !== C.field) return J('需要读过|You need to have studied ', D.fields[C.field].n, '。|.');
    return true;
  };
  O.questions = function (s, id) {
    var pool = D.interview.common.slice(), a = [];
    while (a.length < 2) a.push(pool.splice(Math.floor(E.rnd(s) * pool.length), 1)[0]);
    a.splice(1, 0, E.pick(s, D.interview[id]));
    return a;
  };
  O.interview = function (s, id, correct) {
    var C = D.careers[id];
    var score = correct * 24 + s.skills[C.key] * .35 + s.skills.comm * .2 + (s.edu.gpa ? (s.edu.gpa - 2.5) * 8 : 0) + (s.flags.intern ? 6 : 0) + (s.econ.phase === 'boom' ? 6 : s.econ.phase === 'recession' ? -10 : 0) + E.rnd(s) * 16;
    var need = 54 + (C.edu === 3 ? 4 : 0);
    if (correct < 2 || score < need) return { ok: false, pass: false, msg: correct < 2 ? '没录取：面试回答需要更扎实。|Not this time: your answers need work.' : J('没录取：|Not this time: build up your ', D.skills[C.key], ' 和沟通能力再来。| and communication, then try again.') };
    var lv = 0;
    if (s.lastCareer && s.lastCareer.c === id) lv = s.lastCareer.lv;
    else if (s.edu.level === 3 && (id === 'eng' || id === 'dev' || id === 'banker' || id === 'designer')) lv = 1;
    var sal = C.ladder[lv][1] * s.cpi * (1 + (correct === 3 ? .04 : 0));
    s.parttime = false; s.job = { career: id, level: lv, salary: sal, perf: 45 + correct * 4, years: 0, inLevel: 0 };
    s.happy = clamp(s.happy + 10, 0, 100);
    E.log(s, J('成为 |Started work as ', C.ladder[lv][0], '，月薪 ' + rm(sal) + '。|, ' + rm(sal) + ' a month.'));
    return { ok: true, pass: true, msg: J('录取了！职位：|You got it! ', C.ladder[lv][0], '，月薪 ' + rm(sal) + '。|, ' + rm(sal) + ' a month.') };
  };

  /* business */
  O.openBiz = function (s, type) {
    var T = D.biz[type], cap = cost(s, T.capital);
    if (s.biz.length >= 3) return { ok: false, msg: '最多同时经营三门生意。|Three businesses is the limit.' };
    if (s.biz.some(function (b) { return b.type === type; })) return { ok: false, msg: '已经有这门生意了，可以开分店。|You already run one. Open a branch instead.' };
    if (!E.spend(s, cap)) return { ok: false, msg: J('启动资金要 |You need ', rm(cap), '。银行可以贷款。| to start. The bank can lend.') };
    var b = { type: type, name: J(E.zh(s.name) + '的|' + E.en(s.name) + '\'s ', T.n), staff: [], price: 1, marketing: 0, rep: 35, months: 0, branches: 1, hist: [], last: null };
    s.biz.push(b); up(s, 'lead', 5); s.happy += 6;
    E.log(s, J('开了生意：|Opened a business: ', T.n, '。|.'));
    return { ok: true, msg: J('开张大吉！记得请员工、定价格。|Open for business! Hire staff and set your price.') };
  };
  O.candidates = function (s, b) {
    var out = [];
    for (var i = 0; i < 3; i++) { var g = E.rnd(s) < .5 ? 'm' : 'f', skill = 20 + Math.floor(E.rnd(s) * 70); out.push({ name: E.pick(s, D.people[g]), g: g, skill: skill, wage: Math.round(D.biz[b.type].wage * s.cpi * (.75 + skill / 100 * .6)) }); }
    return out;
  };
  O.hire = function (s, b, p) { if (b.staff.length >= D.biz[b.type].staffCap * b.branches) return { ok: false, msg: '人手已满。|Your team is full.' }; p.at = s.cpi; b.staff.push(p); return { ok: true, msg: J(p.name, ' 加入团队。| joins your team.') }; };
  O.fire = function (s, b, i) { var p = b.staff.splice(i, 1)[0]; if (!p) return { ok: false, msg: '' }; E.spend(s, Math.min(p.wage, E.funds(s))); return { ok: true, msg: J(p.name, ' 离职，付了一个月补偿。| leaves with a month\'s pay.') }; };
  O.branch = function (s, b) { var c = cost(s, D.biz[b.type].capital * .8); if (b.branches >= 4) return { ok: false, msg: '分店已到上限。|Branch limit reached.' }; if (b.rep < 55) return { ok: false, msg: '口碑到 55 再开分店比较稳。|Reach reputation 55 before expanding.' }; if (!E.spend(s, c)) return { ok: false, msg: J('开分店要 |A branch costs ', rm(c)) }; b.branches++; E.log(s, J(b.name, ' 开了新分店。| opened a new branch.')); return { ok: true, msg: '分店开张！|New branch open!' }; };
  O.sellBiz = function (s, b) { var v = Math.round(E.bizValue(s, b) * .9); s.cash += v; s.biz.splice(s.biz.indexOf(b), 1); E.log(s, J('卖掉了 |Sold ', b.name, '，得 ' + rm(v) + '。| for ' + rm(v) + '.')); return { ok: true, msg: J('生意卖了 |Business sold for ', rm(v)) }; };

  /* relationships */
  O.chat = function (s, f) { if (!A.use(s, 1)) return { ok: false, msg: '这段时间的精力用完了。|No time left this period.' }; var k = wear(s, 'chat' + f.id); f.bond = clamp(f.bond + (12 + s.skills.comm * .08) * k, 0, 100); up(s, 'comm', 1.5 * k); mood(s, 4 * k, -6 * k); return { ok: true, msg: J('和 |Good talk with ', f.name, ' 聊得很开心。|.'), hours: 2 }; };
  O.date = function (s, f) {
    if (E.age(s) < 18) return { ok: false, msg: '长大以后再说。|That\'s for when you are grown up.' };
    if (s.partner) return { ok: false, msg: '你已经有伴侣了。|You already have a partner.' };
    if (f.bond < 55) return { ok: false, msg: '先多相处，友情到 55 再表白。|Get closer first (bond 55).' };
    if (!A.use(s, 1)) return { ok: false, msg: '这段时间的精力用完了。|No time left this period.' };
    if (E.rnd(s) > f.bond / 120 + s.skills.comm / 250 + .2) { f.bond -= 8; mood(s, -8); return { ok: true, msg: J(f.name, ' 说想先做朋友。|would rather stay friends.') }; }
    s.partner = { name: f.name, g: f.g, bond: clamp(f.bond + 5, 0, 100), trait: f.trait, salary: 0, since: s.m };
    s.partner.salary = Math.round((2500 + E.rnd(s) * 4000) * s.cpi);
    s.friends.splice(s.friends.indexOf(f), 1); mood(s, 15);
    E.log(s, J('和 |Started dating ', f.name, ' 在一起了。|.'));
    return { ok: true, msg: J(f.name, ' 答应了！你们在一起了。| said yes! You are a couple.') };
  };
  O.quality = function (s) { if (!s.partner) return { ok: false, msg: '' }; if (!A.use(s, 1)) return { ok: false, msg: '这段时间的精力用完了。|No time left this period.' }; var k = wear(s, 'date'), c = Math.min(cost(s, 80), E.funds(s)); E.spend(s, c); s.partner.bond = clamp(s.partner.bond + 14 * k, 0, 100); mood(s, 7 * k, -8); return { ok: true, msg: J('和 |A lovely date with ', s.partner.name, ' 约会很甜蜜。|.'), hours: 3 }; };
  O.weddings = { small: { n: '注册+简单聚餐|Registry & small dinner', price: 5000, happy: 10 }, classic: { n: '传统婚宴|Traditional banquet', price: 30000, happy: 16 }, grand: { n: '豪华婚礼|Grand wedding', price: 100000, happy: 20 } };
  O.marry = function (s, kind) {
    var W = O.weddings[kind];
    if (!s.partner || s.married) return { ok: false, msg: '' };
    if (s.partner.bond < 65) return { ok: false, msg: '感情再深一点才求婚（亲密度 65）。|Grow closer first (bond 65).' };
    if (!E.spend(s, cost(s, W.price))) return { ok: false, msg: '钱不够办这场婚礼。|Not enough money for that wedding.' };
    s.married = true; mood(s, W.happy, 4); s.partner.bond = clamp(s.partner.bond + 10, 0, 100);
    E.log(s, J('与 |Married ', s.partner.name, ' 结婚（' + E.zh(W.n) + '）。| (' + E.en(W.n) + ').'));
    return { ok: true, msg: J('新婚快乐！和 |Just married! You and ', s.partner.name, ' 组成了家庭。| are a family now.') };
  };
  O.baby = function (s) {
    var a = E.age(s);
    if (!s.married) return { ok: false, msg: '结婚后再说。|Marry first.' };
    if (a > 45) return { ok: false, msg: '这个年纪不打算再生了。|You are past planning for a baby.' };
    if (s.kids.length >= 3) return { ok: false, msg: '三个孩子已经很热闹了。|Three is a full house.' };
    if (s.kids.some(function (k) { return k.age < 12; })) return { ok: false, msg: '先照顾好小宝宝。|Look after the baby first.' };
    if (!A.use(s, 1)) return { ok: false, msg: '这段时间的精力用完了。|No time left this period.' };
    var g = E.rnd(s) < .5 ? 'm' : 'f', used = s.kids.map(function (k) { return k.name; }), names = D.people[g].filter(function (n) { return used.indexOf(n) < 0; });
    var kid = { name: E.pick(s, names), g: g, age: 0, bond: 80, grades: 40 };
    E.spend(s, Math.min(cost(s, s.ins.medical ? 2000 : 6000), E.funds(s)));
    s.kids.push(kid); mood(s, 16, 12);
    E.log(s, J('宝宝出生了：|A baby arrived: ', kid.name, '！|!'));
    return { ok: true, msg: J('欢迎 |Welcome, ', kid.name, '！家里多了一位成员。|! Your family has grown.') };
  };
  O.allow = function (s, v) { s.parents.allow = v; if (v) s.parents.bond = clamp(s.parents.bond + 8, 0, 100); return { ok: true, msg: J('每月孝亲费设为 |Monthly parents allowance set to ', rm(v)) }; };
})(typeof window !== 'undefined' ? window : globalThis);
