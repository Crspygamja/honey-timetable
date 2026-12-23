// 못 잡은 과목 대신 들을 수 있는 분반과 과목을 찾고, 신청 순서를 정합니다. 화면과 무관한 순수 함수만 둡니다.
{
  const cost = c => c.free ? 0 : c.credit;
  const days = list => new Set(list.flatMap(x => x.times.map(t => t.day)));
  const start = x => x.times.length ? Math.min(...x.times.map(t => t.from)) : null;
  const liberal = c => /^교양/.test(c.type), major = c => /^전공/.test(c.type);

  // lost: 못 잡은 분반(course 포함), rest: 그대로 두는 분반들, gone: 이미 마감된 분반 id
  // → same: 같은 과목의 다른 분반, other: 대신 들을 다른 과목. 모두 rest와 시간이 겹치지 않음
  function find({ lost, rest, gone = [], courses, tip, cond, limit, meet, blocked, max = 5 }) {
    const c = lost.course, out = new Set([...gone, lost.id]), base = days(rest), room = limit - rest.reduce((a, x) => a + cost(x.course), 0), at = start(lost);
    const free = x => !out.has(x.id) && !rest.some(r => meet(r, x));
    // 새로 학교에 가야 하는 날이 적고, 원래 시간과 가깝고, 말해 둔 조건을 지키는 분반이 먼저
    const rate = (x, course) => {
      const more = [...days([x])].filter(d => !base.has(d)).length, s = start(x), rule = blocked(x, course, cond, false);
      return { rule, more, score: (rule ? 60 : 0) + more * 12 + (x.host ? 40 : 0) + (s === null || at === null ? 4 : Math.abs(s - at) / 30) + (x.loose ? 20 : 0) };
    };
    const pack = (x, course) => ({ ...x, course, ...rate(x, course) }), by = (a, b) => a.score - b.score;
    const same = [...c.sections, ...(c.alts || [])].filter(free).map(x => pack(x, c)).sort(by).slice(0, max);

    const codes = new Set(rest.map(x => x.course.code)), names = new Set(rest.map(x => x.course.name)), areas = new Set(rest.filter(x => x.course.balance).map(x => x.course.area)), owe = tip.balance - areas.size;
    const list = [];
    if (!c.free) for (const o of tip.open) { // 신청학점에 안 들어가는 과목은 다른 과목으로 채울 필요가 없음
      if (o.id === c.id || o.solo || !o.credit || codes.has(o.code) || names.has(o.name) || cond.ban.includes(o.id) || cost(o) > room) continue;
      if (!liberal(o) && !major(o)) continue;
      if (liberal(c) && !liberal(o)) continue; // 교양을 못 잡으면 교양으로
      if (o.balance && (areas.has(o.area) || tip.room[o.area] === 0)) continue; // 이미 듣는 영역의 균필은 한 번이면 충분함
      const best = o.sections.filter(x => free(x) && (!/재수강/.test(x.note) || cond.again?.includes(o.id))).map(x => pack(x, o)).sort(by)[0]; if (!best) continue;
      const must = tip.needed.some(n => n.id === o.id), core = !!o.balance && owe > 0;
      let kind = 0; // 작을수록 먼저
      if (major(c)) kind = must && major(o) ? 0 : major(o) ? 1 : 3;
      else if (c.balance) kind = o.balance && o.area === c.area ? 0 : core ? 1 : 2;
      else kind = must ? 0 : core ? 1 : 2;
      list.push({ ...best, must, core, near: !!c.balance && o.area === c.area, score: best.score + kind * 25 + Math.abs(o.credit - c.credit) * 15 });
    }
    return { same, other: list.sort(by).slice(0, max) };
  }

  // 대신할 분반이 적고 꼭 필요한 과목부터 신청하도록 순서를 정함. spare: 겹치지 않는 다른 분반 수
  function order({ picks, tip, meet, gone = [] }) {
    return picks.map(x => {
      const c = x.course, rest = picks.filter(p => p !== x), spare = [...c.sections, ...(c.alts || [])].filter(y => y.id !== x.id && !gone.includes(y.id) && !rest.some(r => meet(r, y))).length;
      const need = tip.needed.some(n => n.id === c.id) || c.type === '교양필수' || c.type === '전공필수';
      return { x, spare, need, rank: (need ? 0 : major(c) ? 10 : 20) + Math.min(spare, 9) };
    }).sort((a, b) => a.rank - b.rank);
  }

  const api = { find, order };
  if (typeof module !== 'undefined') module.exports = api; else window.Backup = api;
}
