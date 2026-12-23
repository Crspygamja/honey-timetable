// 음성 입력. 쓸 수 있는 방법을 찾아 같은 모양으로 돌려주고, 없으면 null
{
  // 음성 인식이 모르는 학교 말을 비슷한 소리로 적은 것을 바로잡음. 새로 찾으면 여기에 더하면 됨
  const DAY = '(?:[월화수목금]요일|[월화수목금]+|요일|우주)';
  const HEARD = [
    [/조용필|조\s?균필|군필|규필|귤필|균빌|균피(?=[\s은는을를도이]|$)|균\s필|큔필|윤필|견필|균핀|균질/g, '균필'],
    [new RegExp(`(${DAY}\\s*(?:은|는|도|을|를|이랑|에)?\\s*)(?:공간|공감|공항|공광|공각|곤강|공관|공갱|콩강)`, 'g'), '$1공강'],
    [/(?:공간|공감|공항|공광|콩강)(?=(?:으로|을|를|은|도)?\s*(?:만들|해\s?줘|해줘|하고|원해|싫|취소|있|없|좋|어때))/g, '공강'],
    [/전\s필|절필|천필|전빌/g, '전필'], [/(전공|교양)\s?(?:필소|피수|필쑤|필승|실수)/g, '$1필수'], [/전공\s?(?:선택|선텍|선태|손택)/g, '전공선택'], [/전공\s?(?:기초|기조|키초)/g, '전공기초'],
    [/(?:고양|교향|교앙|규양)(?=(?:으로|을|를|은|이|도|만)?(?:\s|$))/g, '교양'],
    [/팀\s플|팀풀|팀\s풀|팀불|티플|팀블/g, '팀플'], [/제수강|재\s수강|세수강/g, '재수강'], [/꿀깡|꿀간(?=\s|$)|굴강/g, '꿀강'], [/영강(?=\s|$|은|이|을)/g, '연강'],
    [/(\d|[일이삼사오육칠팔구십])\s*(?:학전|악점|학정|각점)/g, '$1학점'], [/(\d|[일이삼사오육칠팔구십])\s*(?:분만|분방|분판|문반|붐반)/g, '$1분반'], [/일괄\s?(?:신청|신정|심청)|일관\s?신청|일갈\s?신청/g, '일괄신청'], [/(?:배정|배전|베정)(?=(?:된|받은)\s*분[반만방])/g, '배정'], [/(배정(?:된|받은)\s*)분[만방]/g, '$1분반'],
    [/(?:여섯|녀석|여성|요석|여석)(?=(?:이|은|도)?\s*(?:없|다\s?찼|있))/g, '여석'],
  ];
  const parts = s => [...String(s).normalize('NFKC').toLowerCase().replace(/[^가-힣a-z0-9]/g, '')].flatMap(ch => { const c = ch.charCodeAt(0) - 0xac00; return c < 0 || c > 11171 ? [ch] : [`a${Math.floor(c / 588)}`, `b${Math.floor(c % 588 / 28)}`, ...(c % 28 ? [`c${c % 28}`] : [])]; });
  const apart = (a, b) => { let row = b.map((_, i) => i + 1); row.unshift(0); a.forEach((x, i) => { let up = row[0]; row[0] = i + 1; for (let j = 1; j <= b.length; j++) { const old = row[j]; row[j] = Math.min(old + 1, row[j - 1] + 1, up + (x !== b[j - 1])); up = old; } }); return row[b.length]; };
  const END = /(이랑|랑|하고|부터|까지|으로|로|을|를|은|는|이|가|도|만|과|와)$/, seen = new Map();
  // names: 이 학생이 말할 만한 과목 이름. '공업 수악 일'처럼 소리가 거의 같은 말만 과목 이름으로 바꿈
  function fix(text, names = []) {
    let out = String(text); for (const [from, to] of HEARD) out = out.replace(from, to);
    if (!names.length) return out;
    const flat = s => s.replace(/[\s·.,()]/g, '').toLowerCase(), words = out.split(/(\s+)/), list = names.map(n => { if (!seen.has(n)) { const k = n.replace(/\(.*?\)|^K-MOOC:/g, ''); seen.set(n, [...new Set([k, k.replace(/\d+$/, ''), k.split(':')[0]])].map(x => [x, parts(x)]).filter(x => x[1].length >= 9)); } return seen.get(n); }).flat();
    for (let i = 0; i < words.length; i += 2) for (let n = 3; n > 0; n--) {
      const run = words.slice(i, i + n * 2 - 1); if (run.length < n * 2 - 1) continue;
      const raw = run.join(''), said = flat(raw), tail = said.match(END)?.[0] || '';
      if (said.length < 3 || list.some(([x]) => flat(x) === said || flat(x) === said.slice(0, -tail.length || undefined))) { if (said.length >= 3) break; continue; }
      let best = null; for (const t of new Set(['', tail])) { const p = parts(t ? said.slice(0, -t.length) : said); for (const [x, q] of list) { if (Math.abs(p.length - q.length) > 3) continue; const far = apart(p, q) / q.length; if (far <= .2 && (!best || far < best.far)) best = { x, t, far }; } }
      if (best) { words.splice(i, run.length, best.x + best.t); break; }
    }
    return words.join('');
  }
  // on: { partial(말하는 중인 마디), final(끝난 마디), state(듣는 중인지) }
  async function open(on) {
    if (window.claude?.use) { // claude.ai 안에서 열렸을 때
      const d = await window.claude.use('dictation').catch(() => null);
      if (!d) return null;
      d.onPartial(({ text }) => on.partial(text)); d.onFinal(({ text }) => on.final(text));
      let wanted = false, born = 0, quick = 0;
      const again = () => d.start().then(() => { born = Date.now(); }, () => { wanted = false; on.state(false); });
      d.onState(({ state, reason }) => { // 조용해서 저절로 꺼지면 다시 켬. 사람이 끄거나 창이 가려져 꺼졌으면 그대로 둠
        if (state === 'listening') return on.state(true); if (state !== 'idle') return;
        quick = Date.now() - born < 1500 ? quick + 1 : 0;
        if (wanted && quick < 3 && !/stopped|hidden|granted|denied/.test(reason || '') && !document.hidden) return again();
        wanted = false; on.state(false);
      });
      return { start: () => { wanted = true; quick = 0; born = Date.now(); return d.start().catch(e => { wanted = false; throw e; }); }, stop: () => { wanted = false; return d.stop(); } };
    }
    const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Speech) return null;
    let r = null, wanted = false, born = 0, quick = 0;
    const best = list => on.pick ? on.pick(list) : list[0]; // 후보 문장 가운데 뜻이 통하는 것
    const listen = (ok, no) => {
      r = new Speech(); r.lang = 'ko-KR'; r.interimResults = true; r.maxAlternatives = 5;
      r.continuous = !/Android/.test(navigator.userAgent); // 안드로이드 크롬은 이어 듣기에서 같은 말을 되풀이해, 한 마디씩 듣고 다시 켬
      r.onstart = () => { born = Date.now(); on.state(true); ok?.(); };
      r.onerror = e => { if (e.error !== 'no-speech' && e.error !== 'aborted') { wanted = false; no?.({ code: e.error }); } };
      // 브라우저가 조용하다고 스스로 끄면 다시 켬. 켜자마자 꺼지기를 되풀이하면 멈춤
      r.onend = () => { quick = Date.now() - born < 800 ? quick + 1 : 0; if (wanted && quick < 3) return listen(); wanted = false; on.state(false); };
      r.onresult = e => {
        let live = '';
        for (let i = e.resultIndex; i < e.results.length; i++) e.results[i].isFinal ? on.final(best([...e.results[i]].map(x => x.transcript))) : live += e.results[i][0].transcript;
        if (live) on.partial(live);
      };
      try { r.start(); } catch (e) { wanted = false; on.state(false); no?.({ code: e.name }); }
    };
    return { start: () => new Promise((ok, no) => { wanted = true; quick = 0; listen(ok, no); }), stop: async () => { wanted = false; r?.stop(); } };
  }
  if (typeof module !== 'undefined') module.exports = { fix }; else window.Voice = { open, fix };
}
