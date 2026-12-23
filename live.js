// 수강신청 당일 도우미. 학교 신청 화면 옆에 띄워두고 씁니다. 학교 사이트에는 접속하지 않습니다.
// 1바퀴: 관심과목을 순서대로 신청하며 "여석 없어"라고 말하면 대안을 적어두고 다음으로 넘어감. 2바퀴: 적어둔 대안만 신청하고, 또 없으면 다음 대안
{
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), pad = n => String(n).padStart(3, '0'), flat = s => String(s).replace(/[^가-힣a-z0-9]/gi, '').toLowerCase();

  /* 말 알아듣기: 한 문장을 [{ act, name, no }]로 바꿈. names는 지금 후보인 과목 이름 */
  const ACTS = [
    ['full', /(여석|여섯|여성|녀석|요석|역석|자리).{0,5}(없|안)|없(어|네|대|다|음|습)|마감|꽉|찼|못\s*(잡|했|넣)|실패|안\s*(돼|되|됐|잡)/],
    ['round', /다\s*(했|끝|돌았|신청)|나머지.{0,8}(잡|성공|됐|했)|한\s*바퀴|끝났/],
    ['repeat', /다시\s*(말|알려|한\s*번)|뭐라고|뭐였|몇\s*(분반|번)/],
    ['undo', /되돌|방금.{0,6}(취소|아니)|잘못\s*(눌|말)/], ['skip', /포기|안\s*들을/], ['later', /나중|건너|넘어\s*가|넘길/],
    ['other', /말고|다른\s*(거|것|과목|분반|교양|시간|걸)|별로/], ['got', /잡았|잡혔|성공|됐|되었|신청했|신청\s*완료|담았|넣었|완료/],
  ];
  const NUM = { 일: 1, 이: 2, 삼: 3, 사: 4, 오: 5, 육: 6, 칠: 7, 팔: 8, 구: 9, 십: 10 };
  function nameIn(text, names) { // 이름 전체나 앞부분만 말해도 찾음: '신호 여석 없어' → 신호및시스템
    const t = flat(text); let best = null, len = 0, tie = false;
    for (const n of new Set(names)) { const f = flat(n); let k = f.length; while (k >= 2 && !t.includes(f.slice(0, k))) k--; if (k < 3) for (let j = f.length - 3; j > 0 && t.includes(f.slice(j)); j--) k = f.length - j; if (k < 2 || k < len) continue; if (k === len && best !== n) { tie = true; if (k === f.length) { best = n; tie = false; } continue; } best = n; len = k; tie = false; }
    return tie ? null : best;
  }
  function read(text, names) {
    return String(text).split(/[,.!?]|그리고|근데|그런데|(?<!말고)(?<=고)\s+/).map(part => {
      const name = nameIn(part, names), no = part.match(/(\d+|[일이삼사오육칠팔구십])\s*분반/)?.[1], act = ACTS.find(([, r]) => r.test(part))?.[0] || (name || no ? 'try' : null);
      // '신호랑 딥러닝 여석 없어'처럼 한 번에 여러 과목을 말할 수 있음
      const all = /full|got/.test(act) && name ? [...new Set(part.split(/\s+/).map(w => nameIn(w, names)).filter(Boolean))] : [];
      return act && (all.length > 1 && all.includes(name) ? all : [name]).map(name => ({ act, name, no: no ? NUM[no] || +no : null }));
    }).filter(Boolean).flat();
  }

  /* 귀로 들려줄 말. 마이크가 이 소리를 다시 들어도 명령이 되지 않도록 '없', '잡', '마감' 같은 말은 쓰지 않음 */
  function spoken(x, { days, name = true, code = false }) {
    const clock = m => `${Math.floor(m / 60) % 12 || 12}시${m % 60 ? ` ${m % 60}분` : ''}`, by = new Map();
    x.times.forEach(t => by.set(t.from, [...(by.get(t.from) || []), days[t.day]]));
    return [`${x.host ? `${x.host} ` : ''}${name ? `${x.course.name} ` : ''}${x.no}분반`, code && `학수번호 ${[...x.course.code].join(' ')}`, [...by].map(([m, d]) => `${d.join(', ')}요일 ${clock(m)}`).join(', ') || (x.online ? '온라인' : '')].filter(Boolean).join('. ');
  }

  /* 신청 상황. items: { id: 신청할 분반, first: 원래 분반, state, pass: 싫다고 한 분반 }
     state: todo(아직) | done(잡음) | lost(못 잡아서 id를 대안으로 바꿔 적어둠) | none(지금은 대안이 없음) | skip(포기) */
  function board({ items, gone = [], now = null }, kit) {
    const st = { items, gone, now }, past = [], sec = kit.section, keep = () => { past.push(JSON.stringify(st)); if (past.length > 30) past.shift(); };
    const at = s => st.items.filter(i => i.state === s), first = () => !!at('todo').length; // first: 아직 1바퀴
    const cur = () => { const list = first() ? at('todo') : at('lost'); return list.find(i => i.first === st.now) || list[0] || null; };
    const options = it => { const r = kit.find(sec(it.first), st.items.filter(i => i !== it && !/skip|none/.test(i.state)).map(i => sec(i.id)), [...st.gone, ...(it.pass || []), ...(it.id !== it.first ? [it.id] : [])]); return [...r.same, ...r.other]; };
    const swap = it => { const o = options(it).find(x => x.id !== it.id); if (o) it.id = o.id; it.state = o ? 'lost' : 'none'; return o || null; };
    const step = it => { const i = st.items.indexOf(it); st.now = (st.items.slice(i + 1).find(x => x.state === 'todo') || {}).first || null; }; // 말한 과목의 다음 과목으로
    const settle = () => { if (!first()) for (const it of at('none')) if (!swap(it)) it.state = 'skip'; }; // 다른 과목이 빠져 자리가 났을 수 있으니 한 번 더 찾아봄
    return {
      st, cur, options, at, first,
      full(it = cur()) { // 여석이 없음 → 적어둔 대안. 1바퀴에서 이미 적어둔 과목이면 undefined
        if (!it || (first() && /lost|none/.test(it.state))) return undefined; keep(); const was = it.state; if (!st.gone.includes(it.id)) st.gone.push(it.id);
        const o = swap(it); if (was === 'lost') st.now = it.first; else step(it); settle(); return o;
      },
      other(it = cur()) { if (!it) return null; const o = options(it).find(x => x.id !== it.id); if (!o) return null; keep(); (it.pass ||= []).push(it.id); it.id = o.id; if (it.state !== 'lost') it.state = 'todo'; return o; },
      got(it = cur()) { if (!it) return; keep(); const was = it.state; it.state = 'done'; if (was === 'todo') step(it); else st.now = null; settle(); },
      round() { keep(); for (const i of first() ? at('todo') : at('lost')) i.state = 'done'; st.now = null; settle(); }, // '나머지는 다 잡았어'
      skip(it = cur()) { if (!it) return; keep(); const was = it.state; it.state = 'skip'; if (was === 'todo') step(it); settle(); },
      later(it = cur()) { if (!it) return; keep(); st.items.splice(st.items.indexOf(it), 1); st.items.push(it); st.now = null; },
      go(it) { keep(); if (/done|skip|none/.test(it.state)) { it.state = 'todo'; if (st.gone.includes(it.id)) swap(it); } st.now = it.first; },
      take(it, id) { keep(); if (it.state !== 'lost') it.state = 'todo'; it.id = id; st.now = it.first; },
      undo() { const o = past.pop(); if (!o) return false; const b = JSON.parse(o); st.items = b.items; st.gone = b.gone; st.now = b.now; return true; },
      get begun() { return st.gone.length > 0 || st.items.some(i => i.state !== 'todo' || i.id !== i.first); },
    };
  }

  /* 화면 */
  let root, kit, b, loud = true, hot = false, off = false, voiceSay = { text: '', until: 0 }, ear = { acted: 0, at: 0, act: '' }, tapped = 0;
  const $ = k => root.querySelector(`[data-l="${k}"]`), sec = id => kit.section(id), title = x => `${x.host ? `${x.host} ` : ''}${x.course.name} ${x.no}분반`, where = x => [x.prof, kit.slot(x), x.room].filter(Boolean).join(' · ');
  const names = () => b.st.items.flatMap(i => [sec(i.id).course.name, sec(i.first).course.name]);
  const tags = (x, it) => [it.id !== it.first && x.id === it.id ? `${title(sec(it.first))} 대신` : '', x.rule ? `${x.rule} 조건과 달라요` : ''].filter(Boolean).map(t => `<em>${esc(t)}</em>`).join('');

  const code = x => `<div class="l-code"><div><small>학수번호</small><b>${esc(x.course.code)}</b></div><div><small>분반</small><b>${pad(x.no)}</b></div>${x.host ? `<div class="l-host"><small>개설학과</small><b>${esc(x.host)}</b></div>` : ''}</div>`;
  const ruleOf = (it, id) => b.options({ ...it, id: it.first }).find(o => o.id === id)?.rule;
  function draw(fresh) {
    const it = b.cur(), one = b.first(), done = b.at('done'), lost = [...b.at('lost'), ...b.at('none')], all = b.st.items.length, turn = one && it ? b.st.items.indexOf(it) + 1 : 0;
    $('count').textContent = `${done.length} / ${all}과목 잡음`; $('undo').hidden = $('reset').hidden = !b.begun;
    if (it) {
      const x = sec(it.id);
      $('now').className = `l-now${one ? '' : ' swap'}`;
      $('now').innerHTML = `<p class="l-lead">${one ? `1바퀴 · ${turn}번째 과목` : `2바퀴 · 못 잡은 과목 ${lost.length}개 남음`}</p><h2>${esc(x.course.name)}</h2>${code(x)}<p class="l-where">${esc(where(x))}</p>${one ? '' : `<p class="l-tags">${tags({ ...x, rule: ruleOf(it, x.id) }, it)}</p>`}
        <div class="l-do"><button type="button" class="yes" data-act="got">잡았어요</button><button type="button" class="no" data-act="full">여석 없어요</button></div>
        <div class="l-more">${one ? '<button type="button" data-act="round">나머지 다 잡았어요</button>' : '<button type="button" data-act="other">다른 걸로</button>'}<button type="button" data-act="later">나중에 할게요</button><button type="button" data-act="skip">포기할게요</button></div>`;
      const opts = one ? [] : b.options(it).filter(o => o.id !== it.id).slice(0, 5);
      $('next').innerHTML = one ? '' : opts.length ? `<h3>이것도 여석이 없으면</h3><ul>${opts.map(o => `<li><div><b>${esc(title(o))}</b><span>${esc(o.course.code)}-${pad(o.no)} · ${esc(where(o))}</span>${tags(o, it)}</div><button type="button" data-take="${o.id}">이걸로</button></li>`).join('')}</ul>` : '<h3>이게 마지막 대안이에요</h3>';
      if (fresh && !matchMedia('(prefers-reduced-motion: reduce)').matches) $('now').animate([{ transform: 'translateY(14px) scale(.98)', opacity: .3 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.2,.9,.3,1.1)' });
    } else {
      const same = done.length === all && done.every(i => i.id === i.first), credit = done.reduce((a, i) => a + (sec(i.id).course.free ? 0 : sec(i.id).course.credit), 0), miss = b.at('skip').filter(i => /필수$/.test(sec(i.first).course.type)).map(i => sec(i.first).course.name);
      $('now').className = 'l-now end'; $('now').innerHTML = `<p class="l-lead">${credit}학점</p><h2>${all}과목 중 ${done.length}과목을 잡았어요</h2><p class="l-where">학교 화면의 수강신청내역에도 있는지 꼭 확인하세요.${miss.length ? ` 못 잡은 필수 과목(${esc(miss.join(', '))})은 수강 변경 기간에 다시 확인하세요.` : ''}</p>${same || !done.length ? '' : '<div class="l-do"><button type="button" class="yes" data-act="apply">내 시간표에 반영하기</button></div>'}`; $('next').innerHTML = '';
    }
    // 못 잡은 과목: 1바퀴 동안 쌓이고, 2바퀴에서 이 번호대로 신청함
    $('lost').hidden = !it || (!lost.length && !b.begun); $('lost').classList.toggle('go', !one);
    $('lost').innerHTML = `<h3>${one ? '한 바퀴 돈 뒤 신청할 과목' : '이제 이것만 신청하세요'}<small>${lost.length}개</small></h3>${lost.length ? `<ol>${lost.map(i => { const x = sec(i.id), was = title(sec(i.first)); return `<li class="${i === it ? 'on' : ''}"><button type="button" ${i.state === 'none' ? 'disabled' : `data-go="${i.first}"`}><s>${esc(was)}</s>${i.state === 'none' ? '<b>대신할 과목이 없어요</b>' : `<b>${esc(x.course.name)}</b>${code(x)}<span>${esc(where(x))}</span>`}</button></li>`; }).join('')}</ol>` : '<p>“이 과목 여석 없어”라고 말하면 대신 신청할 번호를 여기에 적어둘게요.</p>'}`;
    $('tip').hidden = b.begun;
    const rest = b.st.items.filter(i => !lost.includes(i));
    $('list').innerHTML = rest.map(i => { const x = sec(i.id), alt = !b.begun && b.options(i)[0]; return `<li class="${i.state}${i === it ? ' on' : ''}"><button type="button" data-go="${i.first}"><b>${esc(title(x))}</b><span>${i.state === 'done' ? '잡았어요' : i.state === 'skip' ? '못 잡았어요' : esc(`${x.course.code}-${pad(x.no)} · ${kit.slot(x)}`)}</span>${b.begun ? '' : `<span class="l-back">${alt ? `여석 없으면 ${esc(title(alt))} (${esc(alt.course.code)}-${pad(alt.no)})` : '대신할 과목이 없어요'}</span>`}</button></li>`; }).join('');
    kit.save({ ...b.st, key: kit.key, loud });
  }
  const say = t => { $('say').textContent = t; };
  function tell(text) {
    const S = window.speechSynthesis; if (!hot || !loud || !S || !text) return;
    S.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = 'ko-KR'; u.rate = 1.2; const v = S.getVoices().find(v => /^ko/i.test(v.lang)); if (v) u.voice = v;
    voiceSay = { text: flat(text), until: Date.now() + 1500 + text.length * 260 }; u.onend = () => { voiceSay.until = Date.now() + 1500; }; S.speak(u);
  }
  const cue = (lead = '', o = {}) => { const it = b.cur(); tell(it ? `${lead}${spoken(sec(it.id), { days: kit.days, ...o })}` : `${lead}신청할 과목을 모두 봤어요. 내역을 확인하세요.`); };
  // 스피커에서 나온 과목 이름을 마이크가 되받아 들은 것
  const echoed = c => (c.act === 'try' || c.act === 'repeat') && Date.now() < voiceSay.until && (!c.name || voiceSay.text.includes(flat(c.name))) && (!c.no || voiceSay.text.includes(`${c.no}분반`));
  // 버튼, 글, 말이 모두 여기로 모임
  function act(kind, it = b.cur()) {
    if (kind === 'undo') { say(b.undo() ? '방금 한 것을 되돌렸어요.' : '되돌릴 것이 없어요.'); draw(true); return cue('이전으로 갔어요. '); }
    if (kind === 'repeat') return cue('', { code: true });
    if (kind === 'apply') return kit.apply(b.at('done').map(i => i.id));
    if (!it) return;
    const x = sec(it.id), one = b.first(); let lead = '다음은 ', name = true;
    if (kind === 'full') {
      const o = b.full(it); if (o === undefined) return say(`${title(sec(it.first))}은 이미 적어뒀어요.`);
      say(o ? `${title(x)} 여석 없음. ${title(o)}을 적어뒀어요.` : `${title(x)} 대신 들을 과목이 없어요.`);
      if (!one && o) { name = o.course.id !== x.course.id; lead = name ? '대신 ' : ''; }
    }
    else if (kind === 'other') { const o = b.other(it); say(o ? `${title(o)}으로 바꿨어요.` : '더 권할 과목이 없어요.'); lead = '대신 '; }
    else if (kind === 'got') { b.got(it); say(`${title(x)} 잡았어요.`); }
    else if (kind === 'round') { b.round(); say('나머지는 모두 잡은 것으로 적었어요.'); }
    else if (kind === 'skip') { b.skip(it); say(`${title(x)}은 포기했어요.`); }
    else if (kind === 'later') { b.later(it); say(`${title(x)}은 마지막에 할게요.`); }
    if (one && !b.first() && b.cur()) lead = `이제 다시 할 ${b.at('lost').length}과목이에요. `;
    draw(true); cue(b.cur() ? lead : '', { name });
  }
  function run(c) {
    const it = c.name ? b.st.items.find(i => sec(i.id).course.name === c.name) || b.st.items.find(i => sec(i.first).course.name === c.name) : b.cur();
    if (c.act !== 'try') return act(c.act, it || undefined);
    if (!it) return;
    const x = c.no && [sec(it.id), ...b.options(it)].find(o => o.no === c.no && o.course.id === sec(it.first).course.id);
    if (c.no && !x) return say(`${c.no}분반은 다른 과목과 겹치거나 마감이에요.`);
    if (x && x.id !== it.id) b.take(it, x.id); else if (it.state === 'todo' || !b.first()) b.go(it); say(`${title(sec(it.id))} 신청하세요.`); draw(true); cue();
  }
  // 말하는 중에도 '여석 없어', '잡았어'는 끝나기를 기다리지 않고 바로 반영함
  function hear(text, last) {
    if (!b) return; $('hear').textContent = text; const list = read(text, names()); let n = 0;
    for (const c of list) {
      if (echoed(c)) continue;
      const hard = c.act === 'full' || c.act === 'got';
      if (hard && ++n <= ear.acted) continue;
      if (!hard && !last) return; // 앞말의 뜻이 정해질 때까지 기다림
      if (hard) { ear.acted = n; const t = Date.now(), echo = !c.name && c.act === ear.act && t - ear.at < 1500; ear.at = t; ear.act = c.act; if (echo) continue; }
      run(c);
    }
    if (last) { ear.acted = 0; if (!list.length) say('못 알아들었어요. “여석 없어”나 “잡았어”처럼 말해 주세요.'); }
  }

  function open(el, k) {
    root = el; kit = k; loud = k.saved?.loud ?? true;
    const old = kit.saved, ok = old?.items?.length && old.items.every(i => sec(i.id) && sec(i.first)) && old.items.some(i => !kit.skip(i.id)), moved = ok && old.items.some(i => i.state !== 'todo' || i.id !== i.first), fresh = () => ({ items: kit.order().map(x => ({ id: x.id, first: x.id, state: 'todo', pass: [] })), gone: [], now: null });
    b = board(ok && (moved || old.key === kit.key) ? { items: old.items.filter(i => !kit.skip(i.id)), gone: old.gone, now: old.now } : fresh(), kit);
    const list = kit.common(), miss = list.filter(c => !c.no), lots = list.length ? `<p class="l-lots${miss.length ? ' miss' : ''}"><span>${miss.length ? `${esc(miss.map(c => c.name).join(', '))}: 배정된 분반을 넣어야 시간이 정확해요.` : `${esc(list.map(c => `${c.name} ${c.no}분반`).join(', '))}: 학교가 일괄신청해서 여기서는 뺐어요.`}</span><button type="button" data-batch>${miss.length ? '분반 넣기' : '고치기'}</button></p>` : '';
    root.innerHTML = `<div class="l-head"><a href="#timetable">‹ 내 시간표</a><h1 tabindex="-1">수강신청 도우미</h1><b data-l="count"></b></div>${b.st.items.length ? `${lots}<div class="l-body"><div><div class="l-voice" data-l="voice"><button type="button" class="l-mic" data-l="mic" aria-pressed="false"></button><p data-l="vtip"></p><button type="button" class="l-loud" data-l="loud" hidden></button></div><div data-l="now" class="l-now"></div>
      <form class="l-ask" data-l="form" autocomplete="off"><input data-l="text" type="text" maxlength="120" enterkeyhint="send" aria-label="상황 말하기" placeholder="예: 신호및시스템 여석 없어"></form>
      <p class="l-hear" data-l="hear" aria-hidden="true"></p><p class="l-say" data-l="say" role="status"></p><div data-l="next" class="l-next"></div></div>
      <aside><section data-l="lost" class="l-lost" aria-live="polite" hidden></section><div class="l-row"><h3>관심과목 순서</h3><button type="button" data-l="undo">되돌리기</button><button type="button" data-l="reset">처음부터</button></div><p data-l="tip">이 순서대로 관심과목에 담아두세요. 24학점까지 담을 수 있으니, 여석이 없을 때 쓸 분반도 미리 담아두면 더 빨라요.</p><ol data-l="list"></ol></aside></div>` : '<div class="l-now end"><h2>시간표가 비어 있어요</h2><p class="l-where">먼저 시간표를 짜면 신청 순서와 대안을 준비해 드려요.</p></div>'}`;
    if (!b.st.items.length) return;
    $('form').onsubmit = e => { e.preventDefault(); const t = $('text').value.trim(); if (!t) return; $('text').value = ''; ear = { acted: 0, at: 0, act: '' }; hear(t, true); $('hear').textContent = ''; };
    $('mic').onclick = () => { off = hot; kit.mic(); }; $('loud').onclick = () => { loud = !loud; if (!loud) window.speechSynthesis?.cancel(); draw(); listen({ can: true, on: hot }); }; $('undo').onclick = () => act('undo'); $('reset').onclick = () => { b = board(fresh(), kit); say('처음부터 다시 시작해요.'); draw(true); };
    root.onclick = e => {
      const t = e.target.closest('button'); if (!t) return; const d = t.dataset;
      if (d.act) { if (Date.now() - tapped < 350) return; tapped = Date.now(); act(d.act); } // 두 번 눌려 대안을 건너뛰지 않게
      else if (d.take) { b.take(b.cur(), d.take); say(`${title(sec(d.take))}으로 바꿨어요.`); draw(true); }
      else if (d.go) { b.go(b.st.items.find(i => i.first === d.go)); say(''); draw(true); }
    };
    draw(); listen(kit.ear());
  }
  function listen({ can, on }) {
    if (!root || !$('mic')) return;
    if (hot && !on && !off) { say('마이크가 꺼졌어요. 다시 눌러주세요.'); tell('마이크가 꺼졌어요.'); } // 학교 화면을 보고 있어도 알 수 있게 소리로 알림
    const began = on && !hot; hot = on; off = false;
    $('mic').hidden = !can; $('mic').setAttribute('aria-pressed', on); $('mic').textContent = on ? '듣고 있어요' : '음성 켜고 시작하기'; $('voice').classList.toggle('on', on);
    $('vtip').textContent = !can ? '이 화면에서는 음성을 쓸 수 없어요. 컴퓨터의 크롬 브라우저로 열어 주세요.' : on ? '순서대로 신청하면서 “이 과목 여석 없어”, “잡았어”라고 말하세요. 다 돌면 못 잡은 과목만 다시 알려드려요.' : '10시 전에 한 번만 켜두면, 마우스는 학교 화면에 두고 말과 소리로 진행할 수 있어요.';
    $('loud').hidden = !can || !window.speechSynthesis; $('loud').textContent = loud ? '소리 켜짐' : '소리 꺼짐'; $('loud').setAttribute('aria-pressed', loud);
    if (!on) $('hear').textContent = ''; if (began) cue(b.begun ? '' : '첫 과목은 ');
  }
  const api = { read, spoken, board, open, hear, listen };
  if (typeof module !== 'undefined') module.exports = api; else window.Live = api;
}
