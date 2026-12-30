/* Life Simulator 360 — game content. Every visible text is 'Chinese|English'. */
(function (G) {
  'use strict';
  var D = G.LSData = {};

  D.skills = { know: '学识|Knowledge', comm: '沟通|Communication', tech: '技术|Technical', creat: '创意|Creativity', fit: '体能|Fitness', cook: '厨艺|Cooking', lead: '领导力|Leadership', money: '理财|Money sense' };

  D.fields = {
    eng: { n: '工程|Engineering', fee: 3200, yrs: 4, skill: 'tech' },
    it: { n: '电脑科学|Computing', fee: 3200, yrs: 4, skill: 'tech' },
    med: { n: '医学|Medicine', fee: 7000, yrs: 5, skill: 'know' },
    biz: { n: '商业与会计|Business & accounting', fee: 2600, yrs: 4, skill: 'money' },
    edu: { n: '教育|Education', fee: 2000, yrs: 4, skill: 'comm' },
    art: { n: '设计与媒体|Design & media', fee: 3000, yrs: 3, skill: 'creat' },
    hosp: { n: '餐旅与厨艺|Hospitality & culinary', fee: 3000, yrs: 3, skill: 'cook' }
  };

  /* salary = RM per month, at year-0 prices. edu: 0 none, 1 SPM, 2 diploma, 3 degree */
  D.careers = {
    retail: { n: '零售员|Retail', e: '🛍️', place: 'mall', edu: 0, key: 'comm', ladder: [['销售助理|Sales assistant', 1900], ['资深店员|Senior assistant', 2400], ['组长|Team leader', 3000], ['店长|Store manager', 4500], ['区域经理|Area manager', 7500]] },
    driver: { n: '送货与司机|Delivery & driving', e: '🛵', place: 'mall', edu: 0, key: 'fit', ladder: [['送货员|Rider', 2200], ['资深骑手|Senior rider', 2600], ['车队主管|Fleet lead', 3400], ['物流主管|Logistics supervisor', 4600], ['物流经理|Logistics manager', 7000]] },
    chef: { n: '厨师|Chef', e: '👨‍🍳', place: 'restaurant', edu: 1, key: 'cook', ladder: [['帮厨|Kitchen helper', 1900], ['厨师|Cook', 2800], ['副主厨|Sous chef', 4500], ['主厨|Head chef', 7500], ['行政总厨|Executive chef', 12000]] },
    eng: { n: '工程师|Engineer', e: '⚙️', place: 'office', edu: 2, field: 'eng', key: 'tech', ladder: [['技术员|Technician', 2800], ['工程师|Engineer', 4500], ['高级工程师|Senior engineer', 7500], ['首席工程师|Principal engineer', 12500], ['工程总监|Engineering director', 22000]] },
    dev: { n: '软件开发|Software', e: '💻', place: 'office', edu: 2, field: 'it', key: 'tech', ladder: [['初级开发员|Junior developer', 3500], ['开发工程师|Developer', 5500], ['高级工程师|Senior developer', 9000], ['架构师|Architect', 15000], ['技术总监|CTO track', 26000]] },
    doctor: { n: '医生|Doctor', e: '🩺', place: 'hospital', edu: 3, field: 'med', key: 'know', ladder: [['实习医生|House officer', 4500], ['医官|Medical officer', 7000], ['专科培训|Registrar', 10000], ['专科医生|Specialist', 18000], ['顾问医生|Consultant', 30000]] },
    nurse: { n: '护士|Nurse', e: '💉', place: 'hospital', edu: 2, key: 'comm', ladder: [['见习护士|Trainee nurse', 2500], ['护士|Staff nurse', 3400], ['资深护士|Senior nurse', 4500], ['护士长|Ward sister', 6500], ['护理总监|Matron', 10000]] },
    teacher: { n: '教师|Teacher', e: '🍎', place: 'school', edu: 3, field: 'edu', key: 'comm', ladder: [['代课教师|Relief teacher', 2600], ['教师|Teacher', 3800], ['高级教师|Senior teacher', 5200], ['副校长|Vice principal', 7500], ['校长|Principal', 10500]] },
    banker: { n: '银行与会计|Banking & accounting', e: '🏦', place: 'bank', edu: 2, field: 'biz', key: 'money', ladder: [['柜员|Teller', 2600], ['执行员|Executive', 4000], ['高级执行员|Senior executive', 6500], ['经理|Manager', 11000], ['总经理|General manager', 22000]] },
    designer: { n: '设计师|Designer', e: '🎨', place: 'office', edu: 2, field: 'art', key: 'creat', ladder: [['初级设计|Junior designer', 2600], ['设计师|Designer', 4000], ['高级设计|Senior designer', 6200], ['艺术指导|Art director', 10000], ['创意总监|Creative director', 18000]] }
  };

  D.interview = {
    common: [
      ['面试官问："请介绍一下自己。"|The interviewer says: "Tell me about yourself."', ['从头讲你的童年故事|Start from your childhood', '两分钟讲经历、强项和为什么来应征|Two minutes: experience, strengths, why this job', '"都写在履历上了"|"It is all on my CV"'], 1],
      ['"你最大的弱点是什么？"|"What is your biggest weakness?"', ['"我没有弱点"|"I have none"', '说一个真实弱点和你怎么改进|A real one and how you work on it', '抱怨前公司|Complain about your old boss'], 1],
      ['"你期望多少薪水？"|"What salary do you expect?"', ['"随便"|"Anything"', '报市场价区间并说明理由|Give a market range with reasons', '要求别人的两倍|Ask for double'], 1],
      ['你迟到了5分钟。|You arrive 5 minutes late.', ['道歉、简短说明、开始面试|Apologise briefly and begin', '假装没事|Pretend nothing happened', '怪交通讲十分钟|Blame traffic for ten minutes'], 0]
    ],
    retail: [['顾客生气要退货，你先做什么？|An angry customer wants a refund. First?', ['先听清楚问题|Listen to the problem', '叫保安|Call security', '说不关你事|Say it is not your job'], 0]],
    driver: [['下大雨还有急单，你怎么做？|Heavy rain, urgent order. You?', ['加速冲|Speed up', '注意安全并通知顾客会慢|Ride safely and tell the customer', '把订单丢掉|Abandon it'], 1]],
    chef: [['生鸡肉切完后，砧板要？|After cutting raw chicken the board should be?', ['直接切水果|Used for fruit', '洗净消毒再用|Washed and sanitised', '用布擦一下|Wiped with a cloth'], 1]],
    eng: [['产品良率突然下降，第一步？|Yield suddenly drops. First step?', ['先看数据找什么时候开始变|Check the data for when it changed', '换掉所有机器|Replace all machines', '当作没看见|Ignore it'], 0]],
    dev: [['网站上线后出错，你？|The site breaks after release. You?', ['回滚到上一版再查原因|Roll back, then find the cause', '直接在服务器乱改|Edit live at random', '等用户习惯|Wait for users to adapt'], 0]],
    doctor: [['病人胸痛冒冷汗，你先？|Chest pain and cold sweat. First?', ['叫他下周再来|Ask them back next week', '马上做心电图并呼叫支援|ECG now and call for help', '先填保险表|Fill insurance forms'], 1]],
    nurse: [['给药前必须？|Before giving medicine you must?', ['核对病人、药名、剂量|Check patient, drug and dose', '凭记忆给|Go from memory', '让病人自己拿|Let them pick'], 0]],
    teacher: [['有学生一直跟不上，你？|A pupil keeps falling behind. You?', ['找出哪里卡住，换个方法教|Find where they are stuck, try another way', '当众批评|Scold in front of class', '不管|Leave it'], 0]],
    banker: [['客户想把全部积蓄买一只股票，你？|A client wants all savings in one stock. You?', ['说明风险，建议分散|Explain the risk, suggest spreading it', '赶快帮他下单|Rush the order', '保证一定赚|Promise profit'], 0]],
    designer: [['客户说"再高级一点"，你？|Client says "make it more premium". You?', ['问清楚目标和参考例子|Ask for goals and examples', '全部加金色|Paint it all gold', '不理他|Ignore them'], 0]]
  };

  D.homes = {
    parents: { n: '父母的家|Parents\' home', e: '🏠', kind: 'family', rent: 0, util: 0, comfort: 50, rooms: 3 },
    room: { n: '租房间|Rented room', e: '🚪', kind: 'rent', rent: 550, util: 80, comfort: 32, rooms: 1 },
    studio: { n: '租公寓|Rented apartment', e: '🏢', kind: 'rent', rent: 1300, util: 180, comfort: 52, rooms: 2 },
    condo_r: { n: '租高级公寓|Rented condo', e: '🏙️', kind: 'rent', rent: 2600, util: 280, comfort: 68, rooms: 3 },
    flat: { n: '自购公寓|Own apartment', e: '🏢', kind: 'own', price: 260000, util: 200, comfort: 58, rooms: 3 },
    terrace: { n: '排屋|Terrace house', e: '🏡', kind: 'own', price: 560000, util: 300, comfort: 72, rooms: 4 },
    semid: { n: '半独立式|Semi-detached', e: '🏘️', kind: 'own', price: 980000, util: 420, comfort: 84, rooms: 5 },
    bungalow: { n: '独立洋房|Bungalow', e: '🏰', kind: 'own', price: 2400000, util: 800, comfort: 96, rooms: 6 }
  };

  D.cars = {
    moto: { n: '摩托车|Motorcycle', e: '🛵', price: 7500, run: 120, style: 'moto', color: '#d8432f', joy: 3, speed: 13 },
    compact: { n: '小型车|City hatchback', e: '🚗', price: 42000, run: 420, style: 'hatch', color: '#2f7bd8', joy: 6, speed: 17 },
    sedan: { n: '轿车|Family sedan', e: '🚘', price: 95000, run: 650, style: 'sedan', color: '#e8e8ee', joy: 9, speed: 19 },
    suv: { n: '休旅车|SUV', e: '🚙', price: 165000, run: 900, style: 'suv', color: '#35604a', joy: 11, speed: 19 },
    ev: { n: '电动车|Electric car', e: '🔋', price: 150000, run: 420, style: 'sedan', color: '#46c2b4', joy: 12, speed: 21 },
    sport: { n: '跑车|Sports car', e: '🏎️', price: 480000, run: 2400, style: 'sport', color: '#e0a012', joy: 18, speed: 27 }
  };

  D.furniture = {
    sofa: { n: '沙发|Sofa', e: '🛋️', price: 1800, comfort: 6 },
    bed: { n: '好床垫|Good mattress', e: '🛏️', price: 2400, comfort: 8, health: 1 },
    tv: { n: '大电视|Big TV', e: '📺', price: 2500, comfort: 5 },
    plant: { n: '室内植物|House plants', e: '🪴', price: 250, comfort: 3 },
    desk: { n: '书桌|Study desk', e: '🖥️', price: 900, comfort: 2, study: 1 },
    shelf: { n: '书架|Bookshelf', e: '📚', price: 700, comfort: 3, study: 1 },
    fridge: { n: '双门冰箱|Large fridge', e: '🧊', price: 2200, comfort: 3, saveFood: .05 },
    aircon: { n: '冷气|Air-conditioner', e: '❄️', price: 1900, comfort: 6 },
    art: { n: '挂画|Wall art', e: '🖼️', price: 600, comfort: 3 },
    piano: { n: '钢琴|Piano', e: '🎹', price: 8800, comfort: 7 },
    treadmill: { n: '跑步机|Treadmill', e: '🏃', price: 3200, comfort: 2, health: 2 },
    aquarium: { n: '鱼缸|Aquarium', e: '🐠', price: 1100, comfort: 4 }
  };

  D.recipes = {
    eggrice: { n: '蛋炒饭|Egg fried rice', e: '🍳', need: 1, level: 0, health: 1, happy: 1 },
    soup: { n: '蔬菜鸡汤|Chicken veggie soup', e: '🍲', need: 1, level: 10, health: 4, happy: 1 },
    nasi: { n: '椰浆饭|Nasi lemak', e: '🍛', need: 2, level: 25, health: 2, happy: 4 },
    fish: { n: '清蒸鱼|Steamed fish', e: '🐟', need: 2, level: 40, health: 6, happy: 3 },
    feast: { n: '团圆大餐|Family feast', e: '🥘', need: 4, level: 60, health: 4, happy: 10, bond: 8 }
  };

  D.meals = {
    kopi: { n: '咖啡店简餐|Coffee-shop meal', e: '☕', price: 10, happy: 2, health: 0 },
    healthy: { n: '健康套餐|Healthy set', e: '🥗', price: 28, happy: 3, health: 3 },
    hotpot: { n: '火锅聚餐|Hotpot with friends', e: '🍲', price: 120, happy: 8, health: -1, bond: 6 },
    fine: { n: '高级晚餐|Fine dinner', e: '🍽️', price: 420, happy: 12, health: 0, bond: 10 }
  };

  D.trips = {
    local: { n: '国内海岛游|Island weekend', e: '🏝️', price: 900, happy: 10, health: 3 },
    hills: { n: '高原度假|Highland retreat', e: '⛰️', price: 1500, happy: 12, health: 5 },
    japan: { n: '日本赏樱|Japan in spring', e: '🌸', price: 7500, happy: 20, health: 2 },
    europe: { n: '欧洲之旅|Europe tour', e: '🗼', price: 16000, happy: 28, health: 1 },
    world: { n: '环游世界|Round the world', e: '🌍', price: 60000, happy: 45, health: 3 }
  };

  /* capital RM, fixed = monthly rent etc, ticket = sale per customer, cost = cost share, base = customers per month */
  D.biz = {
    stall: { n: '小食摊|Food stall', e: '🍢', capital: 8000, fixed: 900, ticket: 9, cost: .42, base: 760, key: 'cook', staffCap: 3, wage: 1700 },
    online: { n: '网店|Online shop', e: '📦', capital: 12000, fixed: 500, ticket: 55, cost: .58, base: 112, key: 'creat', staffCap: 4, wage: 2200 },
    tuition: { n: '补习中心|Tuition centre', e: '✏️', capital: 40000, fixed: 3800, ticket: 180, cost: .12, base: 70, key: 'comm', staffCap: 6, wage: 2600 },
    cafe: { n: '咖啡馆|Café', e: '☕', capital: 90000, fixed: 7500, ticket: 22, cost: .36, base: 1180, key: 'cook', staffCap: 8, wage: 2000 },
    wash: { n: '洗车中心|Car wash', e: '🧽', capital: 55000, fixed: 4200, ticket: 18, cost: .2, base: 760, key: 'lead', staffCap: 6, wage: 1800 },
    tech: { n: '科技创业|Tech start-up', e: '🚀', capital: 180000, fixed: 14000, ticket: 320, cost: .2, base: 96, key: 'tech', staffCap: 12, wage: 4800 }
  };

  /* yearly mean return and swing */
  D.assets = {
    fd: { n: '定期存款|Fixed deposit', e: '🔒', mean: .031, vol: 0, risk: '很低|Very low' },
    bond: { n: '债券基金|Bond fund', e: '📜', mean: .045, vol: .04, risk: '低|Low' },
    index: { n: '指数基金|Index fund', e: '📊', mean: .08, vol: .15, risk: '中|Medium' },
    gold: { n: '黄金|Gold', e: '🥇', mean: .05, vol: .14, risk: '中|Medium' },
    chip: { n: '科技股|Tech shares', e: '💾', mean: .12, vol: .34, risk: '高|High' },
    moon: { n: '热门币|Hype coin', e: '🎲', mean: .02, vol: .95, risk: '极高|Extreme' }
  };

  D.insurance = {
    medical: { n: '医药卡|Medical card', e: '🏥', monthly: 150, note: '大病手术大部分由保险付。|Pays most of big hospital bills.' },
    life: { n: '人寿保险|Life insurance', e: '🕊️', monthly: 110, note: '万一出事，家人有保障。|Protects your family if the worst happens.' },
    home: { n: '房屋保险|Home insurance', e: '🔥', monthly: 40, note: '水灾火灾理赔。|Covers flood and fire damage.' },
    car: { n: '汽车全险|Full car cover', e: '🛡️', monthly: 90, note: '撞车修理不用自己掏大钱。|Covers big repair bills.' }
  };

  D.lifestyles = {
    frugal: { n: '节俭|Frugal', food: 450, fun: 100, happy: -3, health: -1 },
    normal: { n: '平衡|Balanced', food: 800, fun: 300, happy: 1, health: 0 },
    comfy: { n: '享受|Comfortable', food: 1500, fun: 900, happy: 5, health: 0 }
  };

  D.goals = {
    home: { n: '拥有自己的家|Own a home', e: '🏡' },
    million: { n: '净资产一百万|Net worth RM1 million', e: '💰' },
    family: { n: '成家并养育孩子|Marry and raise children', e: '👨‍👩‍👧' },
    top: { n: '登上职业顶峰|Reach the top of a career', e: '🏆' },
    boss: { n: '经营赚钱的生意|Run a profitable business', e: '🏪' },
    world: { n: '看遍世界|See the world', e: '🌏' },
    retire: { n: '安心退休|Retire comfortably', e: '🌅' }
  };

  D.people = {
    m: ['伟杰|Wei Jie', '志明|Chee Ming', '阿米尔|Amir', '俊豪|Jun Hao', '拉维|Ravi', '家伟|Ka Wai', '法兹|Faiz', '子轩|Zi Xuan', '阿尔琼|Arjun', '立恒|Li Heng'],
    f: ['美玲|Mei Ling', '思琪|Si Qi', '阿依莎|Aisyah', '慧敏|Hui Min', '普莉亚|Priya', '欣怡|Xin Yi', '诺拉|Nora', '雅婷|Ya Ting', '卡维塔|Kavitha', '佩珊|Pei Shan']
  };
  D.traits = ['爱运动|sporty', '爱读书|bookish', '爱美食|foodie', '有主见|ambitious', '很幽默|funny', '很温柔|gentle', '爱旅行|loves travel', '很节俭|thrifty'];

  D.places = {
    home: { n: '我的家|My home', e: '🏠' },
    school: { n: '阳光小学·中学|Sunshine School', e: '🏫' },
    uni: { n: '湾区大学|Bay University', e: '🎓' },
    office: { n: '云峰办公大楼|Skyline Offices', e: '🏢' },
    hospital: { n: '和谐医院|Harmony Hospital', e: '🏥' },
    bank: { n: '信诚银行|Trustline Bank', e: '🏦' },
    mall: { n: '海湾购物中心|Bayside Mall', e: '🛒' },
    restaurant: { n: '好味餐馆|Good Taste Restaurant', e: '🍜' },
    park: { n: '中央公园|Central Park', e: '🌳' },
    hall: { n: '社区中心·图书馆|Community & Library', e: '📚' },
    biz: { n: '商业广场|Business Plaza', e: '💼' },
    cars: { n: '车行|Car Showroom', e: '🚗' },
    realty: { n: '房产中心|Property Centre', e: '🔑' },
    airport: { n: '旅游航站|Travel Terminal', e: '✈️' }
  };
})(typeof window !== 'undefined' ? window : globalThis);
