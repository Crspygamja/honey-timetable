{
  const { term, year: THIS, half, rule, demo: LIBERAL } = window.HONEY, C = window.Catalog, K = C.make(window.HONEY), { parse, summarize, key, low } = window.Transcript, D = window.Degree, M = window.Motion, P = window.Planner;
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const DAYS = ['월', '화', '수', '목', '금'], OPEN = 540, DAY = 9;
  let HOURS = DAY, SPAN = HOURS * 60; // 09:00부터 18:00까지. 저녁 수업을 담으면 그만큼 늘어남
  const TINT = ['#8fbfff', '#ff9f8c', '#93dca4', '#c6aeff', '#ffb0d2', '#7fd9d6', '#d3e57c', '#ffb97a'];
  const STORE = 'honey-time-maker';
  // cond: 말한 조건, swap: 윤곽에서 직접 고른 분반, built: 자동으로 짠 적이 있는지, log: 대화
  const fresh = () => ({ grade: 0, year: 0, dept: '', result: null, file: '', limit: rule.base, picks: [], cond: P.blank(), swap: {}, built: false, log: [], tipped: false, asked: false, batch: { ids: {}, off: false }, saved: [] }); // asked: 재수강을 물어봤는지
  let s = fresh(), filter = '전체', tab = 'talk', turn = 0;
  let trial = null; // 추천 시간표를 보는 중이면 { i, base: 원래 시간표 }

  // 지금 학번·학과·학년에서 보이는 과목. 프로필이 바뀌면 load()로 다시 찾음
  let courses = [], others = [], sections = new Map(), program = null, tip = null;
  const mapOf = list => new Map(list.flatMap(c => [...(c.alts || []), ...c.sections].map(x => [x.id, { ...x, course: c }])));
  function load() {
    const ready = s.grade && s.dept, v = ready ? K.view(s) : { own: [], other: [] };
    courses = v.own; others = v.other; sections = mapOf([...others, ...courses]);
    for (const c of courses) { const at = s.batch.ids[c.id], x = at && c.sections.find(y => y.id === at); if (x) Object.assign(c, { batch: true, all: c.sections, sections: [x], alts: null }); } program = ready ? K.program(s.year, s.dept) : null; tip = null;
  }
  // 성적까지 반영한 졸업 현황과 이번 학기에 권하는 과목
  const advice = (again = s.cond.again) => { const done = s.result?.done || null, mark = (again || []).join(); if (tip?.done !== done || tip.mark !== mark) tip = { ...K.advise({ own: courses, program, grade: s.grade, done, again: again || [] }), done, mark }; return tip; };
  // 이미 들은 과목 중 이번 학기에 열리는 것. id → { ok: 재수강할 수 있는지, sure: 등급까지 확인했는지, fail }
  let takenOf = null, takenMap = new Map();
  function taken() {
    if (takenOf === s.result && takenMap.of === courses) return takenMap;
    takenOf = s.result; takenMap = new Map(); takenMap.of = courses; takenMap.gone = [];
    for (const r of [...(s.result?.done || []), ...(s.result?.failed || [])]) {
      const fail = !s.result.done.includes(r), code = String(r.code || '').match(/^[A-Z]*\d{5,6}/i)?.[0], same = c => (code && c.code === code) || key(c.name) === key(r.name), now = courses.find(same) || others.find(same), late = !now && courses.find(c => C.canon(c.name) === C.canon(r.name));
      const sure = fail || low(r.grade), ok = sure || !r.grade;
      if (now) takenMap.set(now.id, { ok, sure, fail, alike: !code && !courses.includes(now) && /^전공/.test(now.type) }); else if (late) takenMap.set(late.id, { ok: false, sure: false, fail: false, late: true }); else if (sure) takenMap.gone.push(r.name);
    }
    return takenMap;
  }
  const AGAIN = 3; // 한 학기에 재수강할 수 있는 과목 수. F를 받은 과목은 세지 않음
  const canRetake = () => [...taken()].filter(([id, t]) => t.sure && (t.fail || s.cond.again.length < AGAIN) && !s.picks.some(p => sections.get(p)?.course.id === id)).map(([id]) => byId(id));
  // 다른 학과 분반까지 합친 과목. 같은 과목은 늘 같은 객체를 돌려줌
  const wideOf = new WeakMap(), widen = (list, ids) => ids.length ? list.map(c => { if (!c.alts || !(ids.includes('*') || ids.includes(c.id))) return c; if (!wideOf.has(c)) wideOf.set(c, { ...c, sections: [...c.sections, ...c.alts] }); return wideOf.get(c); }) : list;
  // 학교가 일괄신청한 분반은 시간표를 어떻게 바꿔도 남고, 겹치는 과목이 빠짐
  const fixed = () => courses.filter(c => c.batch).map(c => sections.get(c.sections[0].id));
  const pin = list => { const f = fixed(); return f.length ? [...f.map(x => x.id), ...list.filter(id => { const x = sections.get(id); return x && !f.some(y => y.course.code === x.course.code || P.meet(x, y)); })] : list; };
  const save = () => { s.picks = pin(s.picks); try { localStorage.setItem(STORE, JSON.stringify(kept())); } catch {} window.claude?.hot?.snapshot?.(kept); };
  const kept = () => trial ? { ...s, ...trial.base } : s; // 구경만 하는 시간표는 저장하지 않음
  const doneKeys = () => new Set((s.result?.done || []).map(r => C.canon(r.name)));
  const picked = () => s.picks.map(id => sections.get(id)).filter(Boolean);
  const waiting = new Set(); // 아직 날아오지 않은 과목
  const total = () => picked().filter(x => !waiting.has(x.id)).reduce((a, x) => a + cost(x.course), 0);
  const cost = c => c.free ? 0 : c.credit; // 졸업연구및진로 등은 신청학점 제한에서 빠짐
  const degree = () => advice().degree;
  const required = g => courses.filter(c => c.grade === g && c.type === '전공필수');
  const time = m => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
  const when = ts => { const by = new Map(); ts.forEach(t => { const k = `${time(t.from)}–${time(t.to)}`; by.set(k, [...(by.get(k) || []), DAYS[t.day]]); }); return [...by].map(([k, d]) => `${d.join('·')} ${k}`).join(', '); };
  const slot = x => when(x.times) || [x.mode, x.test && `시험 ${when(x.test)}`].filter(Boolean).join(' · '); // 온라인이면 시험 시간만
  const freeDays = list => DAYS.filter((_, d) => !list.some(x => x.times.some(t => t.day === d)));
  const creditOf = list => list.reduce((a, x) => a + cost(x.course), 0);
  const about = (list, short) => { const f = freeDays(list), web = list.filter(x => x.online).length; return [`${creditOf(list)}학점`, f.length ? `${f.join('·')} 공강` : '매일 등교', web && !short ? `온라인 ${web}개` : ''].filter(Boolean).join(' · '); };
  // 과목마다 색을 하나 정해 모든 화면에서 같은 색으로 보이게 함
  const tones = new Map();
  let hints = [];
  const tone = c => {
    if (!tones.has(c.id)) {
      const used = view === 'timetable' ? [...picked(), ...hints].map(x => tones.get(x.course.id)) : [...tones.values()];
      const times = TINT.map((_, i) => used.filter(u => u === i).length); tones.set(c.id, times.indexOf(Math.min(...times))); // 가장 덜 쓴 색
    }
    return TINT[tones.get(c.id)];
  };
  // 받침에 맞는 조사: josa('운영체제', '을', '를') → '운영체제를'
  const josa = (w, a, b) => { const t = w.replace(/\(.*?\)$/, ''), n = t.charCodeAt(t.length - 1) - 0xac00; return w + (/[013678LMN]$/.test(t) || (n >= 0 && n < 11172 && n % 28) ? a : b); };
  let timer;
  function toast(msg, label, act) {
    const [text, b] = $('toast').children; text.textContent = msg; b.hidden = !act; b.textContent = label || ''; b.onclick = () => { $('toast').classList.remove('show'); act(); };
    $('toast').classList.add('show'); clearTimeout(timer); timer = setTimeout(() => $('toast').classList.remove('show'), act ? 5000 : 2800);
  }
  // 되돌리기에 쓰는 지금 상태
  const shot = () => JSON.parse(JSON.stringify({ picks: s.picks, cond: s.cond, built: s.built, log: s.log, swap: s.swap }));
  const undo = was => () => { trial = null; turn++; waiting.clear(); Object.assign(s, was); save(); drawWork(); };

  /* 화면 이동 */
  const VIEWS = ['start', 'profile', 'transcript', 'timetable', 'live'];
  const go = v => { if (location.hash === '#' + v) route(); else location.hash = v; };
  function route(e) {
    const to = location.hash.slice(1), dir = VIEWS.indexOf(to) < VIEWS.indexOf(view) ? -1 : 1;
    if (e && !M.still() && document.startViewTransition && !document.hidden) {
      document.documentElement.style.setProperty('--dir', dir);
      const go = document.startViewTransition(() => show(e));
      go.ready.catch(() => {}); go.finished.catch(() => {});
    } else show(e);
  }
  function show(e) {
    let v = location.hash.slice(1);
    if (!VIEWS.includes(v)) v = 'start';
    if (VIEWS.indexOf(v) > 1 && !(s.grade && s.dept)) v = 'profile';
    VIEWS.forEach(x => $(x).hidden = x !== v);
    const step = v === 'profile' || v === 'transcript', work = v === 'timetable';
    $('bar').hidden = !step; $('summary').hidden = !work; $('mini').hidden = !work || tab === 'talk'; if (!work) { hush(); $('card').close(); }
    document.body.classList.toggle('working', work);
    $('progress').textContent = v === 'profile' ? '2단계 중 1단계' : '2단계 중 2단계';
    $('navstart').hidden = v !== 'start';
    if (v === 'profile') drawProfile();
    if (v === 'transcript') drawTranscript();
    if (work) drawWork();
    if (v === 'live') { waiting.clear(); trial = null; $('toast').classList.remove('show'); assist(); }
    scrollTo(0, 0);
    if (e && !(work && innerWidth > 999 && tab === 'talk' && ($('say').focus(), true))) $(v).querySelector('h1').focus({ preventScroll: true });
    view = v;
  }
  // 수강신청 당일: 지금 시간표와 못 잡았을 때의 대안을 도우미 화면(live.js)에 넘김
  function assist() {
    window.Live.open($('live'), {
      section: id => sections.get(id), slot, days: DAYS, skip: id => { const c = sections.get(id).course; return !!c.batch || common().includes(c); }, common: () => common().map(c => ({ name: c.name, no: c.batch && c.sections[0].no })), batch: openBatch, key: [...s.picks].sort().join(), saved: s.live, save: v => { s.live = v; save(); },
      order: () => Backup.order({ picks: picked(), tip: advice(), meet: P.meet }).map(o => o.x).filter(x => !x.course.batch && !common().includes(x.course)),
      find: (lost, rest, gone) => Backup.find({ lost, rest: [...rest, ...picked().filter(x => x.course.batch || common().includes(x.course))], gone, tip: advice(), cond: s.cond, limit: s.limit, meet: P.meet, blocked: P.blocked, lean: P.lean }),
      apply: list => { const was = { ...shot(), live: s.live }; s.picks = [...list, ...picked().filter(x => common().includes(x.course)).map(x => x.id)]; s.live = null; waiting.clear(); save(); go('timetable'); toast('잡은 과목으로 시간표를 바꿨어요.', '되돌리기', undo(was)); },
      ear: () => ({ can: !!voice, on: live }), mic: () => $('mic').onclick(),
    });
  }
  let view = 'start';

  /* 학년·학과 */
  // 고른 학년과 학과로 미리 채워본 시간표. 과목이 하나씩 연하게 들어감
  function drawSample(ready) {
    let picks = [];
    if (ready) { const f = [...s.picks], h = hints; s.picks = []; hints = []; picks = build(P.blank()).plans[0].picks; s.picks = f; hints = h; }
    const hours = Math.max(DAY, Math.ceil(Math.max(0, ...picks.flatMap(x => x.times.map(t => t.to))) / 60) - 9), span = hours * 60, order = [...picks].sort((a, b) => /필수$/.test(b.course.type) - /필수$/.test(a.course.type));
    $('samplename').innerHTML = ready ? `<b>${s.grade}학년 ${half}학기 예시</b> 이런 과목들로 채워져요` : '학과와 학년을 고르면 과목이 들어가요';
    $('samplegrid').style.setProperty('--hours', hours);
    $('samplegrid').innerHTML = `<div class="day"></div>${DAYS.map(d => `<div class="day">${d}</div>`).join('')}<div class="hours">${Array.from({ length: hours }, (_, i) => `<span style="top:${i / hours * 100}%">${i + 9}</span>`).join('')}</div>${DAYS.map((_, d) => `<div class="col">${order.map((x, i) => x.times.filter(t => t.day === d).map(t => `<div class="block pour" style="--t:${tone(x.course)};--i:${i};top:${(t.from - OPEN) / span * 100}%;height:calc(${(t.to - t.from) / span * 100}% - 2px)"><b>${esc(x.course.name)}</b><span>${esc(x.course.type)}</span></div>`).join('')).join('')}</div>`).join('')}`;
  }
  function drawProfile() {
    $('year').value = s.year || THIS; options(); paint();
    const ready = s.grade && s.dept;
    $('next').disabled = !ready; $('next').textContent = '다음';
    const want = ready ? s.dept + s.grade + s.year : '';
    if ($('required').dataset.for === want) return;
    $('required').dataset.for = want; drawSample(ready);
    if (!ready) return void ($('required').innerHTML = '');
    const g = D.status(program, null), list = required(s.grade), spare = g.offered - g.goal.req, must = advice().needed.filter(c => c.type !== '전공필수'), now = K.now(s.dept), short = s.dept.replace(/^.* /, '');
    const cards = (list, from = 0) => `<ul class="need">${list.map((c, i) => `<li class="pop" style="--i:${from + i};--r:${i - 1 || 2}deg;--t:${tone(c)}">${esc(c.name)}<span>${c.type} · ${c.credit}학점</span></li>`).join('')}</ul>`;
    const extra = must.length ? `<h2>${s.grade}학년 ${half}학기에 듣는 교양${must.some(c => c.type === '전공기초') ? '과 전공기초' : ''}</h2>${cards(must, list.length)}` : '';
    const batch = s.grade === 1 ? '<p class="note">1학년 공통교양필수는 학교에서 일괄로 신청해 주고 분반을 바꿀 수 없어요. 배정된 분반이 여기와 다르면 직접 바꿔주세요.</p>' : '';
    if (program.track) return void ($('required').innerHTML = `<h2>${josa(s.dept, '은', '는')} 아직 전공이 정해지지 않았어요</h2><p class="sub">전공은 2학기 말에 신청해요. 그래서 전공 학점은 계산하지 않고, 1학년이 듣는 과목부터 채워드려요.</p>${extra}${/IT|첨단/.test(s.dept) ? '<p class="note">공업수학1과 선형대수도 1학년 2학기 과목이지만, 시간표에 계열 분반이 따로 적혀 있지 않아 학과별 분반만 검색할 수 있어요. 어느 분반인지는 학교 안내를 확인해 주세요.</p>' : ''}${batch}`);
    const moved = now !== s.dept ? `<p class="sub">${josa(short, '은', '는')} 지금 ${josa(now, '이에요', '예요')}. 두 이름으로 열린 과목을 모두 찾아서 보여드려요.</p>` : '';
    $('required').innerHTML = `<h2>졸업까지 전공필수 ${g.goal.req}학점, 전공선택 ${g.goal.elect}학점이 필요해요</h2>${moved}
      <p class="sub">${!program.sure ? `입학한 해의 기준이에요.${g.goal.base ? ` 전공기초 ${g.goal.base}학점은 따로 채워야 해요.` : ''}` : (g.goal.base ? `전공기초 ${g.goal.base}학점은 따로 채워야 해요. ` : '') + (spare > 0 ? `전공필수는 교과과정에 ${g.offered}학점이 있어서 ${g.goal.req}학점만 골라 들으면 돼요.` : `교과과정의 전공필수가 ${g.offered}학점이라 결국 모두 필요하지만, 꼭 정해진 학년에 듣지 않아도 돼요.`)}</p>
      ${program.core ? `<p class="sub">${coreRule()}</p>` : ''}
      ${list.length ? `<h2>${s.grade}학년 ${half}학기에 열리는 전공필수</h2>` : `<p class="sub">${s.grade}학년 ${half}학기에 열리는 전공필수는 없어요.</p>`}${cards(list)}${extra}${batch}<p class="note">${s.year}학년도 입학자 단일전공 기준이에요. 복수전공이나 편입이라면 학과에 확인해 주세요.</p>`;
  }
  // 학과 이름은 입학한 해의 공식 이름으로, 5학년은 건축학과에만
  let madeFor = 0;
  function options() {
    const list = K.depts(s.year || THIS), top = /^건축학(과|전공)$/.test(s.dept) ? 5 : 4;
    if (madeFor !== s.year) { madeFor = s.year; $('dept').innerHTML = `<option value="">선택</option>${list.map(c => `<optgroup label="${c.college}">${c.list.map(d => `<option value="${d.name}">${d.name}</option>`).join('')}</optgroup>`).join('')}`; }
    $('grade').innerHTML = `<option value="">선택</option>${Array.from({ length: top }, (_, i) => `<option value="${i + 1}">${i + 1}학년</option>`).join('')}`;
    $('dept').value = s.dept; $('grade').value = s.grade || '';
  }
  // 균필(균형교양필수) 이수 규칙과 현황
  const spaced = a => a.replace(/(와|과)(?=[가-힣]{2})/, '$1 ');
  const coreRule = () => { const c = program.core; return `균필은 ${c.home ? `소속 계열인 ${josa(spaced(c.home), '을', '를')} 뺀 ` : ''}${Object.keys(c.areas).length - !!c.home}개 영역 중 ${c.need}개에서 한 과목씩 들으면 돼요.`; };
  // 성적과 지금 시간표를 합쳐 영역마다 들어야 하는지 정함. state: need 들어야 함 | mine 담음 | done 들었음 | home 소속 계열 | spare 이미 다 채움
  function coreNow(list = picked()) {
    const old = advice().core; if (!old) return null;
    const mine = list.filter(x => x.course.balance).map(x => ({ name: x.course.name, type: '균필' })), now = D.balance(program, [...(s.result?.done || []), ...mine]);
    const rows = now.rows.map((r, i) => ({ ...r, was: old.rows[i].done, state: r.home ? 'home' : old.rows[i].done.length ? 'done' : r.done.length ? 'mine' : now.left ? 'need' : 'spare' }));
    return { ...now, was: old.got, rows, of: k => rows.filter(r => r.state === k) };
  }
  const areasOf = list => list.map(r => spaced(r.area)).join(', ');
  function coreTalk() {
    const c = coreNow(); if (!c) return [program.track ? `균필은 전공이 정해진 다음 소속 계열을 빼고 골라요. 2학년부터 들어요.` : `${s.year}학년도 입학자의 ${josa(s.dept, '은', '는')} 균필을 따로 듣지 않아도 돼요.`, [], []];
    const need = c.of('need'), done = c.of('done'), mine = c.of('mine'), home = c.of('home'), spare = c.of('spare');
    return [c.left ? `균필은 ${c.left}개 영역을 더 들으면 돼요.` : mine.length ? '이번 시간표까지 들으면 균필을 다 채워요.' : '균필은 다 채웠어요. 더 들을 필요 없어요.',
      [...(c.left && s.grade > 1 ? [{ do: 'say:균필 채워줘', label: '균필 채우기' }] : []), { do: 'core:', label: '영역별로 보기' }],
      [need.length && `들어야 해요: ${areasOf(need)} 중 ${c.left}개`, mine.length && `담았어요: ${areasOf(mine)}`, done.length && `들었어요: ${areasOf(done)}`, home.length && `들을 필요 없어요: ${areasOf(home)} (소속 계열)`, spare.length && `이제 필요 없어요: ${areasOf(spare)}`, s.grade === 1 && '균필은 2학년부터 들을 수 있어요.'].filter(Boolean)];
  }
  function openCore() {
    const c = coreNow(), box = $('card'); if (!c) return;
    const spot = o => { const list = o.sections.map(x => sections.get(x.id)).filter(x => !clash(x) && !s.cond.full.includes(x.id)); return list.find(x => !P.blocked(x, o, s.cond, true)) || list[0]; };
    const course = o => { const x = spot(o); return `<li><button type="button" ${x ? `data-pick="${x.id}"` : 'disabled'}><b>${esc(o.name)}</b><span>${x ? esc(slot(x)) : '지금 시간표와 시간이 겹쳐요'}</span></button></li>`; };
    const need = c.of('need').map(r => { const list = advice().open.filter(o => o.balance && o.area === r.area).map(o => [o, !spot(o)]).sort((a, b) => a[1] - b[1]).map(o => o[0]); return `<details ${c.of('need').length === 1 ? 'open' : ''}><summary>${spaced(r.area)}<span>${list.length ? `${list.length}과목` : ''}</span></summary><ul>${list.map(course).join('') || '<li class="none">이번 학기에 신청할 수 있는 과목이 없어요.</li>'}</ul></details>`; }).join('');
    const why = r => r.state === 'home' ? '소속 계열이에요' : r.state === 'done' ? `${r.was.join(', ')} 들었어요` : '필요한 영역을 다 채웠어요', line = (r, text) => `<li><b>${spaced(r.area)}</b><span>${esc(text)}</span></li>`;
    const off = [...c.of('done'), ...c.of('home'), ...c.of('spare')], mine = c.of('mine'), skip = c.rows.flatMap(r => r.skip), WHY = { home: '소속 계열 영역이라', free: '교양선택으로 들어서', early: '2026년 1학기 전에 들어서' };
    const notes = [...Object.keys(WHY).map(k => [k, skip.filter(x => x.why === k)]).filter(x => x[1].length).map(([k, list]) => `${josa(names(list), '은', '는')} ${WHY[k]} 균필로 세지 않았어요.`), c.other.length && `${josa(c.other.join(', '), '은', '는')} 영역을 확인하지 못해 한 영역으로 셌어요.`,
      s.grade === 1 ? '균필은 2학년부터 들을 수 있어요.' : !s.result && '수강내역 파일을 올리면 이미 들은 영역을 빼고 알려드려요.'].filter(Boolean);
    box.innerHTML = `<header class="plain"><div><h2 id="cardname">${c.left ? `균필 ${c.left}개 영역을<br>더 들어야 해요` : mine.length ? '이번 시간표까지 들으면<br>균필을 다 채워요' : '균필은 다 채웠어요'}</h2><p>${coreRule()}</p></div><button type="button" data-close aria-label="닫기">×</button></header>
      ${need ? `<h3>들어야 해요<small>이 중 ${c.left}개 영역</small></h3>${need}` : ''}
      ${mine.length ? `<h3>이번 시간표에 담았어요</h3><ul class="flat">${mine.map(r => line(r, r.done.join(', '))).join('')}</ul>` : ''}
      ${off.length ? `<h3>들을 필요 없어요</h3><ul class="flat off">${off.map(r => line(r, why(r))).join('')}</ul>` : ''}
      ${notes.map(n => `<p class="note">${esc(n)}</p>`).join('')}${c.left && s.grade > 1 ? '<button type="button" class="btn" data-fillcore>알아서 채우기</button>' : ''}`;
    box.className = 'card core'; box.style.cssText = ''; box.showModal(); box.scrollTop = 0;
  }
  // 선택 칸: 값은 숨은 select가 들고 있고, 보이는 칸과 목록은 직접 그림
  const paint = () => ['year', 'grade', 'dept'].forEach(id => { const b = document.querySelector(`[data-open=${id}]`), v = $(id).value; b.lastElementChild.textContent = v ? $(id).selectedOptions[0].textContent : id === 'dept' ? '학과를 골라주세요' : '선택'; b.classList.toggle('unset', !v); });
  const small = matchMedia('(max-width:734px)');
  function openMenu(id) {
    const sel = $(id), box = $('menu'), btn = document.querySelector(`[data-open=${id}]`), name = { year: '학번', grade: '학년', dept: '학과' }[id], find = id === 'dept';
    const item = o => `<button type="button" role="option" aria-selected="${o.value === sel.value}" data-value="${esc(o.value)}">${esc(o.textContent)}</button>`;
    const draw = q => {
      const hit = o => o.value && key(o.textContent).includes(key(q)), groups = [...sel.querySelectorAll('optgroup')];
      const html = groups.length ? groups.map(g => { const list = [...g.children].filter(o => hit(o) || (q && key(g.label).includes(key(q)))); return list.length ? `<div role="group" aria-label="${esc(g.label)}"><h3>${esc(g.label)}</h3>${list.map(item).join('')}</div>` : ''; }).join('') : [...sel.options].filter(hit).map(item).join('');
      box.querySelector('.list').innerHTML = html || '<p>찾는 학과가 없어요. 입학한 해의 학과 이름으로 찾아보세요.</p>';
    };
    box.className = `menu ${id}`; box.style.cssText = '';
    box.innerHTML = `<header><h2 id="menuname">${name}</h2><button type="button" data-shut aria-label="닫기">×</button></header>${find ? '<input type="search" placeholder="학과 이름 검색" aria-label="학과 이름 검색" autocomplete="off">' : ''}<div class="list" role="listbox" aria-label="${name}" tabindex="-1"></div>`;
    draw(''); btn.setAttribute('aria-expanded', 'true');
    if (!small.matches) { // 넓은 화면에서는 누른 칸 바로 아래에 붙임. 자리가 모자라면 위로
      const r = btn.getBoundingClientRect(), under = innerHeight - r.bottom - 88, above = r.top - 64, up = under < 260 && above > under;
      box.style.cssText = `left:${r.left}px;width:${r.width}px;max-height:${Math.min(380, up ? above : under)}px;${up ? `top:auto;bottom:${innerHeight - r.top + 8}px` : `top:${r.bottom + 8}px`}`;
    }
    box.showModal(); const on = box.querySelector('[aria-selected=true]'), input = box.querySelector('input');
    if (on) on.parentElement.closest('.list').scrollTop = on.offsetTop - on.offsetHeight - (find ? 36 : 0);
    (input && !small.matches ? input : on || box.querySelector('.list')).focus({ preventScroll: true });
    if (input) input.oninput = () => { draw(input.value); box.querySelector('.list').scrollTop = 0; };
    box.onclose = () => btn.setAttribute('aria-expanded', 'false');
    box.onclick = e => {
      const o = e.target.closest('[data-value]'); if (e.target === box || e.target.closest('[data-shut]')) return box.close();
      if (!o) return; box.close(); if (o.dataset.value !== sel.value) { sel.value = o.dataset.value; sel.dispatchEvent(new Event('change')); } btn.focus({ preventScroll: true });
    };
    box.onkeydown = e => {
      const all = [...box.querySelectorAll('[data-value]')], at = all.indexOf(document.activeElement);
      if (e.key === 'Enter' && e.target === input && !e.isComposing) { e.preventDefault(); if (input.value) all[0]?.click(); return; }
      const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: all.length - 1 }[e.key]; if (to === undefined || (e.target === input && !/Arrow/.test(e.key))) return;
      e.preventDefault(); if (to < 0 && input) input.focus(); else all[Math.max(0, Math.min(all.length - 1, to))]?.focus();
    };
  }
  function setProfile(e) {
    s.grade = +$('grade').value; s.dept = $('dept').value;
    s.year = e?.target.id === 'grade' && s.grade ? THIS - s.grade + 1 : +$('year').value; // 학년을 고르면 학번을 짐작해 두고, 휴학했다면 직접 고침
    // 그해에 없던 이름이면 같은 학과의 그해 이름으로 바꿈
    const all = K.depts(s.year).flatMap(c => c.list); if (s.dept && !all.some(d => d.name === s.dept)) s.dept = all.find(d => d.now === K.now(s.dept))?.name || '';
    if (K.isTrack(s.year, s.dept)) s.grade = 1; if (s.grade === 5 && !/^건축학(과|전공)$/.test(s.dept)) s.grade = 4;
    s.batch = { ids: {}, off: false }; tones.clear(); load(); Object.assign(s, { cond: P.blank(), swap: {}, built: false, log: [], asked: false }); trial = null;
    s.picks = s.picks.filter(id => sections.get(id) && !sections.get(id).course.other);
    if (s.file === 'sample') { s.result = null; s.file = ''; s.limit = rule.base; } // 예시 성적은 학과에 딸린 값
    save(); drawProfile();
  }

  /* 성적 파일 */
  let lib;
  const loadLib = () => lib ??= new Promise((ok, no) => {
    const el = document.createElement('script');
    el.src = 'vendor/xlsx.full.min.js'; el.onload = ok; el.onerror = () => { lib = null; no(new Error('엑셀을 읽는 도구를 불러오지 못했어요. 새로고침한 뒤 다시 시도해 주세요.')); };
    document.head.append(el);
  });
  async function readFile(file) {
    if (!file) return;
    $('error').textContent = '';
    $('droptitle').textContent = '파일을 읽는 중이에요';
    try {
      if (!/\.(xlsx|xls|csv)$/i.test(file.name)) throw new Error('엑셀(.xlsx, .xls)이나 CSV 파일만 올릴 수 있어요.');
      if (file.size > 10 * 1024 * 1024) throw new Error('10MB보다 작은 파일만 올릴 수 있어요.');
      const [buf] = await Promise.all([file.arrayBuffer(), loadLib()]);
      let book;
      try {
        const start = new TextDecoder().decode(buf.slice(0, 200)).trimStart();
        if (/\.csv$/i.test(file.name) || start.startsWith('<')) { // 학사 시스템의 .xls는 HTML 표인 경우가 많음
          let str;
          try { str = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { str = new TextDecoder('euc-kr').decode(buf); }
          book = XLSX.read(str, { type: 'string', raw: true });
        } else book = XLSX.read(buf);
      } catch { throw new Error('파일을 열 수 없어요. 암호가 걸려 있거나 손상된 파일인지 확인해 주세요.'); }
      const rows = parse(book.SheetNames.map(n => XLSX.utils.sheet_to_json(book.Sheets[n], { header: 1, defval: '', raw: false })));
      if (!rows.length) throw new Error('이 파일에서 과목을 찾지 못했어요. ‘과목명’과 ‘학점’ 제목이 있는 표인지 확인해 주세요.');
      accept(rows, file.name);
    } catch (err) { $('error').textContent = err.message; drawTranscript(); }
    $('file').value = '';
  }
  function accept(rows, name) {
    s.result = summarize(rows, rule); s.file = name; s.limit = s.result.limit;
    s.asked = false; s.cond = { ...P.clone(s.cond), again: [] };
    const done = doneKeys(), before = s.picks.length;
    s.picks = s.picks.filter(id => !done.has(C.canon(sections.get(id).course.name)));
    if (s.picks.length < before) toast('이미 들은 과목을 시간표에서 뺐어요.');
    save(); drawTranscript(true); scrollTo({ top: 0, behavior: M.still() ? 'auto' : 'smooth' });
  }
  function sample() {
    const grades = ['A+', 'A0', 'A+', 'C+', 'A0', 'A+', 'A0'], out = [], plan = program.plan;
    const own = program.core?.areas[program.core.home] || [], add = (name, credit, type, sem) => out.push({ name, credit, type: type === '균필' && (!program.core || own.includes(name)) ? '교선1' : type, sem, grade: grades[out.length % 7] });
    for (let g = 1, n = 0; g <= s.grade; g++) for (let h = 1; h <= 2 && (g < s.grade || h < half); h++, n++) {
      const now = plan.filter(p => p.grade === g && p.term === h), own = [...now.filter(p => p.type === '전공필수'), ...now.filter(p => p.type === '전공선택').slice(0, 2)], sem = (THIS - s.grade + g) * 10 + h;
      own.forEach((p, i) => { if (!(g === s.grade - 1 && h === 2 && i === 1)) add(p.name, p.credit, p.type, sem); }); // 지난 학년 과목 하나는 남겨둠
      (LIBERAL[n] || []).forEach(([name, credit, type]) => add(name, credit, type, sem));
    }
    $('error').textContent = ''; accept(out, 'sample');
  }
  function drawTranscript(fresh) {
    const r = s.result;
    $('next').disabled = false; $('next').textContent = r ? '시간표 만들기' : '수강내역 없이 계속';
    $('drop').classList.toggle('small', !!r); $('try').hidden = $('ask').hidden = !!r;
    $('droptitle').textContent = r ? '다른 파일 올리기' : '엑셀 파일을 끌어다 놓거나 눌러서 선택하세요';
    if (!r) { $('result').innerHTML = ''; return; }
    const why = r.lastGpa === null ? `직전 학기 평점을 찾지 못해 기본 ${rule.base}학점으로 계산했어요`
      : r.lastGpa >= rule.gpa ? (r.lastCredits >= rule.min ? `직전 학기에 ${rule.min}학점 이상 듣고 평점이 ${rule.gpa.toFixed(1)} 이상이라 ${rule.bonus}학점을 더했어요` : `직전 학기에 ${r.lastCredits}학점을 들어서 기본 ${rule.base}학점이에요`) : `기본 ${rule.base}학점이에요`;
    const g = degree(), f = n => n === null ? '–' : n.toFixed(2);
    $('result').innerHTML = `
      <p class="say">이번 학기에는<br><span class="limit"><button class="round" type="button" data-step="-1" aria-label="1학점 줄이기">−</button><b id="limit"></b><button class="round" type="button" data-step="1" aria-label="1학점 늘리기">+</button></span> 학점까지 들을 수 있어요.</p>
      <p class="facts">지금까지 <b>${r.credits}학점</b>, 전체 평점 <b>${f(r.gpa)}</b>, 직전 학기 평점 <b>${f(r.lastGpa)}</b></p>
      ${program.track ? '' : `<p class="facts">졸업까지 전공필수 <b>${g.left.req}학점</b>, 전공선택 <b>${g.left.elect}학점</b>, 전체 <b>${Math.max(0, g.goal.all - r.credits)}학점</b> 남았어요</p>`}
      <p class="why">${why}. 이월 학점이 있다면 직접 더해주세요.${!program.track && g.got.req > g.goal.req ? ` 전공필수를 기준보다 ${g.got.req - g.goal.req}학점 더 들었어요. 교과과정이 바뀌어 초과한 학점이라면 전공선택으로 인정받을 수 있으니 학과에 확인해 주세요.` : ''}</p>
      <div class="taken"><h2>${s.file === 'sample' ? '예시 수강내역' : esc(s.file)}에서 찾은 ${r.done.length}과목은 목록에서 뺄게요</h2>
        <ul>${r.done.map((d, i) => `<li class="${fresh ? 'pop' : ''}" style="--i:${Math.min(i, 24)};--r:${i % 2 ? 3 : -3}deg">${esc(d.name)}<span>${[d.credit + '학점', d.grade].filter(Boolean).map(esc).join(' ')}</span></li>`).join('')}</ul></div>
      <button class="link" type="button" data-remove>수강내역 지우기</button>`;
    setLimit(fresh);
  }
  function setLimit(roll) {
    if (roll) M.roll($('limit'), s.limit, 0); else $('limit').textContent = s.limit;
    $('result').querySelector('[data-step="-1"]').disabled = s.limit <= 1;
    $('result').querySelector('[data-step="1"]').disabled = s.limit >= 30;
  }

  /* 시간표 */
  const clash = x => picked().find(p => p.course.id !== x.course.id && P.meet(p, x));
  const place = t => `top:${(t.from - OPEN) / SPAN * 100}%;height:calc(${(t.to - t.from) / SPAN * 100}% - 2px)`;
  const flying = new Set();
  const gridHTML = mine => `<div class="day"></div>${DAYS.map(d => `<div class="day">${d}</div>`).join('')}
      <div class="hours">${Array.from({ length: HOURS }, (_, i) => `<span style="top:${i / HOURS * 100}%">${i + 9}</span>`).join('')}</div>
      ${DAYS.map((_, d) => `<div class="col">${(mine || []).map(x => x.times.filter(t => t.day === d).map(t =>
        `<button type="button" class="block ${t.to - t.from <= 60 ? 'short' : t.to - t.from <= 90 ? 'mid' : ''} ${flying.has(x.id) || waiting.has(x.id) ? 'flying' : ''}" data-drop="${x.id}" aria-label="${esc(x.course.name)} 자세히 보기" style="${place(t)};--t:${tone(x.course)}"><b>${esc(x.course.name)}</b><span class="who">${[x.prof, x.room].filter(Boolean).map(v => `<em>${esc(v)}</em>`).join('')}</span></button>`).join('')).join('')}${mine === null ? '' : hints.map(x => x.times.filter(t => t.day === d).map(t => {
          return `<div class="hint ${t.to - t.from <= 60 ? 'short' : ''}" data-hint="${x.id}" style="${place(t)};--c:${tone(x.course)}"><button type="button" data-hold="${x.id}" aria-label="${esc(x.course.name)} ${x.no}분반 담기"><b>${esc(x.course.name)}</b><span>${x.course.type}</span></button></div>`;
        }).join('')).join('')}</div>`).join('')}
      ${!mine || mine.length || hints.length ? '' : '<div class="empty"><p><b>아직 비어 있어요</b>원하는 걸 말하면 여기에 채워져요</p></div>'}`;
  function drawGrid() {
    const lot = common(), set = fixed().length, first = s.grade === 1 && !!(lot.length || set || s.batch.off), miss = lot.filter(c => !c.batch).length;
    $('lotbar').hidden = !first; $('lotbar').classList.toggle('todo', miss > 0); { const n = lot.length + fixed().filter(x => !lot.includes(x.course)).length, [long, short, go] = s.batch.off ? ['일괄신청 없이 직접 신청해요', '직접 신청', '바꾸기'] : miss ? [`학교가 일괄신청한 과목 ${n}개 중 ${miss}개의 분반을 알려주세요`, '일괄신청 분반 넣기', '분반 넣기'] : [`학교가 일괄신청한 ${set}과목을 고정했어요`, `일괄신청 ${set}과목`, '고치기']; $('lotbar').innerHTML = `<span>${long}</span><b>${short}</b><u>${go}</u>`; }
    const mine = picked();
    outline();
    HOURS = Math.max(DAY, Math.ceil(Math.max(0, ...[...mine, ...hints].flatMap(x => x.times.map(t => t.to))) / 60) - 9); SPAN = HOURS * 60; $('grid').style.setProperty('--hours', HOURS);
    $('grid').innerHTML = gridHTML(mine);
    // 온라인 강의와 시간을 따로 정하는 과목은 요일 칸이 없으니 시간표 밖에 적음
    const row = list => list.map(x => { const soft = !mine.includes(x), under = x.test ? `시험 ${when(x.test)}` : x.mode === '온라인' ? '정해진 시간 없음' : x.mode; return `<button type="button" class="block ${soft ? 'dash' : flying.has(x.id) || waiting.has(x.id) ? 'flying' : ''}" ${soft ? 'data-hold' : 'data-drop'}="${x.id}" aria-label="${esc(x.course.name)} ${soft ? '담기' : '자세히 보기'}" style="${soft ? '--c' : '--t'}:${tone(x.course)}"><b>${esc(x.course.name)}</b><span>${[x.prof, `${x.course.credit}학점`, under].filter(Boolean).map(esc).join(' · ')}</span></button>`; }).join('');
    const loose = [...mine, ...hints].filter(x => !x.times.length), web = loose.filter(x => x.online), etc = loose.filter(x => !x.online), got = web.filter(x => mine.includes(x));
    $('float').classList.toggle('bare', !loose.length);
    $('float').innerHTML = `<section><h2>온라인 강의${got.length ? `<small>${got.length}과목 ${got.reduce((a, x) => a + x.course.credit, 0)}학점</small>` : ''}</h2><div>${row(web) || '<p>담으면 여기에 따로 적혀요</p><button type="button" class="soft" data-web>온라인 교양 추천받기</button>'}</div></section>${etc.length ? `<section><h2>시간 미정</h2><div>${row(etc)}</div></section>` : ''}`;
    count(); $('clear').hidden = $('store').hidden = $('rehearse').hidden = !mine.length; drawStore();
    drawTip(); markGrid();
  }
  // 윤곽이 무엇인지 화살표로 알려줌. 한 번 눌러 담으면 다시 보이지 않음
  function drawTip() {
    const tip = $('tip'), box = $('grid').getBoundingClientRect(), marks = [...$('grid').querySelectorAll('.hint')];
    tip.hidden = s.tipped || !marks.length || !box.width; if (tip.hidden) return;
    const kinds = new Set(hints.map(x => x.course.type)), p = tip.querySelector('p');
    p.innerHTML = `점선은 <b>${kinds.size > 1 ? '필수 과목' : [...kinds][0]}</b>, 누르면 담겨요`;
    const rect = el => { const r = el.getBoundingClientRect(); return { l: r.left - box.left, t: r.top - box.top, r: r.right - box.left, b: r.bottom - box.top }; };
    const goals = marks.map(rect), walls = [...goals, ...[...$('grid').querySelectorAll('.block')].map(rect)], w = p.offsetWidth, h = p.offsetHeight, side = $('grid').querySelector('.hours').offsetWidth;
    const sheet = innerWidth < 1000 && scrollY < 40 ? $('talk').getBoundingClientRect().top - box.top : Infinity, floor = sheet - 8 > 52 + h + 40 ? Math.min(box.height, sheet) : box.height; // 휴대폰에서는 대화창에 가리지 않는 곳만
    const near = (v, a, b) => Math.max(a, Math.min(b, v)); let best = null;
    // 다른 과목을 가리지 않으면서 윤곽과 가장 가까운 빈자리를 찾음
    for (let y = 52; y <= floor - h - 8; y += 10) for (let x = side + 6; x <= box.width - w - 6; x += 10) {
      if (walls.some(o => x < o.r + 8 && x + w > o.l - 8 && y < o.b + 8 && y + h > o.t - 8)) continue;
      for (const g of goals) {
        const from = [near((g.l + g.r) / 2, x + 14, x + w - 14), near((g.t + g.b) / 2, y, y + h)], to = [near(from[0], g.l + 10, g.r - 10), near(from[1], g.t + 10, g.b - 10)];
        if (from[1] > y && from[1] < y + h) from[0] = to[0] > x + w / 2 ? x + w : x; // 옆으로 나가는 화살표
        const d = Math.hypot(to[0] - from[0], to[1] - from[1]), score = Math.abs(d - 64) + (d < 44 ? 200 : 0);
        if (!best || score < best.score) best = { score, x, y, from, to, g };
      }
    }
    if (!best) { tip.hidden = true; return; }
    const { from: a, g } = best, z = best.to; // 화살촉은 윤곽 가장자리에 닿게 함
    if (a[1] < g.t) z[1] = g.t - 4; else if (a[1] > g.b) z[1] = g.b + 4; else z[0] = a[0] < g.l ? g.l - 4 : g.r + 4;
    const dx = z[0] - a[0], dy = z[1] - a[1], len = Math.hypot(dx, dy) || 1, bend = Math.min(26, len * .3), c = [(a[0] + z[0]) / 2 - dy / len * bend, (a[1] + z[1]) / 2 + dx / len * bend];
    const turn = Math.atan2(z[1] - c[1], z[0] - c[0]), wing = o => `${z[0] - 11 * Math.cos(turn + o)} ${z[1] - 11 * Math.sin(turn + o)}`, [line, head] = tip.querySelectorAll('path');
    p.style.left = best.x + 'px'; p.style.top = best.y + 'px';
    line.setAttribute('d', `M${a} Q${c} ${z}`); head.setAttribute('d', `M${wing(.5)} L${z} L${wing(-.5)}`);
  }
  new ResizeObserver(() => view === 'timetable' && drawTip()).observe($('grid'));
  const altOpen = new Set(); // 펼쳐 둔 '다른 학과 분반'
  function drawList() {
    const done = doneKeys(), q = key($('q').value), left2 = name => !done.has(C.canon(name));
    const open = courses.filter(c => left2(c.name) && (filter === '전체' || (filter === '온라인' ? c.sections.some(x => x.online) : c.type.startsWith(filter)))
      && (!q || key(c.name).includes(q) || c.sections.some(x => key(x.prof).includes(q))));
    const own = open.filter(c => c.dept), lib = open.filter(c => !c.dept), hold = c => (s.result && c.type === '전공필수' && c.grade < s.grade);
    const shown = new Set(courses.flatMap(c => (c.alts || []).map(x => x.id))), far = q.length > 1 && filter === '전체' ? others.filter(c => left2(c.name) && !c.sections.every(x => shown.has(x.id)) && (key(c.name).includes(q) || key(c.dept).includes(q) || c.sections.some(x => key(x.prof).includes(q)))) : [];
    const again = [...taken()].filter(([, t]) => t.sure && !t.fail).map(([id]) => byId(id)).filter(c => (filter === '전체' || c.type.startsWith(filter)) && (!q || key(c.name).includes(q)));
    const groups = [
      ['재수강할 수 있는 과목', again],
      [`${s.grade}학년 전공필수`, own.filter(c => c.type === '전공필수' && c.grade === s.grade)],
      [`${s.grade}학년 교양필수`, [...own, ...lib].filter(c => c.type === '교양필수' && (c.due || c.maybe || c.late))],
      ['전공기초', own.filter(c => c.type === '전공기초')],
      ['지난 학년에 못 들은 전공필수', s.result ? own.filter(c => c.type === '전공필수' && c.grade < s.grade) : []],
      [`${s.grade}학년 전공선택`, own.filter(c => c.type === '전공선택' && c.grade === s.grade)],
      ['다른 학년 전공', own.filter(c => c.grade !== s.grade && /^전공(필수|선택)$/.test(c.type) && !hold(c))],
      ...[...new Set(lib.filter(c => c.balance).map(c => c.area))].map(a => [`균필 · ${spaced(a)}${{ done: ' <small>들은 영역이라 필요 없어요</small>', spare: ' <small>다 채워서 필요 없어요</small>' }[coreNow()?.rows.find(r => r.area === a)?.state] || ''}`, lib.filter(c => c.balance && c.area === a)]),
      ['교양선택', lib.filter(c => c.type === '교양' && !c.balance)],
      ['재수강·기타 교양필수', [...own, ...lib].filter(c => c.type === '교양필수' && !(c.due || c.maybe || c.late))],
      ['다른 학과 과목', far.slice(0, 40)],
    ].filter(g => g[1].length);
    const sec = (c, x) => {
      const on = s.picks.includes(x.id), hit = !on && clash(sections.get(x.id));
      return `<div class="sec" data-sec="${x.id}"><div><b>${esc(slot(x))}</b><em>${[x.host, `${x.no}분반`, x.prof, x.room, !x.online && x.mode ? x.mode + ' 강의' : ''].filter(Boolean).map(esc).join(' · ')}</em>${x.note ? `<em>${esc(x.note)}</em>` : ''}</div>
        <button type="button" id="b-${x.id}" class="${on ? 'on' : hit ? 'no' : ''}" aria-pressed="${on}" aria-label="${esc(c.name)} ${x.host || ''} ${x.no}분반 ${on ? '빼기' : hit ? '시간 겹침' : '담기'}">${on ? '빼기' : hit ? '겹침' : '담기'}</button></div>`;
    };
    $('list').innerHTML = (groups.map(([title, list]) => `<h3>${title}</h3>${list.map(c => `<div class="course"><p>${esc(c.name)}<span>${c.other ? `${esc(c.dept)} · ` : title === '다른 학년 전공' ? `${c.grade}학년 ${c.type} · ` : ''}${c.credit}학점${c.free ? ' · 신청학점 제한 제외' : ''}</span></p>${c.sections.filter(x => filter !== '온라인' || x.online).map(x => sec(c, x)).join('')}${c.alts && filter !== '온라인' ? `<details data-alt="${c.id}" ${altOpen.has(c.id) || c.alts.some(x => s.picks.includes(x.id)) ? 'open' : ''}><summary>다른 학과 분반 ${c.alts.length}개</summary>${c.alts.map(x => sec(c, x)).join('')}</details>` : ''}</div>`).join('')}`).join('') || '<p class="none">조건에 맞는 과목이 없어요. 검색어나 이수구분을 바꿔보세요.</p>') + `<p class="note">세종대학교 ${term} 개설강좌예요. 신청 전에 학사정보시스템에서 바뀐 내용이 없는지 확인하세요.</p>`;
  }
  function drawWork() {
    $('summary').innerHTML = `<span>${term} · </span>${esc(s.dept)} ${s.grade}학년<b>수정</b>`;
    $('chips').innerHTML = ['전체', '전공필수', '전공선택', '전공기초', '교양', '온라인'].filter(t => t === '전체' || t === '온라인' || courses.some(c => c.type.startsWith(t))).map(t => `<button type="button" aria-pressed="${t === filter}">${t}</button>`).join('');
    $('chips').insertAdjacentHTML('afterbegin', '<i></i>');
    drawGrid(); drawList(); drawTalk(); drawKeep(); setTab(tab);
  }
  const thumb = () => ['chips', 'tabs'].forEach(box => { const b = $(box).querySelector('[aria-pressed=true]'), i = $(box).querySelector('i'); if (b) { i.style.width = b.offsetWidth + 'px'; i.style.transform = `translateX(${b.offsetLeft}px)`; } });
  function setTab(t) {
    tab = t; $('talk').hidden = t !== 'talk'; $('pick').hidden = t !== 'pick'; $('keep').hidden = t !== 'keep'; $('mini').hidden = t === 'talk' || view === 'start';
    document.body.classList.toggle('talking', t === 'talk');
    $('tabs').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.tab === t)); thumb();
    if (t !== 'talk') hush();
  }

  /* 전공필수 윤곽: 담은 과목과 안 겹치고 조건에 맞는 분반을 골라 미리 자리를 잡아둠 */
  const open = () => advice().open;
  // 이번 학기에 권하는 필수: 이 학년 교양필수와 전공기초 + 졸업 기준을 채울 때까지의 전공필수
  const needed = () => advice().needed;
  // 미룰 수 없는 과목만 조건보다 앞섬: 마지막 학기인데 이 과목 없이는 졸업 기준을 못 채울 때
  const last = c => s.grade >= (/^건축학(과|전공)$/.test(s.dept) ? 5 : 4) && half === 2 && !!s.result && c.type === '전공필수' && degree().stance(c) === 'must';
  const split = list => ({ need: list.filter(last).map(c => c.id), want: list.filter(c => !last(c)).map(c => c.id), cap: degree().left.req, grade: s.grade });
  const roomy = () => Math.min(s.cond.target || rule.base, s.limit);
  let missed = [];
  function outline() {
    const mine = picked(), got = mine.reduce((a, x) => a + (x.course.type === '전공필수' && !s.cond.again.includes(x.course.id) ? x.course.credit : 0), 0);
    const left = needed().filter(c => !mine.some(x => x.course.id === c.id) && (c.type !== '전공필수' || got < degree().left.req)), cond = { ...s.cond, must: [], lock: [] };
    if (!left.length) { hints = []; missed = []; return; }
    const run = force => P.solve({ courses: widen(left, s.cond.open), ...split(left), cap: Infinity, cond, target: s.limit, limit: s.limit, fixed: mine, keep: hints.map(x => x.id), force });
    const r = run(s.swap);
    hints = r.plans[0].picks.filter(x => !mine.some(m => m.id === x.id)).map(x => sections.get(x.id));
    missed = r.problems;
  }

  /* 말한 조건으로 전체를 짜서 하나씩 넣기 */
  function build(cond = s.cond) {
    const f = fixed().map(x => x.course.id); if (f.length) cond = { ...cond, lock: [...new Set([...cond.lock, ...f])], ban: cond.ban.filter(id => !f.includes(id)) };
    const wanted = [...cond.must, ...cond.lock], extra = others.filter(c => wanted.includes(c.id));
    return K.auto({ solve: P.solve, tip: { ...advice(cond.again), open: widen(advice(cond.again).open, cond.open || []), needed: widen(advice(cond.again).needed, cond.open || []) }, cond, grade: s.grade, done: s.result?.done || null, need: needed().filter(last).map(c => c.id), extra, target: Math.min(cond.target || rule.base, s.limit), limit: s.limit, keep: [...s.picks, ...hints.map(x => x.id)] });
  }
  const wait = ms => new Promise(r => setTimeout(r, M.still() ? 0 : ms));
  async function fill(next, from) {
    const my = ++turn, before = picked().filter(x => !waiting.has(x.id)), shape = hints.map(x => x.id);
    const want = next.map(x => sections.get(x.id)), same = id => want.some(x => x.id === id);
    waiting.clear();
    const places = new Map(before.filter(x => !same(x.id)).map(x => [x.course.id, blocks(x.id).map(b => b.getBoundingClientRect())]));
    before.filter(x => !want.some(w => w.course.id === x.course.id)).forEach(x => blocks(x.id).forEach(M.vanish));
    const come = want.filter(x => !before.some(b => b.id === x.id)), moved = come.filter(x => places.has(x.course.id));
    const added = come.filter(x => !moved.includes(x)).sort((a, b) => shape.includes(b.id) - shape.includes(a.id));
    moved.forEach(x => tone(x.course));
    s.picks = want.map(x => x.id); added.forEach(x => waiting.add(x.id));
    save(); drawGrid(); drawList();
    moved.forEach(x => land(x.id, places.get(x.course.id)));
    if (moved.length || places.size) await wait(320);
    for (const x of added) {
      if (my !== turn) return;
      const els = blocks(x.id), start = shape.includes(x.id) ? null : from;
      els.forEach((el, i) => setTimeout(() => M.plop(el, start), M.still() ? 0 : i * 70));
      await wait(start ? 330 : 190);
      if (my !== turn) return;
      waiting.delete(x.id); // 숫자는 블록이 들어갈 때마다 올라감
      els.forEach(el => { if (M.still()) el.classList.remove('flying'); });
      count();
    }
    if (my === turn) drawList();
  }
  function count() {
    // 성적이 없으면 졸업 기준과 견줄 수 없으니 이번에 담은 만큼만 보여줌
    const bare = !s.result; $('goal').classList.toggle('bare', bare); $('more').hidden = !bare || program.track;
    const mix = (el, was, add) => { el.querySelector('.mix').innerHTML = bare ? '' : `<span class="was">들은 ${was}</span><span class="new">이번 ${add ? '+' : ''}${add}</span>`; };
    const core = coreNow(picked().filter(x => !waiting.has(x.id))), cell = $('goal').querySelector('[data-k=core]'); cell.hidden = !core; $('goal').classList.toggle('four', !!core);
    if (core) { M.roll(cell.querySelector('b'), core.got); cell.querySelector('strong span').textContent = bare ? '개 영역' : `/ ${core.need}영역`; const [x, y] = cell.querySelectorAll('i span'); x.style.width = core.was / core.need * 100 + '%'; y.style.width = (core.got - core.was) / core.need * 100 + '%'; mix(cell, core.was, core.got - core.was); }
    const now = picked().filter(x => !waiting.has(x.id)).map(x => x.course), free = now.filter(c => c.free).reduce((a, c) => a + c.credit, 0), g = degree(), box = k => $('goal').querySelector(`[data-k=${k}]`);
    const bar = (k, a, b, all) => { const [x, y] = box(k).querySelectorAll('i span'), base = Math.min(100, a / all * 100); x.style.width = base + '%'; y.style.width = Math.min(100 - base, b / all * 100) + '%'; };
    M.roll($('sum'), total()); $('max').textContent = s.limit; bar('sum', 0, total(), s.limit); $('minitext').textContent = `${total()} / ${s.limit}학점`; $('extra').textContent = free ? ` 외 ${free}학점` : '';
    for (const [k, name] of [['req', '전공필수'], ['elect', '전공선택']]) {
      box(k).hidden = program.track; if (program.track) continue;
      const add = now.filter(c => c.type === name && !(s.result && s.cond.again.includes(c.id))).reduce((a, c) => a + c.credit, 0);
      box(k).querySelector('em').textContent = bare ? '' : '졸업까지 '; M.roll(box(k).querySelector('b'), g.got[k] + add); box(k).querySelector('strong span').textContent = bare ? '학점' : `/ ${g.goal[k]}`; bar(k, g.got[k], add, g.goal[k]); mix(box(k), g.got[k], add);
    }
  }

  /* 대화 */
  const EXAMPLES = ['금요일은 쉬고 싶어', '오전 수업은 빼줘', '주 3일만 갈래', '온라인 교양 하나 넣어줘', '알아서 짜줘'];
  // 시간표 자료에는 과제·시험 비율이 없고, 팀플은 PBL 강의 표시로만 짐작할 수 있음
  // 조건이 쌓여도 대화 자리를 뺏지 않게 한 줄만 보여주고, 나머지는 '+3'을 눌러 펼침. 방금 말한 조건이 앞에 옴
  const heardAt = new Map(); let heardNo = 0;
  const lately = list => { const keys = new Set(list.map(c => c.label)); for (const k of heardAt.keys()) if (!keys.has(k)) heardAt.delete(k); list.forEach(c => heardAt.has(c.label) || heardAt.set(c.label, ++heardNo)); return [...list].sort((a, b) => heardAt.get(b.label) - heardAt.get(a.label)); };
  function fitConds() {
    const box = $('conds'), more = $('condmore'), all = [...box.children]; if (!box.offsetParent) return;
    const open = $('condbox').classList.contains('open'); $('condbox').classList.remove('open', 'over');
    const over = () => all.filter(b => b.offsetTop > all[0].offsetTop + 4).length;
    let n = over(); if (n) { $('condbox').classList.add('over'); n = over(); }
    more.hidden = !n; more.textContent = open && n ? '접기' : `+${n}`; more.setAttribute('aria-expanded', !!(open && n)); more.setAttribute('aria-label', open && n ? '조건 접기' : `조건 ${n}개 더 보기`);
    $('condbox').classList.toggle('open', !!(open && n));
  }
  const idle = c => /^(work|exam)$/.test(c.key);
  const byId = id => (sections.get(id) || {}).course || courses.find(c => c.id === id) || others.find(c => c.id === id);
  const names = list => list.map(x => x.name).join(', ');
  const pickOne = m => m.acts?.some(a => a.do.startsWith('choose:')); // 하나를 골라야 하는 중이면 다른 버튼은 숨김
  // 요청끼리 부딪힐 때: 이유 한 줄과 고를 카드만 크게 보여줌
  const versus = m => { const c = m.acts[0].card; return `<div class="it versus"><p class="stop">하나를 포기해야 해요</p><p class="why">${esc(c.why)}</p><div class="acts pick">${m.acts.map((a, i) => `<button type="button" data-act="${esc(a.do)}"><i aria-hidden="true">${i + 1}</i><span><b>${esc(a.label)}</b>${a.sub ? `<small>${esc(a.sub)}</small>` : ''}</span></button>`).join('')}</div></div>`; };
  const pending = () => { const m = s.log.at(-1); return m && !m.me && pickOne(m) && s.choice ? s.choice : null; };
  // 고르는 동안 시간표에서도 부딪힌 과목만 남기고 흐리게. 넣으려던 과목은 그 시간에 빨간 점선으로 겹쳐 보여줌
  function markGrid(jump) {
    const c = pending(), grid = $('grid'); grid.querySelectorAll('.want').forEach(e => e.remove()); grid.querySelectorAll('.fight').forEach(e => e.classList.remove('fight')); grid.classList.toggle('deciding', !!c); $('talk').classList.toggle('choosing', !!c); if (!c) return;
    const { want, hold } = c[0].mark; grid.querySelectorAll('[data-drop]').forEach(e => { const x = sections.get(e.dataset.drop); if (x && [...want, ...hold].some(id => id === x.id || id === x.course.id)) e.classList.add('fight'); });
    want.map(id => sections.get(id)).filter(x => x && !s.picks.includes(x.id)).forEach(x => x.times.forEach(t => {
      const col = grid.querySelectorAll('.col')[t.day], met = picked().some(y => y.times.some(u => u.day === t.day && u.from < t.to && t.from < u.to));
      col?.insertAdjacentHTML('beforeend', `<div class="want ${met ? 'half' : ''}" style="${place(t)}"><b>${esc(x.course.name)}</b></div>`);
      if (met) col?.querySelectorAll('.block').forEach(e => { const y = sections.get(e.dataset.drop); if (y?.times.some(u => u.day === t.day && u.from < t.to && t.from < u.to)) e.classList.add('split'); });
    }));
    const first = grid.querySelector('.want.half, .fight, .want'); if (jump && first && innerWidth < 1000) scrollBy({ top: first.getBoundingClientRect().top - 150, behavior: M.still() ? 'auto' : 'smooth' });
  }
  // 버튼 대신 '통신이론 넣기', '창업과기업가정신 포기할게', '1번'처럼 말해도 고른 것으로 봄
  function picksOne(text) {
    const c = pending(), t = key(text); if (!c || !t) return -1;
    const nth = t.match(/^(?:([1-3])번|(첫|두|세)번째)/); if (nth) { const i = nth[1] ? +nth[1] - 1 : '첫두세'.indexOf(nth[2]); return c[i] ? i : -1; }
    const same = c.findIndex(o => t === key(o.label)); if (same >= 0) return same;
    const quit = n => new RegExp(key(n).replace(/[^가-힣a-z0-9]/g, '.') + '.{0,3}(포기|빼|뺄|안들|안넣|말고|버리)').test(t);
    const out = c.findIndex(o => o.out.some(quit)); if (out >= 0) return out;
    return c.findIndex(o => o.keep.some(n => t.includes(key(n)) && t.length - key(n).length <= 7 && /^$|넣|남|지키|지킬|듣|들을|할|로|선택/.test(t.replace(key(n), ''))));
  }
  function drawTalk() {
    $('conds').innerHTML = lately(P.describe(s.cond, byId)).map(c => `<button type="button" data-cond="${esc(c.key)}" class="${idle(c) ? 'idle' : ''}" aria-label="${esc(c.label)} 조건 지우기">${esc(c.label)}<span aria-hidden="true">×</span></button>`).join(''); fitConds();
    const g = degree(), req = hints.map(x => x.course).filter(c => c.type === '전공필수'), out = [], all = hints.length ? `<button type="button" class="btn" data-all>필수 ${hints.length > 1 ? `${hints.length}과목 모두` : '과목'} 담기</button>` : '';
    if (hints.length) out.push(`이번 학기 필수 ${hints.length}과목을 점선으로 잡아뒀어요.`);
    if (req.length) out.push(req.some(last) ? '이번 학기에 들어야 졸업 기준을 채울 수 있어요.' : `졸업까지 전공필수 ${g.left.req}학점이 ${s.result ? '남았고' : '필요하고'}, 이번에 다 듣지 않아도 괜찮아요.`);
    else if (!program.track && !g.left.req) out.push('졸업에 필요한 전공필수는 다 채웠어요.');
    const wait1 = common().filter(c => !c.batch); if (wait1.length) out.push('학교가 일괄신청한 과목은 배정된 분반부터 알려주세요. 그 시간을 피해서 짜드릴게요.');
    if (missed.length) out.push(`${josa(names(missed.map(m => m.course)), '은', '는')} 시간이나 조건이 맞지 않아 뺐어요.`);
    const redo = !s.asked && !s.log.length ? againActs() : [], again = redo.length ? `<h3 class="ask">다시 듣고 싶은 과목이 있나요?</h3><div class="acts redo">${[...redo, { do: 'again:no', label: '없어요' }].map(a => `<button type="button" data-act="${esc(a.do)}">${esc(a.label)}</button>`).join('')}</div>` : '';
    const tries = `<div class="tries">${(s.picks.length ? ['나머지는 교양으로 채워줘', ...EXAMPLES.slice(0, -1)] : EXAMPLES).map(t => `<button type="button" data-try="${t}">${t}</button>`).join('')}</div>`;
    $('log').innerHTML = s.log.length ? s.log.map((m, i) => { const end = i === s.log.length - 1; return m.me ? `<p class="${m.voice ? 'heard' : 'me'}">${m.voice ? '들은 말: ' : ''}${esc(m.text)}</p>`
      : end && pickOne(m) && m.acts[0].card ? versus(m) : `<div class="it"><p>${esc(m.text)}</p>${m.lines?.length ? `<ul>${m.lines.map(l => `<li class="${/못 |부딪|확인해|겹쳐|빼면|다른 학기/.test(l) ? 'warn' : ''}">${esc(l)}</li>`).join('')}</ul>` : ''}${end && m.acts?.length ? `<div class="acts ${pickOne(m) ? 'pick' : ''}">${m.acts.map(a => `<button type="button" data-act="${esc(a.do)}">${esc(a.label)}</button>`).join('')}</div>` : ''}${end && !s.built && !pickOne(m) ? tries : ''}</div>`; }).join('')
      : `<div class="it hello"><h2>어떤 시간표를 원하세요?</h2><p>${esc(out.join(' ') || '아래처럼 편하게 말하면 바로 짜드려요.')}</p>${wait1.length ? '<button type="button" class="btn" data-batch>배정된 분반 넣기</button> ' : ''}${all}${again}<h3>이렇게 말해보세요</h3>${tries}</div>`;
    $('log').scrollTop = s.log.length ? $('log').scrollHeight : 0;
    drawIdeas(); const m = s.log.at(-1); if (m && !m.seen) unfold = false; markGrid(!!m && !m.seen); if (m) m.seen = true; drawFold();
  }
  const push = m => { s.log = [...s.log, m].slice(-30); save(); drawTalk(); };
  const speak = (text, acts, lines) => push({ text, acts, lines }), told = (text, voice) => push({ me: true, text, voice });

  /* 추천: 조건을 하나씩 바꿔 실제로 짜보고, 되는 것만 보여줌 */
  let ideas = [], ideaKey = '', ideaTimer = 0;
  const same = (a, b) => [...a].sort().join() === [...b].sort().join();
  const thumbnail = (list, base) => { const end = Math.max(1080, ...list.flatMap(x => x.times.map(t => t.to))) - OPEN; return `<span class="thumb" aria-hidden="true">${list.map((x, i) => x.times.map(t => `<i ${base?.includes(x.id) ? 'class="was"' : ''} style="left:${t.day * 20}%;top:${(t.from - OPEN) / end * 100}%;height:${(t.to - t.from) / end * 100}%;background:${TINT[tones.get(x.course.id) ?? i % 8]}"></i>`).join('')).join('')}</span>`; };
  const look = ids => ids.map(id => sections.get(id)).filter(x => x.times.length).map(x => x.course.id + x.times.map(t => `${t.day}/${t.from}`)).sort().join(); // 화면에 보이는 모습. 분반만 다르고 시간이 같으면 같은 시간표로 봄
  function findIdeas() {
    const cur = picked(), c = s.cond, sum = creditOf(cur), out = [], seen = [s.picks], used = [0, 1, 2, 3, 4].filter(d => cur.some(x => x.times.some(t => t.day === d))), web = cur.filter(x => x.online && x.course.type === '교양').length;
    const hold = [...c.must, ...c.lock, ...needed().map(n => n.id)].filter(id => cur.some(x => x.course.id === id)); // 필수와 직접 고른 과목은 그대로 있어야 함
    const go = (name, title, change, fine = () => true) => {
      const cond = { ...P.clone(c), ...change };
      // 일괄신청 과목은 옮길 수 없으니, 새로 권하는 요일이나 시간에 걸리면 권하지 않음
      const only = { ...P.blank(), off: cond.off.filter(d => !c.off.includes(d)), start: cond.start === c.start ? null : cond.start, end: cond.end === c.end ? null : cond.end, lunch: cond.lunch && !c.lunch };
      if (fixed().some(x => P.blocked(x, { ...x.course, batch: false }, only, true))) return false;
      const p = build(cond).plans.find(p => !seen.some(k => same(k, p.picks.map(x => x.id))) && p.credits >= sum - 2 && hold.every(id => p.picks.some(x => x.course.id === id)) && p.picks.every(x => !P.blocked(x, x.course, cond, true)) && fine(p.picks));
      if (p) { const ids = pin(p.picks.map(x => x.id)); if (seen.some(k => same(k, ids)) || (!/온라인/.test(name) && look(ids) === look(s.picks))) return false; const hosts = p.picks.filter(x => x.host); seen.push(ids); cond.open = cond.open.filter(id => id === '*' || c.open.includes(id) || hosts.some(x => x.course.id === id)); out.push({ name, title: typeof title === 'function' ? title(hosts) : title, cond, ids }); } return !!p;
    };
    const rest = s.limit - sum, more = rest > 1 ? K.fill({ tip: advice(), picks: cur, cond: c, gap: rest, meet: P.meet, blocked: P.blocked, lean: P.lean }) : [], top = [];
    if (more.length) { const ids = [...s.picks, ...more.map(x => x.id)]; seen.push(ids); top.push({ name: '교양을 더한', title: `남은 ${rest}학점을 교양으로 채우면 어때요?`, ids, cond: { ...P.clone(c), target: sum + creditOf(more), lib: cur.filter(x => x.course.type === '교양').length + more.length } }); }
    const load = d => cur.flatMap(x => x.times).filter(t => t.day === d).reduce((a, t) => a + t.to - t.from, 0), order = [...used].sort((a, b) => load(a) - load(b)), swap = c.off.length === 1;
    const free = order.filter(d => go(`${DAYS[d]}요일 공강`, swap ? `${DAYS[c.off[0]]}요일 말고 ${DAYS[d]}요일 공강은 어때요?` : `${DAYS[d]}요일${c.off.length ? '도' : ''} 공강은 어때요?`, { off: swap ? [d] : [...c.off, d] })), offs = out.splice(0);
    if (c.online !== 0 && web < 3) go('온라인 교양', web ? '온라인 교양을 더 들으면 어때요?' : '온라인 교양을 넣으면 어때요?', { online: web + 1 }, l => l.filter(x => x.online && x.course.type === '교양').length > web);
    if (used.length > 2 && !free.length) go(`주 ${used.length - 1}일`, `주 ${used.length - 1}일만 가면 어때요?`, { days: used.length - 1 }, l => 5 - freeDays(l).length < used.length);
    if (!c.start && cur.some(x => x.times.some(t => t.from < 600))) go('10시 이후 시작', '10시 이후에 시작하면 어때요?', { start: 600 });
    if (!c.lunch) go('점심시간 비움', '점심시간을 비우면 어때요?', { lunch: true });
    const etc = out.splice(0);
    // 우리 학과 분반으로는 안 되고, 학수번호가 같은 다른 학과 분반을 쓰면 되는 시간표
    const lack = needed().filter(n => n.alts && !c.ban.includes(n.id) && !cur.some(x => x.course.id === n.id)), swaps = [...cur.map(x => x.course), ...lack].filter(o => o.alts).map(o => o.id), via = tail => hosts => `${josa(hosts[0].course.name, '을', '를')} ${hosts[0].host}에서 들으면 ${tail}`;
    if (swaps.length && !c.open.includes('*')) {
      const wide = { open: [...new Set([...c.open, ...swaps])] }, fresh = l => l.some(x => x.host && !cur.some(y => y.id === x.id));
      lack.some(n => go('다른 학과 분반', via('시간표에 넣을 수 있어요'), wide, l => fresh(l) && l.some(x => x.course.id === n.id && x.host)))
        || order.filter(d => !free.includes(d)).some(d => go('다른 학과 분반', via(`${DAYS[d]}요일도 쉬어요`), { ...wide, off: [...c.off, d] }, fresh))
        || (!c.start && !etc.some(e => e.cond.start) && cur.some(x => x.times.some(t => t.from < 600)) && go('다른 학과 분반', via('10시 이후에 시작해요'), { ...wide, start: 600 }, fresh))
        || (!c.lunch && !etc.some(e => e.cond.lunch) && go('다른 학과 분반', via('점심시간이 비어요'), { ...wide, lunch: true }, fresh));
    }
    const alt = out.splice(0); go('다른 과목', '과목을 바꿔보면 어때요?', {}, l => l.filter(x => !cur.some(y => y.course.id === x.course.id)).length > 1);
    return [...top, ...alt, ...offs.slice(0, 1), ...etc.slice(0, 1), ...offs.slice(1, 2), ...out, ...etc.slice(1), ...offs.slice(2)].slice(0, 4);
  }
  // 휴대폰에서는 시간표를 짠 뒤 결과 한 줄과 꼭 알아야 할 말만 남기고, 조건과 추천은 접어 시간표를 가리지 않게 함
  let unfold = false;
  function drawFold() {
    const m = s.log.at(-1), can = !!(s.built && s.picks.length && !trial && m && !m.me && !pending() && m.lines?.some(l => /^\d+학점( ·|에서)/.test(l)));
    $('talk').classList.toggle('folded', can && !unfold); $('fold').hidden = !can; $('fold').classList.toggle('open', unfold); $('fold').setAttribute('aria-expanded', unfold);
    $('fold').textContent = unfold ? '접기' : $('ideas').classList.contains('old') ? '다른 시간표 찾는 중' : ideas.length ? `다른 시간표 ${ideas.length}개 보기` : '자세히 보기';
  }
  // 지금 시간표에서 달라지는 과목만 짧게
  function change(ids, base) {
    const a = base.map(id => sections.get(id)).filter(Boolean), b = ids.map(id => sections.get(id)), plus = b.filter(x => !a.some(y => y.course.id === x.course.id)), minus = a.filter(x => !b.some(y => y.course.id === x.course.id)), move = b.filter(x => a.some(y => y.course.id === x.course.id && y.id !== x.id)), short = l => names(l.slice(0, 2).map(x => x.course)) + (l.length > 2 ? ` 외 ${l.length - 2}` : '');
    return [move.length && `${short(move)} 시간 변경`, plus.length && `${short(plus)} 추가`, minus.length && `${short(minus)} 빠짐`].filter(Boolean).join(' · ');
  }
  function drawIdeas() {
    const k = JSON.stringify([s.picks, s.cond, s.limit, s.built]);
    if (!trial && k !== ideaKey) {
      ideaKey = k; clearTimeout(ideaTimer); if (!s.built || !s.picks.length) ideas = [];
      else { $('ideas').classList.add('old'); ideaTimer = setTimeout(() => { if (trial || view !== 'timetable') return void (ideaKey = ''); ideas = findIdeas(); showIdeas(true); }, M.still() ? 0 : 1100); return; }
    }
    showIdeas();
  }
  const openIdeas = on => { $('ideas').classList.toggle('open', on); $('ideahead').querySelector('[data-more]')?.setAttribute('aria-expanded', on); };
  function showIdeas(fresh) {
    const base = trial?.base.picks || s.picks; document.querySelectorAll('#grid [data-drop],#float [data-drop]').forEach(el => el.classList.toggle('was', !!trial && base.includes(el.dataset.drop)));
    $('ideas').classList.remove('old'); $('ideas').hidden = !ideas.length; $('ideas').classList.toggle('on', !!trial); drawFold(); if (!ideas.length) return;
    $('ideahead').innerHTML = trial ? `<h2>${esc(ideas[trial.i].name)} 시간표</h2><button type="button" class="soft" data-back>원래대로</button><button type="button" class="btn" data-ok>이걸로 할게요</button>` : `<button type="button" class="more" data-more>다른 시간표 ${ideas.length}개 추천</button>`; openIdeas(!!trial || $('ideas').classList.contains('open'));
    $('cards').innerHTML = ideas.map((x, i) => { const list = x.ids.map(id => sections.get(id)); return `<button type="button" class="idea ${fresh ? 'pop' : ''}" style="--i:${i};--r:0deg" data-idea="${i}" title="${esc(about(list, !/온라인/.test(x.name)))}" aria-pressed="${trial?.i === i}">${thumbnail(list, base)}<span><b>${esc(x.title)}</b>${esc(change(x.ids, base) || about(list))}</span></button>`; }).join('');
    if (fresh) $('log').scrollTop = $('log').scrollHeight;
  }
  function tryIdea(i, from) {
    if (trial?.i === i) return; const x = ideas[i], base = trial?.base || shot();
    trial = { i, base }; s.cond = P.clone(x.cond); s.swap = {}; fill(x.ids.map(id => sections.get(id)), from); drawTalk();
    if (innerWidth < 1000) scrollTo({ top: 0, behavior: M.still() ? 'auto' : 'smooth' });
  }
  function endTrial(keep) {
    const { base, i } = trial, x = ideas[i], now = s.picks; trial = null;
    if (keep) { s.picks = now; return speak(`${x.name} 시간표로 바꿨어요.`, [], [about(picked())]); }
    s.cond = base.cond; s.swap = base.swap; fill(base.picks.map(id => sections.get(id)), null); drawTalk();
  }

  /* 저장함: 마음에 드는 시간표를 모아두고 다시 엶 */
  const who = () => `${s.year}/${s.dept}`, mineOf = () => s.saved.filter(x => x.who === who() && x.picks.some(id => sections.has(id))), stored = () => mineOf().find(x => same(x.picks, s.picks));
  function store() {
    if (!s.picks.length) return '아직 시간표가 비어 있어요. 먼저 과목을 담아주세요.';
    if (stored()) return `이미 ‘${stored().name}’ 이름으로 저장했어요.`;
    const words = P.describe(s.cond, byId).filter(x => /^(off|days|start|end|lunch|prefer|online|busy)/.test(x.key) && x.key !== 'online' || (x.key === 'online' && s.cond.online)).map(x => x.label).slice(0, 2).join(', ') || '내 시간표';
    let name = words, n = 2; while (mineOf().some(x => x.name === name)) name = `${words} ${n++}`;
    s.saved = [{ id: Date.now().toString(36), who: who(), name, picks: [...s.picks], cond: P.clone(s.cond), built: s.built }, ...s.saved]; save(); drawStore(); drawKeep();
    return `‘${name}’ 이름으로 저장했어요.`;
  }
  function drawStore() { const on = !!stored(), n = mineOf().length; $('store').classList.toggle('on', on); $('store').querySelector('span').textContent = on ? '저장됨' : '저장하기'; $('count').textContent = n || ''; if (tab === 'keep') drawKeep(); }
  function drawKeep() {
    const list = mineOf();
    $('keep').innerHTML = list.length ? list.map(x => { const l = x.picks.map(id => sections.get(id)).filter(Boolean), on = same(x.picks, s.picks); return `<div class="saved ${on ? 'on' : ''}" data-id="${x.id}"><button type="button" data-open aria-label="${esc(x.name)} 열기">${thumbnail(l)}</button><div><input value="${esc(x.name)}" maxlength="30" aria-label="시간표 이름"><p>${esc(about(l))}</p><div><button type="button" class="soft" data-open ${on ? 'disabled' : ''}>${on ? '보는 중' : '열기'}</button><button type="button" class="link" data-del>지우기</button></div></div></div>`; }).join('')
      : '<div class="none"><b>저장한 시간표가 없어요</b>마음에 드는 시간표가 나오면 저장하기를 누르세요. 여러 개를 모아두고 비교할 수 있어요.</div>';
  }

  /* 1학년 일괄신청: 학교가 넣어준 분반을 고르면 시간표에 고정하고 나머지를 그 시간에 맞춤 */
  const common = () => s.grade === 1 && s.dept && !s.batch.off ? courses.filter(c => c.common && (c.batch || advice().needed.includes(c))) : [];
  function openBatch() {
    const box = $('card'), list = common(), more = courses.filter(c => !list.includes(c) && !c.solo && (c.batch || advice().needed.includes(c)));
    const item = c => `<div class="lot"><b>${esc(c.name)}</b><div>${(c.all || c.sections).map(x => { const on = s.batch.ids[c.id] === x.id, hit = !on && fixed().find(y => y.course !== c && P.meet(x, y)); return `<button type="button" data-lot="${x.id}" aria-pressed="${on}" ${hit ? 'disabled' : ''}><b>${x.no}분반</b><span>${esc(hit ? `${hit.course.name} 시간과 겹침` : [slot(x), x.prof].filter(Boolean).join(' · '))}</span></button>`; }).join('')}</div></div>`;
    const at = box.open && box.classList.contains('lots') ? box.scrollTop : 0, wide = box.querySelector('details')?.open;
    box.innerHTML = `<header><div><h2 id="cardname">일괄신청 과목</h2><p>학교가 넣어준 분반을 고르세요. 그 시간은 비워두고 나머지를 짜드려요.</p></div><button type="button" data-close aria-label="닫기">×</button></header>
      ${s.batch.off ? '<p class="note">복학생과 재입학생은 일괄신청이 되지 않아서 직접 신청해야 해요. 수강신청 도우미에서도 함께 챙겨드려요.</p>' : list.map(item).join('') || '<p class="note">이번 학기에 일괄신청되는 과목이 없어요.</p>'}
      ${!s.batch.off && more.length ? `<details ${wide || more.some(c => c.batch) ? 'open' : ''}><summary>다른 과목도 일괄신청됐다면</summary><p class="note">학과에 따라 더 넣어주기도 해요. 학교 안내에 있는 과목만 고르세요.</p>${more.map(item).join('')}</details>` : ''}
      <label class="lotoff"><input type="checkbox" id="lotoff" ${s.batch.off ? 'checked' : ''}>복학생·재입학생이라 직접 신청해요</label><button type="button" class="btn" data-close>${fixed().length ? `${fixed().length}과목 반영하기` : '닫기'}</button>`;
    box.className = 'card core lots'; box.style.cssText = ''; if (!box.open) box.showModal(); box.scrollTop = at;
  }
  function setLot(id, off = s.batch.off) {
    const c = id && sections.get(id).course, ids = { ...s.batch.ids }, was = [...s.picks], old = c && ids[c.id]; if (c) { if (old === id) delete ids[c.id]; else ids[c.id] = id; }
    turn++; waiting.clear(); trial = null; s.batch = { ids: off ? {} : ids, off }; load();
    s.picks = s.picks.filter(p => sections.has(p) && p !== old); if (s.batch.ids[c?.id]) { for (const k of ['ban', 'again']) s.cond[k] = s.cond[k].filter(y => y !== c.id); }
    save(); const lost = was.map(p => sections.get(p)).filter(x => x && x.course.id !== c?.id && !s.picks.includes(x.id));
    if (view === 'live') assist(); else drawWork(); openBatch(); if (lost.length) toast(`시간이 겹쳐서 ${josa(names(lost.map(x => x.course)), '은', '는')} 뺐어요.`);
  }
  let after = ''; // 분반을 고른 다음 이어서 할 말
  $('card').addEventListener('close', () => { const t = after; after = ''; if (t && view === 'timetable' && fixed().length) carryOn(t); });
  // '대학영어 6분반으로 배정됐어'처럼 말해도 반영함. 대답이 없으면 null
  // 시간표 조건은 아니지만 자주 하는 말. 배열을 돌려주면 그대로 대답함
  const past = [], mark = (from = trial?.base || s) => { const x = JSON.stringify({ picks: from.picks, cond: from.cond, built: from.built }); if (past.at(-1) !== x) past.push(x); if (past.length > 30) past.shift(); };
  function chat(text) {
    const t = text.replace(/[\s?.!~,ㅋㅎㅠㅜ]/g, ''), say = (...list) => list.map(x => ({ label: x, do: `say:${x}` }));
    if (/^(방금(거|것|한거)?|아까거|이거|그거)?(취소|되돌려|돌려놔|되돌리기|무르기|물러)(해|해줘|줘|할래|해주세요|주세요)?$|^(원래|이전|아까|전)(으?로|대로|시간표로|걸로)(해|해줘|돌려줘|돌려놔|되돌려줘|바꿔줘)?$/.test(t)) {
      const cur = JSON.stringify({ picks: s.picks, cond: s.cond, built: s.built }); let was; while ((was = past.pop()) === cur);
      if (!was) return ['되돌릴 내용이 없어요.', []];
      trial = null; turn++; waiting.clear(); s.choice = null; Object.assign(s, JSON.parse(was)); save(); drawWork(); return ['바로 전으로 되돌렸어요.', [], [s.picks.length ? `지금 ${creditOf(picked())}학점이에요.` : '시간표가 비어 있어요.']];
    }
    if (/^(고마워|감사|땡큐|ㄳ|수고|좋아|좋네|오케이|ㅇㅋ|완벽|굿)(요|해|해요|합니다|했어|어)?$/.test(t)) return ['좋아요. 더 바꾸고 싶은 게 있으면 말해주세요.', s.picks.length ? say('시간표 저장해줘') : []];
    if (/^(안녕|하이|ㅎㅇ|안뇽)(하세요|하십니까)?$|^(뭐|뭘|무엇을|어떤거|무슨말)(를|을)?(할수있|해줄수있|할줄알|하면|말하면|말해야|물어볼수)\S*$|^(도움말|사용법|어떻게(써|해|쓰는거야|하는거야))$/.test(t)) return ['원하는 시간표를 말하면 바로 짜드려요. 이렇게 말해보세요.', !s.picks.length ? [] : say('들어야 하는 거 다 넣어줘', '알아서 짜줘', '금요일은 쉬고 싶어', '오후 위주로 짜줘', '온라인 교양 하나 넣어줘')];
    if (/^(과목|수업|강의|아무거나)?(하나|한개|한과목)만?(빼|줄여|지워|없애)(줘|주세요|고싶어|봐)?$|^전공(과목)?(을|좀)?(하나)?(만)?줄여(줘|주세요|봐)?$/.test(t)) {
      const need = needed(), list = picked().filter(x => !x.course.batch && (!t.startsWith('전공') || x.course.type.startsWith('전공'))).sort((a, b) => need.includes(a.course) - need.includes(b.course)).slice(0, 6);
      return list.length ? ['어떤 과목을 뺄까요?', list.map(x => ({ label: x.course.name, do: `say:${x.course.name} 빼줘` }))] : ['뺄 수 있는 과목이 없어요.', []];
    }
    if (/^(제일|좀|더)?(쉬운|안어려운|학점잘주는|점수잘주는|꿀빠는)(거|걸|것|과목|교양|수업|강의|걸로|거로)(으로|로|만|을|를)?(하나)?(넣어|담아|짜|골라|추천해|해)?(줘|주세요)?$/.test(t)) return ['난이도나 학점을 잘 주는지는 아직 자료가 없어요. 대신 부담을 줄이는 방법은 있어요.', say('팀플 없는 걸로 짜줘', '학점 줄여줘', '온라인 교양 하나 넣어줘')];
    if (/^(이거|이건|지금거|이시간표)?(가|는|은)?(좀|너무|다)?(마음에안들어|맘에안들어|별로야?|별로다|별론데|구려|싫어)(요|서)?$|^(다른|딴)(거|걸|것|걸로|거로|시간표|시간표로|조합|버전)(으로|로|를|을|도)?(바꿔|보여|찾아|추천해|해|짜|줘)?(줘|주세요|봐|없어)?$/.test(t)) {
      if (!s.built || !s.picks.length) return '알아서 짜줘';
      if (!ideas.length || $('ideas').classList.contains('old')) { clearTimeout(ideaTimer); ideas = findIdeas(); showIdeas(true); }
      if (ideas.length) { setTimeout(() => openIdeas(true)); return [`지금 조건에서 조금씩 다른 시간표 ${ideas.length}개를 찾았어요. 눌러서 비교해보세요.`, []]; }
      return ['지금 조건으로는 다른 시간표가 없어요. 조건을 하나 바꿔볼까요?', say('오후 위주로 짜줘', '금요일은 쉬고 싶어', '학점 줄여줘')];
    }
    return null;
  }
  const lotSay = text => chat(text) || lotTalk(text);
  function lotTalk(text) {
    if (!/일괄|배정/.test(text)) return null;
    // '배정된 분반 넣고 나머지 들어야 할 것들 넣어줘': 분반을 이미 골랐으면 뒷말을 그대로 하고, 아니면 고른 다음 이어서 함
    const rest = text.replace(/^.*?(배정|일괄)[^,.]*?(넣|담|채우|두|하|놓|고정하|유지하|반영하)고\s*/, '').trim();
    if (rest !== text.trim() && rest.length > 1 && !/\d\s*분반/.test(text)) { if (fixed().length || !common().some(c => !c.batch)) return rest; after = rest; openBatch(); return ['배정된 분반부터 골라주세요.', [], ['고르고 나면 나머지는 이어서 넣어드릴게요.']]; }
    if (s.grade !== 1) return null;
    const list = courses.filter(c => c.common || advice().needed.includes(c)), got = window.Live.read(text, list.map(c => c.name)).filter(x => x.name && x.no), done = [], bad = [];
    for (const g of got) { const c = list.find(c => c.name === g.name), x = (c.all || c.sections).find(x => x.no === g.no), hit = x && fixed().find(y => y.course.id !== c.id && P.meet(x, y)); if (!x || hit) bad.push(`${c.name} ${g.no}분반`); else { if (s.batch.ids[c.id] !== x.id) { setLot(x.id); $('card').close(); } done.push(`${c.name} ${g.no}분반`); } }
    if (!got.length) { openBatch(); return ['배정된 분반을 골라주세요.']; }
    return [done.length ? `${josa(done.join(', '), '을', '를')} 일괄신청으로 넣었어요. 이 시간은 비워두고 짤게요.` : '넣지 못했어요.', [{ do: 'batch', label: '일괄신청 과목 보기' }], bad.length ? [`${josa(bad.join(', '), '은', '는')} 못 넣었어요. 분반 번호를 확인해 주세요.`] : []];
  }

  /* 과목 카드: 담은 과목을 누르면 정보를 보고 분반을 바꾸거나 뺌 */
  function openCard(id, at) {
    const x = sections.get(id), c = x.course, box = $('card'), rows = [['시간', slot(x)], ['개설 학과', x.host], ['강의실', x.room], ['교수', x.prof], ['학수번호', `${c.code}-${String(x.no).padStart(3, '0')}`], ['수강 대상', x.note], ['신청', c.batch && '학교가 일괄신청한 과목']].filter(r => r[1]), others = [...c.sections, ...(c.alts || [])].filter(y => y.id !== id);
    box.innerHTML = `<header style="background:${tone(c)}"><div><h2 id="cardname">${esc(c.name)}</h2><p>${c.type} · ${c.credit}학점 · ${x.no}분반${s.cond.again.includes(c.id) ? ' · 재수강' : ''}</p></div><button type="button" data-close aria-label="닫기">×</button></header>
      <dl>${rows.map(r => `<dt>${r[0]}</dt><dd>${esc(r[1])}</dd>`).join('')}</dl>
      ${others.length ? `<h3>다른 분반으로 바꾸기</h3><ul>${others.map(y => { const hit = clash(sections.get(y.id)); return `<li><button type="button" data-swap="${y.id}" ${hit ? 'disabled' : ''}><b>${esc(slot(y))}</b><span>${hit ? `${esc(hit.course.name)} 시간과 겹침` : [y.host, `${y.no}분반`, y.prof].filter(Boolean).map(esc).join(' · ')}</span></button></li>`; }).join('')}</ul>` : ''}
      ${c.batch ? '<button type="button" class="soft fix" data-batch>배정된 분반 고치기</button>' : `<button type="button" class="soft" data-out="${id}">시간표에서 빼기</button>`}`;
    box.className = 'card'; box.style.cssText = ''; box.showModal();
    if (innerWidth > 734) { const w = box.offsetWidth, h = box.offsetHeight; box.style.left = Math.max(16, at.right + 10 + w < innerWidth - 16 ? at.right + 10 : at.left - w - 10) + 'px'; box.style.top = Math.max(16, Math.min(innerHeight - h - 16, at.top)) + 'px'; }
  }

  // 못 넣은 과목을 다른 학과 분반으로는 넣을 수 있는지. 지금 넣은 필수 과목은 모두 남아야 함
  function listOfAlt(id, best) {
    const p = build({ ...P.clone(s.cond), open: [...s.cond.open, id] }).plans[0].picks, x = p.find(x => x.course.id === id), need = new Set(needed().map(c => c.id));
    return x?.host && best.picks.filter(y => need.has(y.course.id) || s.cond.lock.includes(y.course.id)).every(y => p.some(z => z.course.id === y.course.id)) ? x : null;
  }
  // 짠 결과를 말로 설명. 못 넣은 필수 과목은 이유와 타협안을 함께 보여줌
  function report(r, lead) {
    // 옮길 수 없는 일괄신청 과목이 말한 조건에 걸리면 지킨 것처럼 말하지 않음
    const stuck = fixed().map(x => [x, P.blocked(x, { ...x.course, batch: false }, s.cond, true)]).filter(([, by]) => by && by !== '마감');
    if (stuck.length) lead = `${lead} 다만 ${josa(names(stuck.map(([x]) => x.course)), '은', '는')} 학교가 일괄신청한 과목이라 ‘${[...new Set(stuck.map(([, by]) => by))].join(', ')}’에 걸려도 그대로 있어요.`;
    const best = r.plans[0], team = best.picks.filter(x => x.team && s.cond.team === 'avoid'), out = [about(best.picks.map(x => sections.get(x.id)))], acts = [];
    const need = needed().filter(c => !s.cond.ban.includes(c.id)), inn = need.filter(c => best.picks.some(x => x.course.id === c.id));
    const free = best.picks.filter(x => x.course.free), g = degree(), major = inn.filter(c => c.type === '전공필수'), web = best.picks.filter(x => x.online && x.course.type === '교양');
    if (s.cond.online > 0) out.push(web.length ? `온라인 교양: ${names(web.map(x => x.course))}` : '조건에 맞는 온라인 교양을 찾지 못했어요.', ...(web.length && web.length < s.cond.online ? [`온라인 교양은 지금 조건에서 ${web.length}개까지만 들어가요.`] : []), ...(web.length ? webNote(best.picks, web) : []));
    const at = out.length; // 못 넣은 과목은 이 자리에 먼저 보여줌
    if (s.cond.prefer) { // 원하는 시간대가 아닌 수업이 남으면 숨기지 않고 알려줌
      const am = s.cond.prefer === 'am', off = t => (t.from < 720) !== am, left = best.picks.filter(x => x.times.some(off)), stuck = left.filter(x => x.course.sections.every(y => y.times.some(off)));
      if (stuck.length) out.push(`${josa(names(stuck.map(x => x.course)), '은', '는')} ${am ? '오전' : '오후'}에만 듣는 분반이 없어요.`);
    }
    if (major.length) out.push(`전공필수: ${names(major)}`);
    best.picks.filter(x => x.host).forEach(x => out.push(hostNote(x)));
    if (free.length) out.push(`${josa(names(free.map(x => x.course)), '은', '는')} 신청학점에 들어가지 않아요.`);
    const once = (key, text) => !s.log.some(m => !m.me && [m.text, ...(m.lines || [])].join().includes(key)) && out.push(text), lib = best.picks.filter(x => x.course.balance);
    if (lib.length) once('균필은 필요한', `균필은 필요한 영역에서 ${lib.length}과목 골랐어요: ${lib.map(x => spaced(x.course.area)).join(', ')}`);
    if (s.cond.work || s.cond.exam) once('시험 비율은', '과제와 시험 비율은 시간표 자료에 없어서 반영하지 못했어요.');
    if (s.cond.team) once('PBL', `팀플은 PBL로 표시된 강의${s.cond.team === 'avoid' ? '를 빼는' : '를 먼저 넣는'} 방식으로만 반영했어요. 다른 수업에도 팀플이 있을 수 있어요.`);
    if (team.length) out.push(`${josa(names(team.map(x => x.course)), '은', '는')} 이번 학기에 꼭 필요한데 팀플 없는 분반을 못 넣어서 그대로 뒀어요.`);
    const rest = out.splice(at);
    for (const p of r.problems.slice(0, 2)) {
      const w = p.why.find(w => w.rule) || p.why[0], n = p.course.name;
      out.push(w.rule ? `${josa(n, '은', '는')} ‘${w.by}’ 조건과 부딪혀서 못 넣었어요.` : w.clash ? `${josa(n, '은', '는')} ${josa(w.by, '과', '와')} 시간이 겹쳐서 못 넣었어요.` : w.credit ? `${josa(n, '은', '는')} 정한 학점을 넘어서 못 넣었어요.` : `${josa(n, '은', '는')} 남은 분반이 없어요.`);
      if (p.course.type === '전공필수') { const st = g.stance(p.course); out.push(last(p.course) ? '졸업하려면 이번 학기에 들어야 해요.' : st === 'must' ? '졸업 전에는 필요하지만 다음 해 같은 학기로 미룰 수 있어요.' : '다른 전공필수로 채울 수 있어서 안 들어도 괜찮아요.'); }
      const alt = byId(p.course.id)?.alts && !s.cond.open.includes(p.course.id) && listOfAlt(p.course.id, best);
      if (alt) { out.push(`학수번호가 같은 ${alt.host} 분반을 들으면 넣을 수 있어요: ${when(alt.times)}`); acts.push({ do: `open:${p.course.id}`, label: `${alt.host} 분반으로 넣기` }); }
      if (p.bend) acts.push({ do: `except:${p.course.id}`, label: `${n}만 예외로 넣기` });
      acts.push({ do: `ban:${p.course.id}`, label: `${n} 빼고 갈게요` });
    }
    out.push(...rest);
    if (!s.asked && canRetake().length && !s.cond.again.length) { s.asked = true; out.push('재수강할 수 있는 과목도 있어요. 넣고 싶으면 알려주세요.'); acts.push({ do: 'again:ask', label: '재수강할 과목 보기' }); }
    if (best.credits < roomy() - 2) out.push(`남은 ${roomy() - best.credits}학점은 비워뒀어요. ${!s.result && s.grade > 2 ? '수강내역 엑셀을 올리면 지난 학년에 안 들은 전공까지 찾아서 넣어드려요.' : '“나머지는 교양으로 채워줘”라고 말하면 채워드려요.'}`);
    return [lead, acts, out];
  }
  const origin = () => ($('composer').classList.contains('live') ? $('mic') : $('composer').querySelector('.field')).getBoundingClientRect();
  function make(lead, quiet) {
    const r = build(), text = report(r, lead); trial = null; s.built = true; s.swap = {};
    if (innerWidth < 1000) scrollTo({ top: 0, behavior: M.still() ? 'auto' : 'smooth' });
    fill(r.plans[0].picks, origin());
    drawTalk(); if (!quiet) speak(...text);
    return text;
  }
  let asking = false;
  const leadOf = (a, b) => {
    const old = P.describe(a, byId).filter(x => !idle(x)).map(x => x.label), now = P.describe(b, byId).filter(x => !idle(x)).map(x => x.label), add = now.filter(x => !old.includes(x)), cut = old.filter(x => !now.includes(x));
    return add.length ? `${add.join(', ')}${/[로게이]$/.test(add.at(-1)) ? '' : /공강$/.test(add.at(-1)) ? '으로' : ' 조건으로'} 짰어요.` : cut.length ? `${cut.join(', ')} 조건은 풀었어요.` : '짜봤어요.';
  };
  // 지금 화면의 상황: 말 속의 '전공필수', '이거'가 무엇을 가리키는지 알려줌
  // 이름으로 부를 수 있는 다른 학과 과목. 우리 과목과 이름이 같거나 너무 짧은 이름은 뺌
  let farOf = null, farList = [];
  const far = () => { if (farOf !== advice()) { farOf = advice(); const seen = new Set([...courses.map(c => key(c.name)), ...doneKeys()]); farList = others.filter(c => { const k = key(c.name); return k.length > 3 && !seen.has(k) && seen.add(k); }); } return farList; };
  const context = () => { const h = hints.map(x => x.course), need = needed().filter(c => c.type === '전공필수'); const old = [...taken()].filter(([id, t]) => !t.fail).map(([id]) => byId(id)); return { courses: [...widen(open(), ['*']).filter(c => !old.some(o => o.id === c.id)), ...widen(old, ['*']).map(c => ({ ...c, taken: true })), ...far().filter(c => !old.includes(c))], picks: [...s.picks], grade: s.grade, hints: h.map(c => c.id), req: [...new Set([...h.filter(c => c.type === '전공필수'), ...need])].map(c => c.id), need: needed().filter(c => !s.cond.ban.includes(c.id)).map(c => c.id) }; };
  // 이름을 말한 과목만 지금 시간표에 더함. 자리가 없으면 null을 돌려주고 전체를 다시 짬
  function put(ids, picks, web = 0, dept = {}) {
    const cur = picks.map(id => sections.get(id)).filter(x => !dept[x.course.id]), had = [], added = [], before = hints, swapped = [];
    for (const id of ids) {
      const c = byId(id); if (cur.some(x => x.course.id === id)) { had.push(c); continue; }
      const list = (dept[id] ? (c.alts || []).filter(x => dept[id] === '*' || x.host === dept[id]) : c.sections).map(x => sections.get(x.id)).filter(x => !s.cond.full.includes(x.id) && !cur.some(p => P.meet(p, x))), shape = hints.find(x => x.course.id === id);
      const x = list.find(x => x.id === shape?.id) || list.find(x => !P.blocked(x, c, s.cond, true)) || list[0];
      if (!x || (cost(c) && cur.reduce((a, x) => a + cost(x.course), 0) + cost(c) > s.limit)) return null;
      if (P.blocked(x, c, s.cond, true)) return null; // 말한 조건과 부딪히면 무엇을 남길지 물어봄
      cur.push(x); added.push(c);
    }
    if (web) { // 온라인 교양은 지금 시간표를 흔들지 않고 더함. 학점이 모자라면 전체를 다시 짬
      const find = l => K.online({ tip: advice(), picks: l, cond: s.cond, n: web, meet: P.meet }), calm = find([...cur, ...hints.filter(h => !cur.some(x => x.course.id === h.course.id))]), can = calm.length < web ? find(cur) : calm, more = [], had0 = creditOf(cur), out0 = []; // 들어야 하는 과목과 안 겹치는 것부터
      // 학점이 모자라면 필수 과목 대신, 직접 고르지 않은 교양을 빼고 자리를 만듦
      const vital = needed(), spare = cur.filter(x => (x.course.type === '교양' && !x.online || x.course.type === '전공선택' && !vital.includes(x.course)) && !x.course.batch && !ids.includes(x.course.id) && !s.cond.lock.includes(x.course.id) && !s.cond.must.includes(x.course.id)).sort((a, b) => (a.course.type === '전공선택') - (b.course.type === '전공선택') || !!a.course.balance - !!b.course.balance || a.course.credit - b.course.credit);
      for (const x of can) { while (creditOf([...cur, ...more, x]) > s.limit && spare.length) { const y = spare.shift(); cur.splice(cur.indexOf(y), 1); out0.push(y); } if (creditOf([...cur, ...more, x]) <= s.limit) more.push(x); }
      if (!more.length) { if (ids.length) return null; const on = cur.filter(x => x.online && x.course.type === '교양').length; s.cond.online = on || null; drawTalk(); return can.length ? [`이미 ${had0}학점이라 온라인 교양을 더 넣을 자리가 없어요.`, [], ['들어야 하는 과목과 직접 담은 과목은 빼지 않았어요. 하나를 빼달라고 하면 넣을 수 있어요.']] : ['조건에 맞는 온라인 교양을 찾지 못했어요.', []]; }
      if (out0.length) swapped.push(`자리를 만들려고 ${josa(names(out0.map(x => x.course)), '을', '를')} 뺐어요.`); if (more.length < web) { swapped.push(`온라인 교양은 ${more.length}개까지만 들어가요.`); s.cond.online -= web - more.length; web = more.length; }
      more.forEach(x => { cur.push(sections.get(x.id)); added.push(x.course); s.cond.lock = [...new Set([...s.cond.lock, x.course.id])]; });
    }
    s.tipped = true; fill(cur, origin()); drawTalk();
    const sum = cur.reduce((a, x) => a + cost(x.course), 0), out = [];
    if (added.length) out.push(`${web === added.length ? '온라인 교양 ' : ''}${josa(names(added), '을', '를')} 시간표에 담았어요.`);
    else out.push(`${josa(names(had), '은', '는')} 이미 담겨 있어요. 다시 짜도 빠지지 않게 고정했어요.`);
    cur.filter(x => x.host && ids.includes(x.course.id)).forEach(x => out.push(hostNote(x)));
    missed.filter(m => before.some(h => h.course.id === m.course.id)).forEach(m => out.push(`점선에 있던 ${josa(m.course.name, '은', '는')} 시간이 겹쳐서 뺐어요.`));
    return [out[0], [], [`지금 ${sum}학점이에요.`, ...swapped, ...(web ? cur.slice(-web).map(x => `${x.course.name}: ${x.test ? `수업은 온라인, 시험은 ${when(x.test)}` : '정해진 수업 시간이 없어요'}`) : []), ...out.slice(1), ...(web ? webNote(cur, cur.slice(-web)) : [])]];
  }
  // 원래 있던 온라인 과목까지 합쳐 보여서 더 들어간 것처럼 보이지 않게 알려줌
  const webNote = (list, fresh) => { const old = list.filter(x => x.online && !fresh.some(y => y.id === x.id)), must = old.filter(x => x.course.type !== '교양'), lib = old.filter(x => x.course.type === '교양'); return [must.length && `${josa(names(must.map(x => x.course)), '은', '는')} 온라인으로 듣는 ${must.every(x => /필수|기초/.test(x.course.type)) ? '필수' : '전공'} 과목이라 교양 개수와 따로 세요.`, lib.length && `전에 담은 ${names(lib.map(x => x.course))}까지 온라인 교양은 모두 ${lib.length + fresh.length}개예요.`].filter(Boolean); };
  const hostNote = x => `${josa(x.course.name, '은', '는')} ${x.host} ${x.no}분반이에요. 학수번호가 같아 같은 과목이지만, 다른 학과 학생도 신청할 수 있는지는 확인해 주세요.`;
  // 말한 조건끼리 부딪히면 시간표를 바꾸지 않고, 무엇을 포기할지 고르게 함. 부딪히지 않으면 null
  function decide(r, next, from) {
    const cur = from.picks.map(id => sections.get(id)), mine = id => cur.some(x => x.course.id === id), uniq = l => [...new Set(l)], listOf = res => res.plans[0].picks, has = (res, id) => listOf(res).some(x => x.course.id === id);
    const asked = r.add.filter(id => !mine(id) || r.from?.[id]), held = uniq([...next.must, ...next.lock, ...needed().map(c => c.id).filter(mine)]).filter(id => !next.ban.includes(id) && !asked.includes(id));
    if (!asked.length && !next.must.length && !next.lock.length) return null;
    const first = build(next), said = id => asked.includes(id) || next.must.includes(id) || next.lock.includes(id), why = id => first.problems.find(p => p.course.id === id)?.why || [];
    const lost = [...asked, ...held].filter(id => !has(first, id) && (said(id) || why(id).some(w => w.clash && asked.some(a => byId(a).name === w.by)))); if (!lost.length) return null;
    const only = r.only && !r.web && !r.rest, ids = res => listOf(res).map(x => x.id);
    // 이름만 더 말한 거라면 나머지 과목은 그대로 두고, 관련된 과목만 바꿈
    const apart = (res, touch, gone = []) => {
      const list = [...cur.filter(x => !touch.includes(x.course.id) && !gone.includes(x.course.id)), ...listOf(res).filter(x => touch.includes(x.course.id)).map(x => sections.get(x.id))];
      return only && creditOf(list) <= s.limit && !list.some((x, i) => list.slice(i + 1).some(y => P.meet(x, y))) ? list.map(x => x.id) : ids(res);
    };
    const edit = (cond, lock, drop, more = {}) => { const c = P.clone(cond); for (const k of ['must', 'lock', 'except', 'again']) c[k] = c[k].filter(id => !drop.includes(id)); c.must = c.must.filter(id => !lock.includes(id)); c.lock = uniq([...c.lock, ...lock]); c.ban = c.ban.filter(id => !lock.includes(id)); return { ...c, ...more }; };
    const brief = id => { const x = byId(id), t = [...new Set(x.sections.map(y => slot(y)))]; return t.length === 1 ? t[0] : `분반 ${x.sections.length}개`; };
    let mark, reason; const all = [...asked, ...held], opts = [], label = l => l.map(id => byId(id).name).join(', ');
    const times = id => { const c = byId(id), t = [...new Set(c.sections.map(x => slot(x)))]; return `${c.name} · ${c.type} · ${t.length === 1 ? `${t[0]}${c.sections.length > 1 ? ` (분반 ${c.sections.length}개 모두)` : ''}` : `분반 ${c.sections.length}개`}`; };
    // 학수번호가 같은 다른 학과 분반이면 모두 넣을 수 있는지
    const can = all.filter(id => byId(id).alts && !next.open.includes(id) && !next.open.includes('*'));
    let other = null; if (can.length) { const res = build({ ...next, open: [...next.open, ...can] }); if (all.every(id => has(res, id))) { const moved = listOf(res).filter(x => x.host).map(x => sections.get(x.id)); if (moved.length) other = { res, moved }; } }
    if (other) { const m = other.moved.map(x => x.course.id), cond = edit(next, asked, [], { open: uniq([...next.open, ...m]) }); opts.push({ label: '다른 학과 분반으로 모두 듣기', cond, picks: apart(other.res, uniq([...asked, ...m])), sub: other.moved.map(x => `${x.course.name} · ${x.host} · ${when(x.times)}`).join(', '), keep: ['다른 학과', '모두', '둘 다'], out: [], text: '다른 학과 분반을 써서 모두 넣었어요.', lines: other.moved.map(hostNote) }); }
    const tip = other ? [`${other.moved.map(x => `${josa(x.course.name, '을', '를')} ${x.host}에서`).join(', ')} 들으면 모두 넣을 수 있어요: ${other.moved.map(x => when(x.times)).join(', ')}`] : [];
    const ruled = lost.filter(id => why(id).some(w => w.rule) && said(id));
    let text, lines;
    if (ruled.length) {
      const rules = uniq(ruled.flatMap(id => why(id).filter(w => w.rule).map(w => w.by))), n = label(ruled), rule = rules.join(', '), yes = edit(next, ruled, []); yes.except = uniq([...yes.except, ...ruled]);
      const no = edit(next, [], ruled), kept = build(yes); if (!ruled.every(id => has(kept, id))) return null;
      text = `${other ? '우리 학과 분반으로는 ' : ''}${josa(n, '과', '와')} ‘${rule}’ 조건은 같이 지킬 수 없어요. 하나를 포기해야 해요.`; lines = ruled.map(times);
      reason = `${josa(n, '과', '와')} ‘${rule}’ 조건은 같이 지킬 수 없어요.`; mark = { want: listOf(kept).filter(x => ruled.includes(x.course.id)).map(x => x.id), hold: ruled };
      opts.push({ label: `${n} 넣기`, cond: yes, picks: apart(kept, ruled), sub: `${ruled.map(brief).join(', ')} · ‘${rule}’에서 이 과목만 빼요`, keep: ruled.map(id => byId(id).name), out: rules, text: `${josa(n, '을', '를')} 넣고, 이 과목만 ‘${rule}’ 조건에서 뺐어요.`, lines: [] },
        { label: rules.length > 1 ? '말한 조건 지키기' : `${rule} 지키기`, cond: no, sub: `${josa(n, '은', '는')} 못 들어요`, keep: [...rules, '조건'], out: ruled.map(id => byId(id).name), picks: only ? from.picks.filter(id => !ruled.includes(sections.get(id).course.id)) : ids(build({ ...no, ban: [...no.ban, ...ruled] })), text: `‘${rule}’ 조건을 지키고 ${josa(n, '은', '는')} 넣지 않았어요.`, lines: [] });
    } else {
      const want = asked.length ? asked : [lost[0]], res = build({ ...edit(next, want, []), first: want }), gone = held.filter(id => !want.includes(id) && !has(res, id));
      if (!gone.length || !want.every(id => has(res, id))) return null;
      const a = label(want), b = label(gone), meets = (x, y) => byId(x).sections.every(p => byId(y).sections.every(q => P.meet(p, q))), over = all.reduce((t, id) => t + cost(byId(id)), 0) > s.limit && !gone.some(g => want.some(w => meets(w, g)));
      text = `${other ? '우리 학과 분반으로는 ' : ''}${josa(a, '과', '와')} ${josa(b, '은', '는')} ${over ? `함께 담으면 ${s.limit}학점을 넘어서` : '시간이 겹쳐서'} 같이 들을 수 없어요. 하나를 포기해야 해요.`;
      const must = gone.filter(id => byId(id).type === '교양필수' || byId(id).type === '전공필수' && degree().stance(byId(id)) === 'must'), later = must.length ? [`${josa(label(must), '은', '는')} 졸업 전에 꼭 들어야 해서, 빼면 다른 학기에 들어야 해요.`] : [];
      lines = [...[...want, ...gone].map(times), ...later];
      reason = over ? `둘 다 담으면 ${s.limit}학점을 넘어요.` : `${josa(a, '과', '와')} ${josa(b, '은', '는')} 시간이 겹쳐요.`; mark = { want: listOf(res).filter(x => want.includes(x.course.id)).map(x => x.id), hold: gone };
      const yes = edit(next, want, gone); yes.ban = uniq([...yes.ban, ...gone]); const no = edit(next, gone.filter(id => next.lock.includes(id) || next.must.includes(id)), want);
      opts.push({ label: `${a} 넣기`, cond: yes, picks: apart(res, want, gone), sub: `${want.map(brief).join(', ')} · ${josa(b, '은', '는')} ${must.length ? '다른 학기에 꼭 들어야 해요' : '빠져요'}`, keep: want.map(id => byId(id).name), out: gone.map(id => byId(id).name), text: `${josa(a, '을', '를')} 넣고 ${josa(b, '은', '는')} 뺐어요.`, lines: later },
        { label: `${b} 남기기`, cond: no, sub: `${gone.map(brief).join(', ')} · ${josa(a, '은', '는')} 못 들어요`, keep: gone.map(id => byId(id).name), out: want.map(id => byId(id).name), picks: only ? from.picks : ids(build({ ...no, ban: [...no.ban, ...want] })), text: `${josa(b, '을', '를')} 남기고 ${josa(a, '은', '는')} 넣지 않았어요.`, lines: [] });
    }
    s.cond = from.cond; s.choice = opts.map(o => ({ ...o, mark, built: from.built || !only })); if (s.picks.join() !== from.picks.join()) fill(cur, null); drawTalk();
    return [text, opts.map((o, i) => ({ do: `choose:${i}`, label: o.label, sub: o.sub, card: i ? undefined : { why: `${other ? '우리 학과 분반으로는 ' : ''}${reason}` } })), [...lines, ...tip]];
  }
  function choose(i, voiced) {
    const o = s.choice?.[i]; if (!o) return; if (!voiced) told(o.label); trial = null; s.choice = null; s.cond = P.clone(o.cond); s.built = o.built; s.tipped = true;
    const list = o.picks.map(id => sections.get(id)).filter(Boolean); fill(list, origin()); drawTalk();
    const more = o.rest && topUp({ cond: P.clone(s.cond), rest: o.rest, plus: o.plus, where: o.where, only: true, add: [], web: 0, core: '' }, now()); if (more) return speak(`${o.text} ${more[0].replace('담은 과목은 그대로 두고 ', '')}`, more[1], [...o.lines, ...more[2]]);
    speak(o.text, [], [about(list), ...o.lines]);
  }
  const aboutReq = (ctx, what) => {
    if (what === 'need' && ctx.need.length) { const list = ctx.need.map(byId), inn = list.filter(c => ctx.picks.some(id => sections.get(id)?.course.id === c.id)); return `이번 학기에 들어야 하는 과목은 ${josa(names(list), '이에요', '예요')}. ${inn.length === list.length ? '모두 시간표에 있어요.' : '“들어야 하는 거 다 넣어줘”라고 하면 바로 넣어드려요.'}`; }
    if (/기초|교양/.test(what)) return `이번 학기에 들어야 하는 ${josa(what, '은', '는')} 없어요.`;
    if (what === 'need') return '이번 학기에 꼭 들어야 하는 필수 과목은 없어요.';
    const g = degree(), list = ctx.req.map(byId);
    if (program.track) return `${josa(s.dept, '은', '는')} 아직 전공이 정해지지 않아서 전공필수가 없어요.`;
    if (!g.left.req) return `졸업에 필요한 전공필수 ${g.goal.req}학점을 이미 다 채웠어요.`;
    return list.length ? `이번 학기에 들을 수 있는 전공필수는 ${josa(names(list), '이에요', '예요')}. “전공필수 담아줘”라고 하면 바로 넣어드려요.` : `${s.grade}학년 ${half}학기에는 열리는 전공필수가 없어요.`;
  };
  const whereText = w => w.days.length ? `${w.days.map(d => DAYS[d]).join('·')}요일에 듣는` : w.from || w.to ? '그 시간에 듣는' : '강의실에서 듣는';
  const leftOut = list => { const l = needed().filter(c => /^전공/.test(c.type) && !s.cond.ban.includes(c.id) && !list.some(x => x.course.id === c.id)); return l.length ? [`아직 안 담은 필수 과목이 있어요: ${names(l)}`] : []; };
  // 남은 학점을 교양으로 채움. 다른 조건도 함께 말했거나 시간표가 비어 있으면 먼저 짠 다음 채움
  function topUp(r, from, note) {
    const pure = r.core === 'add'; if (pure && !advice().core) return coreTalk();
    const plain = r.only && !r.add.length && !r.web && (from.picks.length || pure), before = plain ? null : carry({ ...r, rest: 0, go: true, only: r.add.length + r.web > 0 && r.only }, from, note);
    if (plain) { s.cond = P.clone(r.cond); s.built = from.built; }
    if (before?.[1]?.[0]?.do.startsWith('choose:')) { s.choice.forEach(o => { o.rest = r.rest; o.plus = r.plus; o.where = r.where; }); return before; } // 먼저 고르게 하고, 고른 다음에 채움
    const cur = (plain ? from.picks : s.picks).map(id => sections.get(id)), due = []; if (!pure && r.rest === Infinity) for (const c of needed()) { // 1학년 교양필수를 두고 일반 교양을 먼저 넣지 않음
      if (c.type !== '교양필수' || s.cond.ban.includes(c.id) || cur.some(x => x.course.id === c.id) || creditOf([...cur, ...due]) + cost(c) > s.limit) continue;
      const fit = c.sections.map(x => sections.get(x.id)).filter(x => !s.cond.full.includes(x.id) && !P.blocked(x, c, s.cond, true) && ![...cur, ...due].some(y => P.meet(x, y))), x = fit.find(x => hints.some(h => h.id === x.id)) || fit[0]; if (x) due.push(x);
    }
    const had = creditOf(cur); cur.push(...due); const lead = due.length ? `${plain ? '아직 안 담은 ' : ''}교양필수 ${josa(names(due.map(x => x.course)), '을', '를')} 먼저 넣었어요.` : '';
    const over = s.cond.target > s.limit, sum = creditOf(cur),
      // 더할 학점을 말했으면 그만큼. 전에 정해 둔 학점이 이미 찼는데 더 채워달라고 하면 최대 학점까지
      goal = Math.min(r.plus ? sum + r.plus : s.cond.target && (s.cond.target > sum || r.cond.target !== from.cond.target) ? s.cond.target : s.limit, s.limit), gap = goal - sum;
    const seek = (cur, gap) => gap > 0 ? K.fill({ ok: x => P.fits(x, r.where), tip: advice(), picks: cur, cond: s.cond, gap, n: r.rest, core: pure, avoid: hints.filter(h => !cur.some(x => x.course.id === h.course.id)), meet: P.meet, blocked: P.blocked, lean: P.lean })  .map(x => sections.get(x.id)) : [];
    let more = seek(cur, gap); const gone = [];
    if (!more.length && r.where) { // 요일을 콕 집어 말했는데 자리가 없으면, 직접 고르지 않은 교양 하나와 바꿔봄
      const tries = cur.filter(x => x.course.type === '교양' && !P.fits(x, r.where) && !x.course.batch && !s.cond.lock.includes(x.course.id) && !s.cond.must.includes(x.course.id)).sort((a, b) => !!b.online - !!a.online);
      for (const x of tries) { const base = cur.filter(y => y !== x), got = seek(base, s.limit - creditOf(base)).filter(y => y.course.id !== x.course.id); if (got.length) { gone.push(x); cur.splice(cur.indexOf(x), 1); more = got; break; } }
      if (!more.length) { const place = whereText(r.where), list = advice().open.filter(c => c.type === '교양' && (!pure || (c.balance && advice().room[c.area] !== 0))).flatMap(c => c.sections.filter(x => P.fits(x, r.where)).slice(0, 1).map(x => { const y = cur.find(y => P.meet(y, x)), same = cur.some(y => y.course.id === c.id); return `${c.name} · ${slot(x)}${same ? ' · 이미 담았어요' : y ? ` · ${josa(y.course.name, '과', '와')} 겹쳐요` : ''}`; }));
        if (plain) { s.cond = from.cond; fill(cur, null); } drawTalk(); return [`${place} ${pure ? '균필' : '교양'} 가운데 지금 시간표에 넣을 수 있는 과목이 없어요.`, [], list.length ? list.slice(0, 5) : [`이번 학기에는 ${place} ${pure ? '균필' : '교양'}이 열리지 않아요.`]]; }
    }
    if (!more.length && due.length) { s.built = true; s.tipped = true; fill(cur, origin()); drawTalk(); return [`${before ? `${before[0]} ` : ''}${lead}`, before?.[1] || [], [`${had}학점에서 ${sum}학점이 됐어요.`, ...(gap > 0 ? [`남은 ${gap}학점에 맞는 교양은 없었어요.`] : []), ...(before?.[2] || []).slice(1).filter(l => /못 넣|미룰|졸업/.test(l))]]; }
    if (!more.length) {
      if (plain) { s.cond = from.cond; fill(cur, null); } drawTalk(); if (!plain) return before;
      if (pure && (!coreNow(cur).left || s.grade === 1)) return coreTalk();
      return [gap > 0 ? `지금 시간표와 조건에 맞는 ${pure ? '균필' : '교양'}을 찾지 못했어요.` : `이미 ${sum}학점이라 더 넣을 자리가 없어요.`, [], [gap > 0 ? '공강이나 시간 조건을 하나 풀면 넣을 수 있는 교양이 늘어나요.' : '교양을 넣으려면 담은 과목을 하나 빼주세요.']];
    }
    const all = [...cur, ...more], now = sum + creditOf(more) - creditOf(gone); if (r.where) more.forEach(x => { if (!s.cond.lock.includes(x.course.id)) s.cond.lock.push(x.course.id); }); // 다음에 다시 짜도 교양 수와 학점이 줄지 않게 조건으로 남김
    s.cond.lib = all.filter(x => x.course.type === '교양').length; s.cond.target = now > rule.base || over || (s.cond.target && s.cond.target < now) ? now : s.cond.target; s.built = true; s.tipped = true;
    fill(all, origin()); drawTalk();
    return [`${plain ? '담은 과목은 그대로 두고 ' : note || (before ? `${before[0]} ` : '')}${pure ? '균필' : '교양'} ${more.length}과목을 ${plain ? '더했어요' : '더 넣었어요'}.`, before?.[1] || [], [had === now ? `학점은 그대로 ${now}학점이에요.` : `${had}학점에서 ${now}학점이 됐어요.`, gone.length && `자리를 만들려고 교양 ${josa(names(gone.map(x => x.course)), '을', '를')} 뺐어요.`, lead, ...more.map(x => `${x.course.name} · ${x.course.balance ? `균필 ${spaced(x.course.area)}` : `${x.course.credit}학점`} · ${slot(x)}`), ...(pure && coreNow(all).left ? [`균필은 ${coreNow(all).left}개 영역이 더 남아요.`] : []), ...(before?.[2] || []).slice(1).filter(l => /못 넣|미룰|졸업/.test(l)), ...(!pure && r.rest === Infinity && now < goal ? [`남은 ${goal - now}학점에 맞는 교양은 없었어요.`] : []), ...leftOut(all)].filter(Boolean)];
  }
  /* 재수강: 수강내역에서 다시 들을 수 있는 과목을 찾아 물어보고, 고르면 바로 담음. 등급은 화면에 적지 않음 */
  const againActs = () => { const list = canRetake().slice(0, 6), room = AGAIN - s.cond.again.length; return [...list.map(c => ({ do: `again:${c.id}`, label: c.name })), ...(list.length > 1 && list.length <= room ? [{ do: 'again:all', label: '모두 넣기' }] : [])]; };
  function againTalk() {
    s.asked = true; const list = canRetake(), gone = taken().gone, miss = gone.length ? [`이번 학기에는 안 열려요: ${gone.slice(0, 5).join(', ')}`] : [];
    if (!s.result) return ['어떤 과목을 다시 듣고 싶으세요?', [{ do: 'goto:transcript', label: '수강내역 올리기' }], ['과목명을 말하면 바로 넣어드려요. 예: “대학영어 재수강할래”', '수강내역을 올리면 다시 들을 수 있는 과목을 찾아드려요.']];
    if (!list.length && s.cond.again.length >= AGAIN) return [`재수강은 한 학기에 ${AGAIN}과목까지라 더 넣을 수 없어요.`, [], []];
    if (!list.length) return [s.cond.again.length ? '더 다시 들을 수 있는 과목은 없어요.' : '이번 학기에 재수강할 수 있는 과목은 없어요.', [], [...miss, '재수강은 C+ 이하로 받은 과목만 할 수 있어요.']];
    return [list.length === 1 ? `${josa(list[0].name, '을', '를')} 다시 들을 수 있어요. 넣을까요?` : `다시 들을 수 있는 과목이 ${list.length}개 있어요. 어떤 걸 넣을까요?`, [...againActs(), { do: 'again:no', label: '재수강 안 할래요' }], [`재수강은 한 학기에 ${AGAIN}과목까지이고, 신청학점에 들어가요.`, ...miss]];
  }
  // 말에 이미 들은 과목이 있으면 재수강인지 확인함. 바로 답할 말이 있으면 reply, 함께 전할 말은 notes
  function gate(r, from) {
    const cond = P.clone(r.cond), notes = [], acts = [], out = id => { for (const k of ['must', 'lock', 'open']) cond[k] = cond[k].filter(x => x !== id); };
    let add = [...r.add];
    const stay = fixed().map(x => x.course).filter(c => cond.ban.includes(c.id)); if (stay.length) { cond.ban = cond.ban.filter(id => !stay.some(c => c.id === id)); notes.push(`${josa(names(stay), '은', '는')} 학교가 일괄신청한 과목이라 뺄 수 없어요.`); acts.push({ do: 'batch', label: '일괄신청 과목 보기' }); }
    // '서양철학 재수강할래'처럼 앞부분만 말해도 알아들음
    if (/add|ask/.test(r.retake)) { const said = key(r.text || ''), part = canRetake().filter(c => !add.includes(c.id) && /:/.test(c.name) && said.includes(key(c.name.split(':')[0]))); part.forEach(c => { add.push(c.id); cond.lock.push(c.id); }); if (part.length) r = { ...r, retake: 'add', only: true }; }
    const had = id => from.cond.again.includes(id);
    if (r.retake === 'no') { const drop = cond.again; drop.forEach(out); cond.again = []; s.asked = true; const picks = from.picks.filter(id => !drop.includes(sections.get(id).course.id)); if (r.hits === 1) { s.cond = cond; fill(picks.map(id => sections.get(id)), null); drawTalk(); return { reply: [drop.length ? '재수강 과목을 뺐어요.' : '네, 재수강 없이 짤게요.', [], []] }; } from = { ...from, picks }; }
    if (r.retake === 'ask' && r.hits === 1) {
      // 콕 집어 말한 과목이 이번 학기에 없으면 그 말부터 함
      const said = key(r.text || ''), row = [...(s.result?.done || []), ...(s.result?.failed || [])].filter(x => said.includes(key(x.name))).sort((a, b) => b.name.length - a.name.length)[0], talk = againTalk();
      return { reply: row ? [`${josa(row.name, '은', '는')} 이번 학기에 안 열려요.`, talk[1], talk[1].length ? ['다시 들을 수 있는 다른 과목이에요.', ...talk[2]] : talk[2]] : talk };
    }
    if (r.retake === 'all') { const list = canRetake().slice(0, AGAIN); if (!list.length) return { reply: againTalk() }; list.forEach(c => { add.push(c.id); cond.lock.push(c.id); }); if (r.hits === 1) r = { ...r, retake: 'add', only: true }; }
    for (const id of [...new Set(add)]) {
      const t = taken().get(id), n = byId(id).name, no = msg => { notes.push(msg); out(id); add = add.filter(x => x !== id); };
      if (had(id) || t?.fail || (!t && !(r.retake === 'add' && !s.result))) continue;
      if (t?.late) no(`${josa(n, '은', '는')} 들은 과목의 대체 과목이라 재수강할 수 없어요.`);
      else if (t && !t.ok) no(`${josa(n, '은', '는')} 이미 들었어요. 재수강은 C+ 이하로 받은 과목만 할 수 있어요.`);
      else if (cond.again.length >= AGAIN) no(`재수강은 한 학기에 ${AGAIN}과목까지라 ${josa(n, '은', '는')} 못 넣었어요.`);
      else if (t && !r.retake) { no(`${josa(n, '은', '는')} 이미 들은 과목이에요. 재수강으로 넣을까요?`); acts.push({ do: `again:${id}`, label: `${n} 재수강하기` }); }
      else { cond.again.push(id); s.asked = true; }
    }
    if (r.retake === 'ask') { notes.push('재수강할 과목도 골라보세요.'); acts.push(...againActs()); }
    const next = { ...r, cond, add, from, only: r.only && (add.length > 0 || r.web > 0 || r.rest > 0 || !!r.major) };
    if (notes.length && !add.length && r.hits === 1) { if (s.picks.join() !== from.picks.join()) fill(from.picks.map(id => sections.get(id)), null); return { reply: [notes[0], acts, notes.slice(1)] }; }
    return { r: { ...next, from: r.from }, from, notes, acts };
  }
  function apply(r, from, note) {
    const g = gate(r, from); if (g.reply) return g.reply;
    const [text, acts = [], lines = []] = carry(g.r, g.from, note), pick = acts.some(a => a.do.startsWith('choose:'));
    // 하나를 담았으면 이어서 물어봄
    const more = r.retake && r.retake !== 'no' && !pick && !g.notes.length && s.cond.again.length < AGAIN && s.result ? canRetake() : [];
    return [text, [...acts, ...(pick ? [] : g.acts), ...(more.length ? [...againActs(), { do: 'again:done', label: '이제 됐어요' }] : [])], [...lines, ...g.notes, ...(pick ? [] : g.r.add.filter(id => s.cond.again.includes(id) && taken().get(id)?.alike).map(id => `${josa(byId(id).name, '은', '는')} ${byId(id).dept} 수업이에요. 들었던 과목과 동일 과목인지 학사정보시스템에서 확인해 주세요.`)), ...(more.length ? ['다른 과목도 다시 들을까요?'] : [])]];
  }
  function retake(id) {
    if (id === 'ask') { told('재수강할 과목 보기'); return speak(...againTalk()); }
    if (id === 'no' || id === 'done') { s.asked = true; told(id === 'no' ? '재수강 안 할래요' : '이제 됐어요'); return speak(id === 'no' ? '네, 재수강 없이 짤게요.' : '네, 재수강은 여기까지 할게요.', s.built ? [] : [{ do: 'say:나머지 알아서 채워줘', label: '나머지 채우기' }], []); }
    const from = now(), ids = id === 'all' ? canRetake().map(c => c.id) : [id], cond = P.clone(from.cond); cond.lock = [...new Set([...cond.lock, ...ids])]; cond.ban = cond.ban.filter(x => !ids.includes(x));
    told(`${names(ids.map(byId))} 재수강할래요`); speak(...apply({ cond, hits: 1, miss: [], add: ids, from: {}, web: 0, rest: 0, core: '', retake: 'add', only: true }, from));
  }
  // 해석한 결과를 시간표에 반영하고 설명할 말을 돌려줌. from: 말하기 전의 조건과 시간표
  // 전공선택을 더함. 학점이 모자라면 직접 고르지 않은 교양을 빼고 자리를 만듦
  function addMajor(r, from, note) {
    const m = r.major;
    if (m.ask) {
      const list = advice().open.filter(c => c.type === '전공선택' && !c.solo && !from.picks.some(id => sections.get(id).course.id === c.id)).sort((a, b) => (b.grade === s.grade) - (a.grade === s.grade)); if (s.picks.join() !== from.picks.join()) fill(from.picks.map(id => sections.get(id)), null);
      return list.length ? [`이번 학기에 들을 수 있는 전공선택은 ${list.length}과목이에요.`, [{ do: 'say:전공선택 하나 넣어줘', label: '하나 골라서 넣기' }], [...list.slice(0, 6).map(c => `${c.name} · ${c.credit}학점${c.grade && c.grade !== s.grade ? ` · ${c.grade}학년 과목` : ''}`), ...(list.length > 6 ? ['‘직접 고르기’에서 모두 볼 수 있어요. 과목 이름을 말해도 바로 담아드려요.'] : [])]] : ['이번 학기에 들을 수 있는 전공선택이 없어요.', []];
    }
    const plain = r.only && !r.add.length && !r.web && !r.rest, before = plain ? null : carry({ ...r, major: null, go: true, only: r.only && r.add.length + r.web + r.rest > 0 }, from, note);
    if (before?.[1]?.[0]?.do.startsWith('choose:')) return before;
    if (plain) { s.cond = P.clone(r.cond); s.built = from.built; }
    let cur = pin(plain ? from.picks : s.picks).map(id => sections.get(id)); const old = cur, have = cur.filter(x => x.course.type === '전공선택'), n = m.total ? m.n - have.length : m.n, sum = creditOf(cur);
    const back = (text, lines) => { if (plain) { s.cond = from.cond; fill(old, null); } drawTalk(); return [before ? `${before[0]} ${text}` : text, before?.[1] || [], [...lines, ...(before?.[2] || [])]]; };
    if (n <= 0) return back(`전공선택은 이미 ${have.length}과목이 있어요.`, [names(have.map(x => x.course)), '더 넣고 싶으면 “전공선택 하나 더 넣어줘”라고 말해주세요.']);
    const find = base => K.major({ ok: x => P.fits(x, r.where), solve: P.solve, meet: P.meet, tip: advice(), picks: base, cond: s.cond, grade: s.grade, n, limit: m.credits ? Math.min(s.limit, creditOf(base) + m.credits) : s.limit, shy: hints.filter(h => !base.some(x => x.course.id === h.course.id)) }).map(x => sections.get(x.id));
    const worth = l => m.credits ? creditOf(l) : l.length, goal = m.credits || n; let more = find(cur); const cut = [];
    while (goal !== Infinity && worth(more) < goal) { // 한 과목씩 빼보며 가장 많이 들어가는 쪽을 고름
      const tries = cur.filter(x => (x.course.type === '교양' || (r.where && x.course.type === '전공선택' && !P.fits(x, r.where) && !needed().includes(x.course))) && !x.course.batch && !s.cond.lock.includes(x.course.id) && !s.cond.must.includes(x.course.id)).map(x => { const base = cur.filter(y => y !== x); return { x, base, more: find(base) }; }).sort((a, b) => worth(b.more) - worth(a.more) || !!a.x.course.balance - !!b.x.course.balance);
      if (!tries.length || worth(tries[0].more) <= worth(more)) break;
      cut.push(tries[0].x); cur = tries[0].base; more = tries[0].more;
    }
    if (!more.length) return back(sum >= s.limit ? `이미 ${sum}학점이라 더 넣을 자리가 없어요.` : `${r.where ? `${whereText(r.where)} 전공선택 가운데 ` : ''}지금 시간표와 조건에 맞는 ${r.where ? '과목' : '전공선택'}을 찾지 못했어요.`, [sum >= s.limit ? '담은 과목을 하나 빼면 넣을 수 있어요.' : '공강이나 시간 조건을 하나 풀면 넣을 수 있는 과목이 늘어나요.']);
    const all = [...cur, ...more], now = creditOf(all), c = s.cond; more.forEach(x => { if (!c.lock.includes(x.course.id)) c.lock.push(x.course.id); });
    if (c.elect !== null && c.elect < have.length + more.length) c.elect = null; if (c.lib !== null) c.lib = all.filter(x => x.course.type === '교양').length;
    c.target = now > rule.base || (c.target && c.target < now) ? now : c.target; s.tipped = true; if (!plain) s.built = true;
    fill(all, origin()); drawTalk();
    return [`${before ? `${before[0]} ` : note ? `${note} ` : ''}전공선택 ${more.length}과목을 ${before ? '더 ' : ''}담았어요.`, before?.[1] || [], [!sum ? `지금 ${now}학점이에요.` : sum === now ? `학점은 그대로 ${now}학점이에요.` : `${sum}학점에서 ${now}학점이 됐어요.`, ...more.map(x => `${x.course.name} · ${x.course.credit}학점${x.course.grade && x.course.grade !== s.grade ? ` · ${x.course.grade}학년 과목` : ''} · ${slot(x)}`), ...(cut.length ? [`자리를 만들려고 ${josa(names(cut.map(x => x.course)), '을', '를')} 뺐어요.`] : []), ...(goal !== Infinity && worth(more) < goal ? [`조건에 맞는 전공선택은 ${more.length}과목까지만 들어가요.`] : []), ...(before?.[2] || []).slice(1).filter(l => /못 넣|미룰|졸업/.test(l))]];
  }
  // '들어야 하는 거'에는 아직 남은 균필도 있을 수 있어 함께 알려줌
  function carry(r, from, note) {
    const out = take(r, from, note), core = r.must && s.grade > 1 && !r.rest ? coreNow() : null;
    if (!core?.left || out[1]?.some(a => a.do.startsWith('choose:'))) return out;
    return [out[0], [...(out[1] || []), { do: 'say:균필 채워줘', label: '균필도 채우기' }], [...(out[2] || []).filter(l => !/^균필은/.test(l)), `균필도 ${core.left}개 영역이 남았어요.`]];
  }
  function take(r, from, note) {
    if (r.vague?.length) {
      const acts = r.vague.flatMap(v => v.ids.slice(0, 5).map(id => ({ do: `say:${byId(id).name} ${v.no ? '빼줘' : '넣어줘'}`, label: byId(id).name }))), ask = `‘${r.vague.map(v => v.said).join(', ')}’에 맞는 과목이 여러 개예요. 어떤 과목인가요?`;
      if (r.hits <= 1 && !r.add.length) { if (s.picks.join() !== from.picks.join()) fill(from.picks.map(id => sections.get(id)), null); return [ask, acts]; }
      const out = take({ ...r, vague: [] }, from, note); return out[1]?.some(a => a.do.startsWith('choose:')) ? out : [out[0], [...acts, ...(out[1] || [])], [...(out[2] || []), ask]];
    }
    if (r.major) return addMajor(r, from, note);
    if (r.rest) return topUp(r, from, note);
    if (r.core === 'ask' && r.hits === 1 && !r.add.length) { if (s.picks.join() !== from.picks.join()) fill(from.picks.map(id => sections.get(id)), null); const [text, ...rest] = coreTalk(); return [note || text, ...rest]; }
    const next = P.clone(r.cond), over = next.target > s.limit; if (over) next.target = s.limit;
    const same = JSON.stringify(next) === JSON.stringify(from.cond);
    if (r.reset) { s.built = false; from = { ...from, picks: [] }; }
    s.cond = next;
    if (r.reset && JSON.stringify(next) === JSON.stringify(P.blank())) { blocksOut(); return ['다 비웠어요. 다시 말해주세요.', []]; }
    if ((r.ask || r.none) && !r.add.length && same && !r.go) { if (s.picks.join() !== from.picks.join()) fill(from.picks.map(id => sections.get(id)), null); return [note || aboutReq(from.ctx, r.ask || r.none), []]; }
    const done = r.only && put(r.add, from.picks, r.web, r.from); if (done) return done;
    const clashing = decide(r, next, from); if (clashing) return clashing;
    const lead = [note || leadOf(from.cond, next), over ? `신청 가능한 학점이 ${s.limit}학점이라 거기까지만 채웠어요.` : '', r.none ? aboutReq(from.ctx, r.none) : '', r.core === 'ask' ? coreTalk()[0] : '', r.miss.length ? `‘${r.miss.join(', ')}’라는 말은 못 알아들어서 뺐어요.` : ''];
    return make(lead.filter(Boolean).join(' '), true);
  }
  const blocksOut = () => { s.picks.forEach(id => blocks(id).forEach(M.vanish)); s.picks = []; waiting.clear(); turn++; save(); drawGrid(); drawList(); drawTalk(); };
  document.addEventListener('click', () => { if (view === 'timetable' && !asking) mark(); }, true); // '취소'라고 하면 돌아갈 자리
  const now = () => (trial = null, { cond: P.clone(s.cond), picks: [...s.picks], built: s.built, ctx: context() });
  const lost = r => `‘${r.miss.join(', ')}’라는 말은 아직 못 알아들었어요. 쉬고 싶은 요일, 피하고 싶은 시간, 넣고 싶은 과목이나 학점처럼 말해주세요.`;
  async function carryOn(text) { const from = now(), [r, note] = await smart(text, from); if (r.hits) speak(...answer(r, from, note)); }
  async function submit(text) {
    text = text.trim(); if (!text || asking) return;
    $('say').value = ''; $('preview').textContent = '';
    const at = picksOne(text); if (at >= 0) { told(text); return choose(at, true); }
    // 추천에 적힌 말을 그대로 입력하면 추천을 누른 것과 똑같이 반영
    const like = x => x.replace(/[\s?.!,]|어때요?$|은$|는$/g, '').replace(/어때요?/, ''), i = trial ? -1 : ideas.findIndex(x => like(x.title) === like(text));
    if (i >= 0 && !$('ideas').classList.contains('old')) { told(text); tryIdea(i, origin()); return endTrial(true); }
    const lot = lotSay(text), from = now(); if (from.picks !== undefined && !Array.isArray(lot)) mark(from); told(text); if (Array.isArray(lot)) return speak(...lot);
    const [r, note] = await smart(lot || text, from);
    if (!r.hits) return speak(note || lost(r));
    speak(...answer(r, from, note));
  }
  const bareSave = r => r.save && r.hits === 1 && !r.add.length;
  function answer(r, from, note) { // '저장해줘'가 섞여 있으면 반영한 뒤 저장
    if (bareSave(r)) return [store(), []];
    const out = apply(r, from, note); return r.save ? [`${out[0]} ${store()}`, ...out.slice(1)] : out;
  }
  // 재수강할 과목을 물은 바로 뒤의 '모두 넣기', '다 넣어줘'는 재수강 과목을 가리킴
  const aim = t => s.log.filter(m => !m.me).at(-1)?.acts?.some(a => /^again:(\d|all)/.test(a.do)) && /^\s*(그거|그\s?과목들?)?\s*(둘\s?다|셋\s?다|모두|전부|다)\s*(다\s*)?(넣|담|추가|들을|들어|할래|할게|재수강|요?$)/.test(t) ? `재수강 ${t}` : t;
  // 해석기로 먼저 이해하고, 남은 말이 있으면 Claude에게 물어봄
  async function smart(text, from) {
    const r = { ...P.understand(aim(text), from.cond, from.ctx), text };
    const extra = r.miss.length ? await askClaude(text, r, from.ctx) : null;
    if (!extra) return [r, ''];
    const add = [...new Set([...r.add, ...extra.add])], cond = extra.cond; add.forEach(id => { cond.ban = cond.ban.filter(x => x !== id); if (!cond.lock.includes(id)) cond.lock.push(id); });
    const changed = JSON.stringify(cond) !== JSON.stringify(r.cond), other = JSON.stringify({ ...cond, lock: 0, must: 0, ban: 0 }) !== JSON.stringify({ ...from.cond, lock: 0, must: 0, ban: 0 });
    return [{ ...r, cond, add, only: (add.length > 0 || r.web > 0 || r.rest > 0 || !!r.major) && !other && !r.go, hits: r.hits + changed, miss: [] }, extra.reply];
  }
  // 해석기가 못 알아들은 말만 Claude에게 물어봄. claude.ai 안에서는 바로, 다른 곳에서는 AI 서버(data/ai.js의 주소)를 거침
  let claude = null;
  window.claude?.use?.('sample').then(x => { claude = x; }).catch(() => {});
  const server = !window.claude && /^https:\/\//.test(window.AI_SERVER || '') ? window.AI_SERVER : ''; $('aiwho').hidden = !server;
  async function askServer(facts) {
    const res = await fetch(server, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(facts), signal: AbortSignal.timeout(15000) });
    if (!res.ok) throw new Error(`AI ${res.status}`); return res.json();
  }
  async function askClaude(text, { cond }, ctx) {
    if (!claude && !server) return null;
    asking = true; $('log').insertAdjacentHTML('beforeend', '<div class="it think"><i></i><i></i><i></i></div>'); $('log').scrollTop = $('log').scrollHeight;
    try {
      const facts = window.Ask.clean({ text, dept: s.dept, grade: +s.grade, term, limit: s.limit, core: program.core ? coreRule() : '',
        req: ctx.req.map(id => byId(id).name), hints: ctx.hints.map(id => byId(id).name),
        picks: ctx.picks.map(id => sections.get(id)).map(x => `${x.course.name}(${x.course.type}, ${when(x.times)})`),
        courses: ctx.courses.filter(c => !c.other && !c.taken).slice(0, 220).map(c => `${c.name}(${c.type}, ${c.sections.slice(0, 3).map(x => when(x.times) || x.mode).join(' 또는 ')})`),
        log: s.log.slice(-5, -1).filter(m => m.text && !/재수강|평점|성적|[A-DF][+0]/.test(m.text)).map(m => `${m.me ? '학생' : '앱'}: ${m.text}`) }); // 성적 이야기는 보내지 않음
      const raw = claude ? await claude.json(`${window.Ask.RULES}\n${window.Ask.situation(facts)}`, { cache: false }) : await askServer(facts);
      return { cond: P.merge(cond, raw, ctx), add: P.merge(P.blank(), { must: raw?.add }, ctx).must, reply: typeof raw?.reply === 'string' ? raw.reply.slice(0, 120) : '' };
    } catch (e) { if (e?.code === 'not_granted') claude = null; return null; }
    finally { asking = false; $('log').querySelector('.think')?.remove(); }
  }

  /* 음성 */
  // 말하는 도중에도 계속 해석해서, 뜻이 정해진 만큼 바로 시간표에 반영함
  let voice = null, live = false, heard = '', part = '', from = null, did = '', said = null, soon = 0, soonKey = '', quiet = 0;
  const guess = () => {
    const t = $('say').value, old = P.describe(s.cond, byId).map(x => x.label), r = P.understand(t, s.cond, context());
    $('preview').textContent = t.trim().length < 2 ? '' : [...r.add.map(id => `${byId(id).name} 담기`), ...P.describe(r.cond, byId).map(x => x.label).filter(x => !old.includes(x) && !/꼭 넣기$/.test(x))].join(' · ');
  };
  const caption = () => { const t = `${heard} ${part}`.trim(); $('hear').classList.toggle('idle', !t); $('hear').firstChild.textContent = t || '듣고 있어요. 편하게 말하세요'; };
  const keyOf = r => JSON.stringify([r.cond, r.add, String(r.rest), r.plus, r.major, r.where, r.web, r.reset, r.ask, r.none, r.core, r.retake]);
  function react() { // 같은 뜻이 잠깐 유지되면 반영. 말이 이어지며 뜻이 바뀌면 말하기 전 상태에서 다시 계산함
    from ??= now(); if (asking || picksOne(`${heard} ${part}`) >= 0 || /일괄|배정/.test(`${heard} ${part}`)) return;
    const r = { ...P.understand(P.settled(aim(`${heard} ${part}`.trim())), from.cond, from.ctx), text: `${heard} ${part}` }, k = keyOf(r);
    if (!r.hits || r.reset || r.ask || (r.major?.ask && r.hits === 1) || r.vague.length || (r.core === 'ask' && r.hits === 1) || (/ask|no/.test(r.retake) && r.hits === 1) || bareSave(r) || k === did) { clearTimeout(soon); soonKey = ''; return; }
    if (k === soonKey) return;
    clearTimeout(soon); soonKey = k;
    soon = setTimeout(() => { soonKey = ''; did = k; said = apply({ ...r, miss: [] }, from); }, 180);
  }
  async function settle() { // 말이 잠시 멈추면 한 마디를 마무리하고 대답을 남김
    clearTimeout(quiet); clearTimeout(soon); soonKey = '';
    const text = `${heard} ${part}`.trim(); if (!text) return; if (asking) return later(500);
    const at = did ? -1 : picksOne(text); if (at >= 0) { heard = part = ''; from = null; did = ''; said = null; told(text, true); choose(at, true); return caption(); }
    const lot = lotSay(text); if (Array.isArray(lot)) { heard = part = ''; from = null; did = ''; said = null; told(text, true); speak(...lot); return caption(); }
    const base = from || now(), before = did, spoken = said;
    heard = part = ''; from = null; did = ''; said = null;
    mark(base); const [r, note] = await smart(lot || text, base), k = keyOf(r);
    told(text, true);
    if (!r.hits) speak(note || lost(r)); else speak(...(k === before && !note && !r.miss.length && !r.save ? spoken : answer(r, base, note)));
    caption(); if (heard || part) { from = now(); react(); }
  }
  function hush() { if (live) voice?.stop(); }
  const later = ms => { clearTimeout(quiet); quiet = setTimeout(settle, ms); };
  // 들어야 하는 과목, 담은 과목, 우리 학과 과목 이름을 알려주고 잘못 들은 말을 바로잡음
  const callable = () => [...new Set([...needed(), ...picked().map(x => x.course), ...courses.filter(c => c.type !== '교양')].map(c => c.name))], hearing = t => window.Voice.fix(t, s.dept ? callable() : []);
  const sense = t => { if (view === 'live') return 0; const r = P.understand(hearing(t), s.cond, context()); return r.hits * 2 - r.miss.length * 3; };
  window.Voice.open({
    pick: list => { let top = list[0]; if (list.length > 1) { let score = sense(top); for (const t of list.slice(1)) { const n = sense(t); if (n > score) { top = t; score = n; } } } return top; },
    partial: t => { t = hearing(t); if (view === 'live') return window.Live.hear(t, false); part = t; caption(); react(); later(2500); },
    final: t => { t = hearing(t); if (view === 'live') return window.Live.hear(t, true); heard = `${heard} ${t}`.trim(); part = ''; caption(); react(); later(900); },
    state: on => { live = on; window.Live.listen({ can: true, on }); $('mic').setAttribute('aria-pressed', on); $('mic').setAttribute('aria-label', on ? '듣기 멈추기' : '말로 입력하기'); $('composer').classList.toggle('live', on); caption(); if (!on) settle(); },
  }).then(v => { voice = v; $('mic').hidden = !v; window.Live.listen({ can: !!v, on: live }); });
  function peek(id) {
    const x = id && !s.picks.includes(id) && sections.get(id), box = $('ghosts');
    box.classList.toggle('on', !!x); if (!x) return;
    box.classList.toggle('hit', !!clash(x));
    [...box.children].forEach((el, i) => {
      const t = x.times[i] || x.times[0]; if (!t) return void (el.style.display = 'none');
      el.style.cssText = `left:${t.day * 20}%;${place(t)}`;
      el.innerHTML = `<b>${esc(x.course.name)}</b>`;
    });
  }
  const blocks = id => [...document.querySelectorAll(`#grid [data-drop="${id}"],#float [data-drop="${id}"]`)];
  // 목록(또는 바꾸기 전 분반 자리)에서 시간표로 블록을 날려 보냄
  function land(id, from) {
    const targets = blocks(id), mini = $('mini'), low = innerHeight - (mini.offsetHeight || 0);
    flying.add(id);
    Promise.all(targets.map((el, i) => {
      el.classList.add('flying');
      const box = el.getBoundingClientRect(), seen = box.bottom > 52 && box.top < low;
      return M.fly(el, from[i] || from[0], seen ? box : $('minitext').getBoundingClientRect(), i * 60, !seen);
    })).then(() => { flying.delete(id); blocks(id).forEach(el => el.classList.remove('flying')); });
  }
  function toggle(id, hold) {
    const x = sections.get(id);
    if (x.course.batch) return toast('학교가 일괄신청한 과목이라 뺄 수 없어요.', '분반 고치기', openBatch);
    const wall = fixed().find(y => P.meet(x, y)); if (wall && !s.picks.includes(id)) return toast(`일괄신청된 ${josa(wall.course.name, '과', '와')} 시간이 겹쳐요.`);
    let from = null; const was = shot();
    const c = x.course.id, off = (k, v) => { s.cond[k] = s.cond[k].filter(y => y !== v); };
    s.cond = P.clone(s.cond); turn++; waiting.clear(); trial = null; if (hold) s.tipped = true;
    if (s.picks.includes(id)) { // 직접 뺀 과목은 다시 짤 때 넣지 않음
      blocks(id).forEach(M.vanish); s.picks = s.picks.filter(p => p !== id); off('lock', c); off('must', c); off('again', c); if (s.built || x.course.type === '전공필수') s.cond.ban = [...new Set([...s.cond.ban, c])];
      toast(`${josa(x.course.name, '을', '를')} 뺐어요.`, '되돌리기', undo(was));
    }
    else {
      const hit = clash(x), swap = picked().find(p => p.course.code === x.course.code);
      if (hit) return toast(`${josa(hit.course.name, '과', '와')} 시간이 겹쳐요.`);
      const old = taken().get(c); if (old && !old.fail && !swap) {
        if (s.cond.again.length >= AGAIN) return toast(`재수강은 한 학기에 ${AGAIN}과목까지 할 수 있어요.`);
        s.cond.again = [...new Set([...s.cond.again, c])];
      }
      if (!swap && cost(x.course) && total() + cost(x.course) > s.limit) return toast(`담으면 신청 가능한 ${s.limit}학점을 넘어요.`);
      from = swap ? blocks(swap.id).map(b => b.getBoundingClientRect()) : hold ? null : [document.querySelector(`[data-sec="${id}"]`).getBoundingClientRect()];
      off('ban', c); if (x.host && !s.cond.open.includes('*')) s.cond.open = [...new Set([...s.cond.open, c])]; s.cond.lock = [...new Set([...s.cond.lock, c])];
      if (swap) tones.set(x.course.id, tones.get(swap.course.id));
      s.picks = s.picks.filter(p => p !== swap?.id).concat(id);
      if (swap) toast(`${x.no}분반으로 바꿨어요.`);
    }
    save(); peek(null); drawGrid(); drawList(); drawTalk(); if (from) land(id, from); else if (hold) blocks(id).forEach(el => M.plop(el)); if (!hold) $('b-' + id)?.focus({ preventScroll: true });
  }

  /* 이벤트 */
  $('year').innerHTML = Array.from({ length: THIS - 2015 }, (_, i) => `<option value="${THIS - i}">${String(THIS - i).slice(2)}학번</option>`).join('');
  $('year').onchange = $('grade').onchange = $('dept').onchange = setProfile;
  $('back').onclick = () => go(view === 'transcript' ? 'profile' : 'start');
  $('next').onclick = () => go(view === 'profile' ? 'transcript' : 'timetable');
  $('file').onchange = e => readFile(e.target.files[0]);
  $('sample').onclick = sample;
  ['dragenter', 'dragover'].forEach(t => $('drop').addEventListener(t, e => { e.preventDefault(); $('drop').classList.add('over'); }));
  ['dragleave', 'drop'].forEach(t => $('drop').addEventListener(t, e => { e.preventDefault(); $('drop').classList.remove('over'); }));
  $('drop').addEventListener('drop', e => readFile(e.dataTransfer.files[0]));
  $('result').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if ('remove' in b.dataset) { s.result = null; s.file = ''; s.limit = rule.base; save(); return drawTranscript(); }
    s.limit += +b.dataset.step; save(); setLimit();
  };
  $('q').oninput = drawList;
  $('chips').onclick = e => { const b = e.target.closest('button'); if (!b) return; filter = b.textContent; $('chips').querySelectorAll('button').forEach(c => c.setAttribute('aria-pressed', c === b)); thumb(); drawList(); $('list').scrollTop = 0; };
  addEventListener('resize', () => { if (view === 'timetable') thumb(); if (!small.matches && $('menu').open) $('menu').close(); });
  addEventListener('scroll', () => { if (!small.matches && $('menu').open) $('menu').close(); }, { passive: true });
  document.querySelectorAll('[data-open]').forEach(b => b.onclick = () => openMenu(b.dataset.open));
  $('list').addEventListener('toggle', e => { if (e.target.dataset.alt) altOpen[e.target.open ? 'add' : 'delete'](e.target.dataset.alt); }, true);
  $('list').onclick = e => { const b = e.target.closest('button'); if (b) toggle(b.closest('.sec').dataset.sec); };
  if (matchMedia('(hover:hover)').matches) {
    $('list').onmouseover = e => peek(e.target.closest('.sec')?.dataset.sec || null);
    $('list').onmouseleave = () => peek(null);
  }
  new ResizeObserver(() => document.body.style.setProperty('--sheet', $('talk').offsetHeight + 'px') || drawTip()).observe($('talk')); // 휴대폰에서 대화창이 탭을 가리지 않게 함
  const redo = lead => { trial = null; if (s.built) make(lead); else { save(); drawGrid(); drawList(); drawTalk(); } };
  $('tabs').onclick = e => { const b = e.target.closest('button'); if (b) setTab(b.dataset.tab); };
  $('composer').onsubmit = e => { e.preventDefault(); clearTimeout(quiet); heard = ''; submit($('say').value); };
  $('say').onkeydown = e => { if (e.key === 'Enter' && e.isComposing) e.preventDefault(); }; // 한글 조합 중 Enter는 보내지 않음
  $('say').oninput = guess;
  $('mic').onclick = () => { if (live) return voice.stop(); voice.start().catch(e => { if (e?.code === 'dismissed') return; $('mic').hidden = e?.code !== 'network'; toast('마이크를 쓸 수 없어요. 글로 적어주세요.'); }); };
  $('condmore').onclick = () => { $('condbox').classList.toggle('open'); fitConds(); };
  new ResizeObserver(fitConds).observe($('condbox'));
  document.addEventListener('click', e => { // 펼친 목록은 바깥을 누르면 접힘
    if (!e.target.isConnected) return;
    if ($('condbox').classList.contains('open') && !e.target.closest('#condbox')) { $('condbox').classList.remove('open'); fitConds(); }
    if (!trial && $('ideas').classList.contains('open') && !e.target.closest('#ideas')) openIdeas(false);
  });
  $('conds').onclick = e => { const b = e.target.closest('button'); if (!b) return; const was = s.cond, [kind, cut] = b.dataset.cond.split(':'); trial = null; s.cond = P.forget(s.cond, b.dataset.cond); if (kind === 'again') s.picks = s.picks.filter(id => sections.get(id).course.id !== cut); redo(leadOf(was, s.cond)); };
  $('log').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.try) return submit(b.dataset.try);
    if ('all' in b.dataset) return all();
    const [k, id] = b.dataset.act.split(':'); if (k === 'say') return submit(id); if (k === 'core') return openCore(); if (k === 'batch') return openBatch(); if (k === 'choose') return choose(+id); if (k === 'again') return retake(id); if (k === 'goto') return go(id); s.cond = P.clone(s.cond); s.cond[k] = [...new Set([...s.cond[k], id])];
    told(b.textContent); make(k === 'open' ? `${josa(byId(id).name, '을', '를')} 다른 학과 분반으로 넣었어요.` : k === 'except' ? `${josa(byId(id).name, '은', '는')} 조건에서 빼고 넣었어요.` : `${josa(byId(id).name, '은', '는')} 빼고 짰어요.`);
  };
  const all = () => { const add = hints; trial = null; s.tipped = true; s.cond = P.clone(s.cond); s.cond.lock = [...new Set([...s.cond.lock, ...add.map(x => x.course.id)])]; fill([...picked(), ...add], null); speak(`필수 ${add.length}과목을 담았어요.`, [], ['나머지는 어떻게 채울까요?']); };
  $('ideas').onclick = e => { const b = e.target.closest('button'); if (!b) return; if ('more' in b.dataset) return openIdeas(!$('ideas').classList.contains('open')); if (!b.dataset.idea) openIdeas(false); if (b.dataset.idea) tryIdea(+b.dataset.idea, b.getBoundingClientRect()); else endTrial('ok' in b.dataset); };
  $('grid').onclick = $('float').onclick = e => { if (e.target.closest('[data-web]')) { setTab('talk'); return submit('온라인 교양 하나 넣어줘'); } const h = e.target.closest('[data-hold]'); if (h) return toggle(h.dataset.hold, true); const b = e.target.closest('[data-drop]'); if (b) openCard(b.dataset.drop, b.getBoundingClientRect()); };
  $('card').onclick = e => {
    const b = e.target.closest('button'); if (e.target === $('card') || (b && 'close' in b.dataset)) return $('card').close();
    if (!b) return; if (b.dataset.lot) return setLot(b.dataset.lot); $('card').close(); if ('fillcore' in b.dataset) { setTab('talk'); return submit('균필 채워줘'); } if (b.dataset.pick) return toggle(b.dataset.pick, true); if (b.dataset.out) toggle(b.dataset.out, true); else if (b.dataset.swap) toggle(b.dataset.swap, true);
  };
  $('goal').querySelector('[data-k=core]').onclick = openCore;
  $('rehearse').onclick = () => go('live');
  $('store').onclick = () => { const msg = store(); toast(msg, '저장함 보기', () => setTab('keep')); };
  $('keep').onclick = e => {
    const b = e.target.closest('button'); if (!b) return; const id = b.closest('.saved').dataset.id, x = s.saved.find(y => y.id === id);
    if ('del' in b.dataset) { const was = s.saved; s.saved = was.filter(y => y !== x); save(); drawStore(); return toast(`‘${x.name}’ 시간표를 지웠어요.`, '되돌리기', () => { s.saved = was; save(); drawStore(); }); }
    if (same(x.picks, s.picks)) return innerWidth < 1000 && setTab('talk');
    const was = trial?.base || shot(), from = b.closest('.saved').querySelector('.thumb').getBoundingClientRect(); trial = null; s.cond = P.clone(x.cond); s.built = x.built; s.swap = {};
    if (innerWidth < 1000) setTab('talk'); fill(x.picks.map(id => sections.get(id)).filter(Boolean), from); drawTalk(); drawStore(); toast(`‘${x.name}’ 시간표를 열었어요.`, '되돌리기', undo(was));
  };
  $('keep').onchange = e => { const x = s.saved.find(y => y.id === e.target.closest('.saved').dataset.id); x.name = e.target.value.trim() || x.name; e.target.value = x.name; save(); };
  $('fold').onclick = () => { unfold = !unfold; drawFold(); if (!unfold) $('log').scrollTop = 0; };
  document.addEventListener('click', e => { if (e.target.closest('[data-batch]')) openBatch(); });
  $('card').onchange = e => { if (e.target.id === 'lotoff') setLot(null, e.target.checked); };
  $('clear').onclick = () => { const was = trial?.base || shot(); trial = null; $('grid').querySelectorAll('.block').forEach(M.vanish); turn++; waiting.clear(); s.picks = []; s.built = false; s.cond = { ...P.clone(s.cond), lock: [], again: [] }; s.log = []; save(); drawWork(); toast('시간표를 비웠어요.', '되돌리기', undo(was)); };
  $('see').onclick = () => { setTab('talk'); scrollTo(0, 0); };

  /* 첫 화면 이야기에 쓰는 과목: 서로 다른 학과의 12과목. 앞의 7과목은 시간표에 들어가고 5과목은 이미 들은 과목 */
  {
    const year = THIS - 1, demo = [], past = [], seen = new Set(), day = t => demo.reduce((a, d) => a + d.x.times.filter(y => y.day === t).length, 0);
    const pool = dept => K.view({ year, dept, grade: 2 }).own.filter(c => /^전공/.test(c.type) && c.credit > 1 && c.name.length < 9 && !/[:A-Z]/.test(c.name) && !seen.has(c.name)).flatMap(c => c.sections.map(x => ({ c, x })));
    // 일주일에 한 번인 수업만 골라 요일에 고르게 놓음: 같은 이름이 두 번 보이면 중복으로 오해함
    for (const dept of ['컴퓨터공학과', '경영학부', '패션디자인학과', '호텔관광경영학전공', '국어국문학과', '화학과', '경제학과', '교육학과', '물리천문학과', '기계공학과', '역사학과', '영어영문학전공', '외식경영학전공', '회화과', '무용과', '행정학과', '식물생명공학전공', '산업디자인학과', '영화예술학과']) {
      if (demo.length === 7) break;
      const it = pool(dept).filter(({ x }) => x.times.length === 1 && x.times.every(t => t.to <= 1080 && t.to - t.from >= 90 && t.to - t.from <= 180 && day(t.day) < 2) && !demo.some(d => P.meet(d.x, x))).map(d => ({ ...d, load: day(d.x.times[0].day), row: demo.filter(o => Math.abs(o.x.times[0].from - d.x.times[0].from) < 90).length })).sort((a, b) => a.load - b.load || a.row - b.row)[0];
      if (it && (it.load === 0 || new Set(demo.map(d => d.x.times[0].day)).size === 5)) { demo.push({ ...it, dept }); seen.add(it.c.name); }
    }
    for (const dept of ['미디어커뮤니케이션학과', '건축학과', '음악과', '식품생명공학전공', '법학과']) { const it = pool(dept)[0]; if (it) { past.push({ ...it, dept }); seen.add(it.c.name); } }
    document.body.style.setProperty('--hours', HOURS);
    $('lines').innerHTML = gridHTML(null);
    M.story({
      story: $('story'), stage: $('stage'), lines: $('lines'), holder: $('pieces'), caps: [$('cap0'), $('cap1'), $('cap2')], open: OPEN, span: SPAN,
      items: [...demo.map((d, i) => ({ name: d.c.name, tag: d.dept, color: TINT[i], times: d.x.times })),
        ...past.map((d, i) => ({ name: d.c.name, tag: d.dept, color: TINT[(i + 3) % 8], gone: true }))],
    });
  }

  // '시작하기'를 누르면 소개 장면이 저절로 재생된 뒤 학년 고르기로 넘어감. 재생 중에 한 번 더 누르면 건너뜀
  let playing = 0;
  const stopShow = () => { cancelAnimationFrame(playing); playing = 0; $('navstart').textContent = '시작하기'; };
  function playShow() {
    const top = scrollY, len = $('story').offsetHeight - $('stage').offsetHeight, t0 = performance.now(),
      // [시각(ms), 장면 위치]. 모이기, 들은 과목 빠지기, 시간표에 들어가기가 1.7초씩이고 장면마다 움직인 뒤 잠깐 멈춤 (motion.js의 KEYS와 맞춤)
      STEPS = [[0, .03], [1000, .28], [1700, .4], [2700, .56], [3400, .66], [4600, .9], [6100, .93]];
    $('navstart').textContent = '건너뛰기';
    const step = now => {
      const t = now - t0, i = STEPS.findIndex(x => x[0] > t); if (view !== 'start') return stopShow();
      if (i < 0) { stopShow(); location.hash = 'profile'; return; }
      const [a, p] = STEPS[i - 1] || STEPS[0], [b, q] = STEPS[i], k = (t - a) / (b - a), e = k < .5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2;
      scrollTo(0, Math.max(top, len * (p + (q - p) * e))); playing = requestAnimationFrame(step);
    };
    playing = requestAnimationFrame(step);
  }
  for (const id of ['go', 'navstart']) $(id).addEventListener('click', e => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || view !== 'start') return;
    if (playing) { stopShow(); return; } // 링크 그대로 학년 화면으로
    if (M.still() || scrollY > innerHeight) return;
    e.preventDefault(); playShow();
  });
  for (const type of ['wheel', 'touchstart', 'keydown']) addEventListener(type, e => { if (playing && !(type === 'keydown' && /^(Enter| |Tab|Shift)$/.test(e.key)) && !e.target.closest?.('#navstart')) stopShow(); }, { passive: true }); // 직접 움직이면 재생을 멈춤

  const boot = d => {
    let old; try { old = JSON.parse(localStorage.getItem(STORE)); } catch {}
    s = { ...fresh(), ...(old || d || {}) }; s.cond = P.clone(s.cond);
    s.year ||= s.grade ? THIS - s.grade + 1 : THIS;
    if (s.dept && !K.depts(s.year).some(c => c.list.some(d => d.name === s.dept))) { s = fresh(); s.year = THIS; } // 지금 없는 학과로 저장된 기록은 새로 시작
    load(); const had = s.picks.length; s.picks = s.picks.filter(id => sections.has(id));
    if (had > s.picks.length) Object.assign(s, { cond: P.blank(), built: false, log: [], swap: {} }); // 강의 자료가 바뀌었으면 조건부터 다시
    addEventListener('hashchange', route); route();
  };
  window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data);
}
