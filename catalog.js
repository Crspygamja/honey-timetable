// 학번과 학과에 맞는 졸업 기준, 교과과정, 신청할 수 있는 과목을 찾아줌. 화면과 무관한 순수 함수만 둡니다.
{
  const key = (typeof module !== 'undefined' ? require('./transcript.js') : window.Transcript).key, D = typeof module !== 'undefined' ? require('./degree.js') : window.Degree;
  const TYPE = { 전필: '전공필수', 전선: '전공선택', 전기: '전공기초', 공필: '교양필수', 기필: '교양필수', 균필: '교양', 교선: '교양', 교직: '교직', ROTC: 'ROTC' };
  const PLAN = { q: '전공필수', e: '전공선택', b: '전공기초' };
  const LIBERAL = '대양휴머니티칼리지', GLOBAL = '대양글로벌칼리지';
  // 신청학점 제한에서 빠지는 과목 (학사내규 제7조 제2항의5)
  const FREE = /^(졸업연구및진로|세종인을위한(전공탐색|진로설계)|신입생세미나|채플|창업과기업가정신|무관후보생교육|세종사회봉사|SHP고전강좌)/;
  // 담당 교수나 승인이 먼저 정해지는 과목. 자동으로 고르지 않고 직접 담게 함
  const SOLO = /^(졸업연구및진로|전공실기\d|자기주도창의전공|현장실습|졸업작품|졸업시험|병영체험|호텔외식조리경영실무|세종사회봉사)/;
  // 지도교수나 소속 학과가 정해져 있어 다른 학과 분반을 권하지 않는 과목
  const TIED = /인턴|캡스톤|capstone|졸업|산학|현장|콜로키움|세미나|실기|창의전공/i;
  // 1학기나 2학기 중 아무 때나 듣는 과목 (2026학번 이수 시기 '1-1·2'). 이번에 꼭 권하지 않음
  const EITHER = /^(사회과학수학|경영학원론|경제학원론|Hospitality경영원론)$/;
  // 자연생명계열이 7과목 중 2과목을 골라 듣는 전공기초
  const PICK2 = /^(기초통계학|기초천문학|기초생물통계학|미적분학2|일반물리학2|일반화학2|일반생물학2)$/;
  // 이름만 바뀐 교양필수 (수강편람 '교양필수 과목 이수' 대체·동일과목)
  const SAME = { 문제해결을위한글쓰기와발표: '비판적사고와창의적글쓰기', 쓰기와말하기: '비판적사고와창의적글쓰기', 창업과기업가정신1: '창업과기업가정신', 취창업과진로설계: '취창업과진로역량개발', 취업역량개발론: '취창업과진로역량개발', 신입생세미나B: '세종인을위한전공탐색', 대학생활과진로탐색: '세종인을위한전공탐색', 사회와가치: '서양철학:쟁점과토론', 컴퓨팅사고기반기초코딩: '컴퓨터사고기반기초코딩', 소프트웨어기초코딩: 'SW기초코딩', '고급프로그래밍입문-C': '프로그래밍활용-C', '고급프로그래밍입문-P': '고급프로그래밍활용' };
  const same = new Map(Object.entries(SAME).map(([a, b]) => [key(a), key(b)]));
  const canon = name => same.get(key(name)) || key(name);

  /* ── 수강 대상 읽기 ── */
  // '컴퓨터공학과', '컴퓨터공학대상', '컴퓨터공학1'을 같은 학과로 봄
  const stem = s => { let t = String(s).replace(/\s/g, ''), old; do { old = t; t = t.replace(/(전공|학과|학부|대학|학|과)$/, ''); } while (t !== old && t.length > 1); return t; };
  const ALIAS = { 환경융합학과: '환경융합공학과', 국방AI로봇융합학과: '국방AI로봇융합공학과', 만화애니메이션전공: '만화애니메이션텍전공', 국방시스템공학: '국방AI융합시스템공학과', 양자원자력공학: '양자원자력공학과' };
  const memo = new Map();
  function readNote(note) {
    if (memo.has(note)) return memo.get(note);
    const n = note.replace(/["']/g, ''), out = { foreign: /외국인|한국어트랙|영어트랙/.test(n), closed: /군 복무|세종사이버|SHP|Honors|창의학기제|미통과자|TOEIC/.test(n), retake: /재수강/.test(n), years: null, grades: null, not: null, who: [] };
    const y = v => 2000 + (+v % 100); let m;
    if ((m = n.match(/(\d{2,4})\s*[~-]\s*(\d{2,4})학번/))) out.years = [y(m[1]), y(m[2])];
    else if ((m = n.match(/(\d{2,4})학번\s*(까지|이전)/)) || (m = n.match(/(\d{4})학년도 및 그 이전/))) out.years = [0, y(m[1])];
    else if ((m = n.match(/(\d{2})학번 외/))) out.years = [0, y(m[1]) - 1];
    if ((m = n.match(/(\d)\s*[~-]\s*(\d)학년/))) out.grades = [+m[1], +m[2]];
    else if ((m = n.match(/^(\d)학년\s*대상/))) out.grades = [+m[1], +m[1]];
    if (/제외/.test(n)) out.not = n.replace(/제외.*/, '').split(',').map(stem);
    else if (!out.foreign && !out.closed) for (let t of n.replace(/\(.*?\)/g, '').split(/,| 및 /)) {
      t = t.replace(/(과목)?대상|대상|수강\s*가능/g, '').trim(); m = t.match(/^(.*?[가-힣])\s*(\d)?(?:~(\d))?$/); if (!m || /학년|학번|재수강|전체|강의|시험|파트|입학/.test(t)) continue;
      const name = m[1].trim().split(' ').at(-1); // '창의소프트학부 디자인이노베이션전공' → 뒤쪽
      out.who.push([stem(ALIAS[name] || name), m[2] ? [+m[2], +(m[3] || m[2])] : null]);
    }
    memo.set(note, out); return out;
  }
  // me: { names: Set(어간), college, grade, year, foreign } → 'mine'(내 학과를 콕 집음) | 'open' | null(신청 대상이 아님)
  function fits(note, me) {
    if (!note) return 'open';
    const n = readNote(note), inside = (v, r) => !r || (v >= r[0] && v <= r[1]);
    if (n.closed || (n.foreign && !me.foreign) || !inside(me.year, n.years) || !inside(me.grade, n.grades)) return null;
    if (n.retake && me.grade === 1 && !n.who.length) return null;
    if (n.not) return n.not.includes(stem(me.college)) ? null : 'open';
    if (n.who.length) return n.who.some(([name, g]) => (me.names.has(name) || name === stem(me.college)) && inside(me.grade, g)) ? 'mine' : null;
    return 'open';
  }

  function make({ courses: FILES, requirements: REQ, curriculum: CUR, lineage, tracks, balance: BAL, year: THIS }) {
    const names = Object.keys(FILES), min = s => { const [h, m] = s.split(':'); return +h * 60 + +m; };
    const now = name => lineage[name] ? name : tracks.includes(name) && name !== '자유전공학부' ? name : Object.keys(lineage).find(n => lineage[n].old.includes(name)) || name;
    const row = (year, name) => (REQ[year] || []).find(r => r[1] === name);
    // 이 학번이 고를 수 있는 학과. 이름은 입학했을 때의 공식 이름
    function depts(year) {
      const out = new Map(); let last = '';
      for (const [college, name] of REQ[year] || []) { const c = college || '법학부'; if (!out.has(c)) out.set(c, []); out.get(c).push({ name, now: now(name) }); last = c; }
      const list = [...out].map(([college, list]) => ({ college, list }));
      return year === THIS ? [...list, { college: '계열·자유전공 (1학년)', list: tracks.map(name => ({ name, now: name })) }] : list;
    }
    const isTrack = (year, name) => year === THIS && tracks.includes(name);
    const planOf = name => { const n = now(name), k = Object.keys(CUR).find(k => k.split('/').some(x => x === n || x === n.replace(/전공$/, ''))); return k ? Object.entries(CUR[k]).flatMap(([at, list]) => list.map(([t, name, credit]) => ({ name, credit, type: PLAN[t], grade: +at[0], term: +at[2] }))) : []; };
    function program(year, name) {
      const plan = isTrack(year, name) ? [] : planOf(name), r = row(year, name);
      if (isTrack(year, name) || !r) return { goal: { balance: 0, base: 0, req: 0, elect: 0, all: 130 }, plan, track: true, sure: false, core: null };
      const [, , balance, base, req, elect, all] = r;
      const cur = now(name), home = (lineage[cur]?.files || []).includes('창의소프트학부') ? '문화와예술' : BAL.home[row(THIS, cur)?.[0] || r[0]] || '';
      return { core: balance ? { year, need: Math.ceil(balance / 3), home, areas: BAL.areas, since: BAL.since } : null, goal: { balance, base, req, elect, all }, plan, track: false, sure: year >= 2024 && plan.filter(p => p.type === '전공필수').reduce((a, p) => a + p.credit, 0) >= req };
    }
    const times = t => [...t.matchAll(/([월화수목금토일]+)\s*(\d{1,2}:\d\d)\s*[-~]\s*(\d{1,2}:\d\d)/g)].flatMap(m => [...m[1]].map(d => ({ day: '월화수목금토일'.indexOf(d), from: min(m[2]), to: min(m[3]) })));
    const section = (f, code, [no, prof, room, time, mode, note], type) => {
      // 온라인 균형교양에 적힌 저녁 시간은 수업이 아니라 중간·기말시험 시간 (수강편람 '본교 e-러닝 강의')
      const all = times(time), test = /러닝/.test(mode) && (type === '균필' || /대면 시험/.test(note)) ? all : [], at = test.length ? [] : all, online = !at.length && /러닝|MOOC/.test(mode), odd = at.some(t => t.day > 4); // 토·일로 적힌 개인 실기는 실제 시간을 교수와 정함
      return { id: `${code}-${f}-${no}`, no, prof, room, times: odd ? [] : at, ...(online && { online }), ...(test.length && { test }), mode: odd ? '시간 협의' : online ? (code[0] === '5' ? '세종사이버대' : /MOOC/.test(mode) ? 'K-MOOC' : '온라인') : mode || (at.length ? '' : '시간 미정'), note, team: /PBL/.test(mode) ? true : null, work: null, mid: null, final: null, ...((odd || (!at.length && !online)) && { loose: true }) };
    };
    const files = names.map(name => FILES[name].map(([code, title, type, area, credit, grade, list]) => ({ code, name: title, raw: type, type: TYPE[type], area, credit, grade, free: FREE.test(title), solo: SOLO.test(title) || !credit, list })));

    // 한 학생에게 보이는 과목. own: 우리 학과와 교양에서 신청할 수 있는 과목, other: 나머지(검색해서 직접 담을 수 있음)
    function view({ year, dept, grade }) {
      const track = isTrack(year, dept), cur = now(dept), mine = track ? [dept] : lineage[cur]?.files || [];
      const college = (track ? '' : row(THIS, cur)?.[0]) || '', art = mine.includes('창의소프트학부');
      const me = { year, grade, college: art ? '예체능대학' : college, foreign: mine.includes('글로벌인재학부'), names: new Set([dept, cur, ...(track ? [] : lineage[cur].old), ...(mine[0] || '').replace(/\(.*\)/, '').split(' ')].map(stem)) };
      if (art) me.names.add(stem('창의소프트학부'));
      // 내 학년 전공이 있는 파일을 먼저 봄 (같은 과목의 이수구분이 새 이름과 옛 이름에서 다를 때)
      const order = mine.filter(f => FILES[f]).sort((a, b) => has(b) - has(a)); function has(f) { return FILES[f].some(c => c[5] === grade && /^전/.test(c[2])); }
      const plan = planOf(dept), inPlan = new Map(plan.map(p => [key(p.name), p.type]));
      // 이름이 같은 파일이 우리 학과의 이수구분. 합쳐진 다른 학과의 전공필수는 우리에게는 전공선택
      const base = dept.replace(/(전공|학과)$/, ''), main = order.filter(f => f.includes(base)), home = main.length ? main : order;
      const own = new Map(), taken = new Set();
      const add = (f, c, list, extra) => {
        const old = own.get(c.code), got = list.map(x => { const s = section(f, c.code, x, c.raw); taken.add(s.id); return s; }); if (!got.length) return;
        if (old) { old.sections.push(...got.filter(g => !old.sections.some(o => o.id === g.id))); old.due ||= extra.due; return; }
        own.set(c.code, { id: c.code, code: c.code, name: c.name, type: c.type, credit: c.credit, grade: c.grade, dept: null, ...(c.free && { free: true }), ...(c.solo && { solo: true }), ...(c.raw === '공필' && { common: true }), ...extra, sections: got });
      };
      for (const f of order) {
        const shared = /학부$/.test(f) && order.length > 1 && !/^(경영학부)$/.test(f), i = names.indexOf(f);
        for (const c of files[i]) {
          // 학부 공통 파일에는 다른 전공의 과목도 섞여 있음
          if (shared && /^전공(필수|선택)$/.test(c.type) && !inPlan.has(key(c.name))) continue;
          const pick = PICK2.test(c.name) && /자연과학|생명과학/.test(college), lent = c.type === '전공필수' && !home.includes(f) && inPlan.get(key(c.name)) !== '전공필수';
          add(i, lent ? { ...c, type: '전공선택' } : c, c.list.filter(x => fits(x[5], me)), { dept, due: c.grade === grade && !c.solo && (c.type === '교양필수' || (c.type === '전공기초' && !pick && !EITHER.test(c.name))), ...(pick && { groups: ['전공기초'] }) });
        }
      }
      names.forEach((f, i) => { // 다른 학과가 우리 학과 몫으로 연 전공기초
        if (mine.includes(f) || f === LIBERAL || f === GLOBAL) return;
        for (const c of files[i]) if (c.type === '전공기초') { const pick = PICK2.test(c.name) && (/자연과학|생명과학/.test(college) || dept === '자연생명계열'); add(i, c, c.list.filter(x => fits(x[5], me) === 'mine'), { dept, due: grade === 1 && dept !== '자유전공학부' && !pick && !EITHER.test(c.name), ...(pick && { groups: ['전공기초'] }) }); }
      });
      for (const f of [LIBERAL, ...(me.foreign ? [GLOBAL] : [])]) for (const c of files[names.indexOf(f)]) {
        if (/^(교직|ROTC|전공선택)$/.test(c.type) || (c.raw === '균필' && grade < c.grade)) continue; // 균형교양은 2학년부터
        const list = c.list.filter(x => fits(x[5], me)), aimed = list.filter(x => fits(x[5], me) === 'mine');
        add(names.indexOf(f), c, aimed.length ? aimed : list, { dept: null, due: c.type === '교양필수' && (grade === 1 ? aimed.length > 0 && !EITHER.test(c.name) && (dept !== '자유전공학부' || c.raw === '공필') : c.raw === '공필' && c.grade === grade && !me.foreign && row(year, dept)?.[7] > 0), maybe: aimed.length > 0 && EITHER.test(c.name), late: c.raw === '공필' && c.grade > 1 && c.grade < grade && !me.foreign && row(year, dept)?.[7] > 0, ...(c.raw === '균필' && { balance: true, groups: ['균형교양', c.area] }), ...(c.code[0] === '5' && { groups: ['세종사이버대'] }), area: c.area });
      }
      const other = files.flatMap((list, i) => list.map(c => ({ id: `${c.code}@${i}${c.grade}`, code: c.code, name: c.name, type: '다른 학과', kind: c.type, credit: c.credit, grade: c.grade, dept: names[i], host: names[i], other: true, ...(c.free && { free: true }), ...(c.solo && { solo: true }), sections: c.list.map(x => section(i, c.code, x, c.raw)).filter(x => !taken.has(x.id)) }))).filter(c => c.sections.length);
      // 학수번호가 같은 다른 학과 분반도 같은 과목으로 인정됨 (수강편람 '같은 명칭의 과목은 개설학과가 다른 경우라도 인정'). 우리 학과 분반이 먼저이고, 안 풀릴 때만 권함
      for (const c of own.values()) if (/^전공/.test(c.type) && !c.solo && !TIED.test(c.name)) {
        const mine = new Set(c.sections.map(x => JSON.stringify([x.prof, x.times])));
        const alts = other.filter(o => o.code === c.code && o.credit === c.credit).flatMap(o => o.sections.filter(x => !x.loose && fits(x.note, me) && !mine.has(JSON.stringify([x.prof, x.times]))).map(x => ({ ...x, host: o.dept.replace(/\(.*\)/, '').split(' ').at(-1) })));
        if (alts.length) c.alts = alts;
      }
      return { own: [...own.values()], other };
    }
    // 이번 학기에 권하는 과목과 균형교양·전공기초를 몇 과목 더 들어야 하는지. done: 이수 과목(없으면 null)
    function advise({ own, program, grade, done, again = [] }) { // again: 재수강하기로 한 과목
      const keys = new Set((done || []).map(r => canon(r.name))), degree = D.status(program, done), open = own.filter(c => !keys.has(canon(c.name)) || again.includes(c.id));
      const needed = open.filter(c => !c.solo && !again.includes(c.id) && (c.due || (done && c.late) || (c.type === '전공필수' && degree.left.req > 0 && (c.grade === grade || (done && c.grade < grade)))));
      const core = D.balance(program, done), balance = core?.left || 0;
      const room = { 균형교양: balance, 전공기초: Math.max(0, 2 - (done || []).filter(r => PICK2.test(r.name)).length) };
      core?.rows.forEach(r => { if (r.home || r.done.length) room[r.area] = 0; }); // 한 영역은 한 과목이면 충분함
      return { degree, open, needed, core, balance, room };
    }
    // 전공과 교양을 섞어 한 학기를 짬. solve: Planner.solve, extra: 다른 학과에서 직접 고른 과목
    function auto({ solve, tip, cond, grade, done, need = [], extra = [], target, limit, keep }) {
      const { open, needed, balance, degree } = tip, wanted = new Set([...cond.must, ...cond.lock]), room = { ...tip.room };
      const online = cond.online || 0, more = Math.max(cond.lib ?? 0, online);
      if (more > balance) for (const c of open) (c.groups || []).forEach(g => { if (c.balance && (g === '균형교양' || tip.room[g] !== 0)) room[g] = more; });
      const pool = [...open.filter(c => wanted.has(c.id) || needed.includes(c) || (!c.solo && ((/^전공(선택|기초)$/.test(c.type) && (c.grade === grade || (cond.elect && c.type === '전공선택') || (done && c.type === '전공선택' && c.grade < grade))) || (c.maybe && grade === 1) || (c.type === '교양' && ((online && c.sections.some(x => x.online)) || (cond.lib === null ? c.balance && balance : cond.lib > 0)))))), ...extra];
      const lib = Math.max(online, cond.lib ?? Math.min(2, balance)), core = needed.filter(c => !c.free).reduce((a, c) => a + c.credit, 0);
      const run = x => solve({ courses: pool, need, want: needed.map(c => c.id).filter(id => !need.includes(id)), cap: degree.left.req, grade, cond, target, limit, keep, room, ...x });
      const mixed = run({ lib, elect: Math.max(0, target - lib * 3 - core) }); if (mixed.plans[0].credits >= target - 1 && !cond.elect) return mixed;
      const full = run({ lib: Math.max(online, cond.lib ?? Math.min(3, balance)) }); return full.plans[0].credits > mixed.plans[0].credits || cond.elect ? full : mixed;
    }
    // 지금 시간표에 그대로 더할 온라인 교양 n과목. 아직 안 채운 균형교양 영역, 3학점, 본교 강의 순으로 고름
    function online({ tip, picks, cond, n, meet }) {
      const out = [], spots = () => [...picks, ...out].map(x => x.course), list = tip.open.filter(c => c.type === '교양' && !cond.ban.includes(c.id));
      const worth = c => (c.balance && tip.room.균형교양 > 0 && tip.room[c.area] !== 0 ? 50 : c.balance ? -20 : 0) + c.credit * 5 - (/^5/.test(c.code) ? 8 : 0) - (/MOOC/.test(c.name) ? 6 : 0);
      for (const c of list.sort((a, b) => worth(b) - worth(a))) {
        if (out.length >= n) break;
        if (spots().some(o => o.code === c.code || (c.balance && o.area === c.area && o.balance) || (/^5/.test(c.code) && /^5/.test(o.code)))) continue;
        const x = c.sections.find(x => x.online && !cond.full.includes(x.id) && ![...picks, ...out].some(p => meet(p, x))); if (x) out.push({ ...x, course: c });
      }
      return out;
    }
    // 지금 시간표는 그대로 두고 빈 학점을 교양으로 채움. 학점을 먼저 맞추고, 안 채운 균형교양 영역과 이미 학교에 가는 요일을 고름
    function fill({ tip, picks, cond, gap, n = Infinity, core = false, avoid = [], ok = () => true, meet, blocked, lean = () => 0 }) {
      const days = list => new Set(list.flatMap(x => x.times.map(t => t.day))), clean = { ...cond, lib: null }, start = days(picks), had = picks.map(x => x.course);
      const wall = c => c.balance ? `균형 ${c.area}` : c.code[0] === '5' ? '사이버' : c.code, used = new Set(had.map(wall)), codes = new Set(had.map(c => c.code)), owe = Math.max(0, tip.balance - had.filter(c => c.balance && !cond.again?.includes(c.id)).length); if (core) n = Math.min(n, owe); // core: 아직 필요한 균필만
      const list = tip.open.filter(c => c.type === '교양' && (!core || c.balance) && !c.free && c.credit && c.credit <= gap && !codes.has(c.code) && !used.has(wall(c)) && !cond.ban.includes(c.id) && !(c.balance && tip.room[c.area] === 0)).sort((a, b) => b.credit - a.credit || !!b.balance - !!a.balance);
      let beam = [{ out: [], sum: 0, score: 0, owe }];
      for (const c of list) {
        const next = [], spots = c.sections.filter(x => !x.loose && ok(x) && !blocked(x, c, clean, false) && !picks.some(p => meet(p, x)));
        for (const s of beam) if (s.out.length < n && s.sum + c.credit <= gap && !s.out.some(o => wall(o.course) === wall(c))) for (const x of spots) {
          if (s.out.some(o => meet(o, x))) continue;
          const all = days([...picks, ...s.out, x]), was = days([...picks, ...s.out]); if (cond.days && all.size > Math.max(cond.days, start.size)) continue;
          next.push({ out: [...s.out, { ...x, course: c }], sum: s.sum + c.credit, owe: s.owe - !!c.balance, score: s.score + c.credit * 20 - 12 + (c.balance ? (s.owe > 0 ? 15 : -15) : 0) - (all.size - was.size) * 10 - (/^K-MOOC/.test(c.name) || c.code[0] === '5' ? 5 : 0) - (avoid.some(h => meet(h, x)) ? 25 : 0) + lean(x, cond) * 30 - x.no * .01 });
        }
        if (next.length) beam = beam.concat(next).sort((a, b) => b.score - a.score).slice(0, 80);
      }
      return beam[0].out;
    }
    // 지금 시간표에 전공선택을 n과목(또는 credits학점) 더함. 이번 학년 과목을 먼저, shy(점선으로 잡아둔 과목)와 안 겹치는 분반을 먼저 고름
    function major({ solve, meet, tip, picks, cond, grade, n, limit, shy = [], ok = () => true }) {
      const have = picks.filter(x => x.course.type === '전공선택').length, all = tip.open.filter(c => c.type === '전공선택' && !c.solo && !c.taken && !cond.ban.includes(c.id)).map(c => ({ ...c, sections: c.sections.filter(ok) })).filter(c => c.sections.length);
      const run = pool => solve({ courses: pool, fixed: picks, cond: { ...cond, must: [], lock: [], elect: n === Infinity ? null : have + n }, target: limit, limit, grade }).plans[0].picks.slice(picks.length);
      const calm = run(all.map(c => ({ ...c, sections: c.sections.filter(x => !shy.some(h => meet(h, x))) })).filter(c => c.sections.length)); if (calm.length >= n) return calm;
      const wide = run(all); return wide.length > calm.length ? wide : calm;
    }
    return { online, fill, major, depts, program, view, now, isTrack, advise, auto };
  }
  const api = { make, fits, readNote, stem, canon };
  if (typeof module !== 'undefined') module.exports = api; else window.Catalog = api;
}
