// 졸업 기준 계산: 전공필수와 전공선택을 얼마나 채웠고 무엇이 남았는지. 화면과 무관한 순수 함수만 둡니다.
{
  const key = (typeof module !== 'undefined' ? require('./transcript.js') : window.Transcript).key;
  // 성적표의 이수구분을 우선하고, 없으면 교과과정에서 찾음
  function kind(r, program) {
    const t = String(r.type || '').replace(/\s/g, '');
    if (/^(주?전필|(주?전공)?전공필수)/.test(t)) return 'req';
    if (/^(주?전선|(주?전공)?전공선택)/.test(t)) return 'elect';
    if (t) return null;
    const p = program.plan.find(p => key(p.name) === key(r.name));
    return p ? { 전공필수: 'req', 전공선택: 'elect' }[p.type] || null : null;
  }
  // program: { goal, plan, sure }. sure: 지금 교과과정만으로 이 학번의 전공필수 기준을 채울 수 있는지. done: 이수 과목(없으면 null)
  function status(program, done) {
    const { goal } = program, got = { req: 0, elect: 0 }, names = new Set((done || []).map(r => key(r.name)));
    for (const r of done || []) { const k = kind(r, program); if (k) got[k] += r.credit; }
    const left = { req: Math.max(0, goal.req - got.req), elect: Math.max(0, goal.elect - got.elect) };
    const rest = program.plan.filter(p => p.type === '전공필수' && !names.has(key(p.name)));
    const offered = program.plan.filter(p => p.type === '전공필수').reduce((a, p) => a + p.credit, 0);
    // filled: 기준을 이미 채움 / must: 이 과목 없이는 못 채움 / free: 다른 전공필수로도 채울 수 있음
    const stance = c => !left.req ? 'filled' : program.sure && rest.filter(p => key(p.name) !== key(c.name)).reduce((a, p) => a + p.credit, 0) < left.req ? 'must' : 'free';
    return { goal, got, left, offered, stance };
  }
  // 균필을 어느 영역에서 채웠는지. program.core: { year, need, home, areas, since }, 없으면 null
  // rows: 영역마다 { area, home, done: 인정되는 과목, skip: 들었지만 세지 않는 과목 }, other: 영역을 알 수 없는 균필, left: 더 들어야 할 영역 수
  function balance(program, done) {
    const core = program.core; if (!core) return null;
    const rows = Object.entries(core.areas).map(([area, list]) => ({ area, home: area === core.home, names: new Set(list.map(key)), done: [], skip: [] })), other = [];
    for (const r of done || []) {
      const t = String(r.type || '').replace(/\s/g, ''), row = rows.find(x => x.names.has(key(r.name)));
      if (!row) { if (/균필|균형/.test(t)) other.push(r.name); continue; }
      const early = row.area === core.since.area && core.year < 2026 && r.sem && r.sem < core.since.sem;
      const why = row.home ? 'home' : /선|자유/.test(t) ? 'free' : early ? 'early' : '';
      if (why) row.skip.push({ name: r.name, why }); else row.done.push(r.name);
    }
    const got = Math.min(core.need, rows.filter(r => r.done.length).length + other.length);
    return { need: core.need, got, left: core.need - got, rows, other };
  }
  const api = { kind, status, balance };
  if (typeof module !== 'undefined') module.exports = api; else window.Degree = api;
}
