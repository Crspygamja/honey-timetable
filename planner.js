// 말 → 조건, 조건 → 시간표. 화면과 무관한 순수 함수만 둡니다.
{
  const DAYS = ['월', '화', '수', '목', '금'];
  const blank = () => ({
    off: [], busy: [], start: null, end: null, lunch: false, days: null, prefer: null, pack: null, // 요일과 시간. pack: tight(빈 시간 없이) | loose(연강 없이)
    team: null, work: null, exam: null, near: false, target: null, lib: null, elect: null, online: null, // 수업 방식과 학점. online: 온라인 교양 수(0은 제외)
    must: [], ban: [], full: [], noProf: [], except: [], lock: [], open: [], again: [], // 과목. again: 재수강할 과목, lock: 직접 담은 과목, open: 다른 학과 분반도 괜찮은 과목('*'는 전부)
  });
  const clone = c => ({ ...blank(), ...JSON.parse(JSON.stringify(c || {})) });
  const tight = s => String(s).normalize('NFKC').toLowerCase().replace(/[\s·.,()]/g, '');
  const hm = m => m % 60 ? `${Math.floor(m / 60)}시 ${m % 60}분` : `${m / 60}시`;
  const put = (list, v) => { if (!list.includes(v)) list.push(v); };
  const drop = (list, v) => { const i = list.indexOf(v); if (i >= 0) list.splice(i, 1); };
  const COUNT = { 하나: 1, 한: 1, 하루: 1, 둘: 2, 두: 2, 이틀: 2, 셋: 3, 세: 3, 사흘: 3, 넷: 4, 네: 4 };

  /* ── 말 → 조건 ── */
  const SPLIT = /[,.!?\n;]+|그리고|근데|그런데|하지만|(?<=싶|싫|좋|없|않|되|쉬|말|주|빼|넣|듣|있|많|적|담|[아어정가청작]하|나|우|키|로\s?하|이|강하)고\s+(?!싶|다\s|전부\s|모두\s|나머지)|(?<=싶|싫|좋|없|않|있|한|은|는)데\s+|(?<=하)되\s+/;
  const NO = /싫|빼(?!곡)|없|말고|않|피하|피해|피할|제외|별로|못\s?|(?:^|\s)안\s|안(들|갈|가|돼|되|좋|듣|해|할|맞|먹)|쉬(?!운|웠|워)|쉴|쉰|공강|비워|비우|비었|비웠|놀|부담|힘들|힘든|줄(이|여|었|인|일)|무리|곤란|어려|어렵|귀찮|무서|질색|극혐|최악|지옥|빡세|버거|스트레스|하지\s?마|지\s?말|아니(야|라|에|고|다)|아닌|ㄴㄴ|노노/;
  const BUSY = /알바|아르바이트|(?<!요)일이\s?있|(?<!요)일(을|도)?\s?(해|하|나가)|일 있|약속|동아리|학원|운동|근무|출근|과외|병원|교회|스터디|연습|근로|인턴|봉사|훈련/, HAVE = /(?<!수\s?)(있어|있음|있거)/;
  const UNDO = /괜찮|나쁘지|상관\s?없|상관\s?안|취소|풀어|돼도|되돌|안\s?싫|(쉬|빼|비우|싫|힘들|어렵|부담)\S*\s?(싶)?지\s?(않|마|말)|(있어|없어|들어|많아|먹어|(?<!안\s?)가|와|해|끝나|늦어|않아)도\s*(상관|괜찮|돼|되|좋)|들어도/;
  // 앞에 이유가 붙은 말: '아침잠이 많아서 오후 위주로'. '몰아서', '붙여서'처럼 방법을 말하는 '서'는 나누지 않음
  const WHY = /^(.*?(?:(?:해|있어|많아|싫어|힘들어|없어|멀어|어려워|무서워|귀찮아|피곤해|좋아|다녀|돼|안\s?와|자|일어나|이라|거라|편이라)서|이라|거라|편이라|니까|으니|때문에|므로|탓에))\s+(.+)$/, TIME = /오전|아침|오후|저녁|(^|\s)밤|\d\s*시|일찍|늦게/;
  const TOPIC = /[월화수목금]\s?(요일|공강)|오전|아침|오후|저녁|\d\s*시|교시|공강|점심|일찍|늦게|팀플|과제|시험|온라인|교양|전공|전필|학점|연강|주\s?\d|이틀|사흘|가까|거리|(하루|날).{0,6}(몰|줄|적)/;


  function times(t) {
    const out = [], re = /(오전|아침|오후|저녁|낮|밤)?\s*(\d{1,2})\s*(?:시|:(?=\d\d))\s*(반|(\d{1,2})\s*분?)?/g;
    let m, half = '';
    t = t.replace(/(\d{1,2})\s*([~\-–])\s*(\d{1,2})\s*시/g, '$1시$2$3시');
    while ((m = re.exec(t))) {
      let h = +m[2]; if (h > 23) continue;
      half = m[1] || half;
      if (/오후|저녁|밤|낮/.test(half) ? h < 12 : !/오전|아침/.test(half) && h < 9) h += 12;
      out.push({ at: h * 60 + (m[3] === '반' ? 30 : +m[4] || 0), tail: t.slice(re.lastIndex, re.lastIndex + 8) });
    }
    return out;
  }
  function daysIn(t) {
    const set = new Set();
    for (const m of t.matchAll(/([월화수목금](?:\s*[,·\/]?\s*[월화수목금])*)\s*(?:요일|공강)/g)) for (const d of m[1]) if (DAYS.includes(d)) set.add(DAYS.indexOf(d));
    for (const m of t.matchAll(/(?:^|\s)([월화수목금]{2,5})(?=\s|에|은|는|만|$)/g)) for (const d of m[1]) set.add(DAYS.indexOf(d));
    return [...set].sort();
  }

  // 음성 인식은 '두 시', '십오 학점'처럼 한글로 적어주기도 함
  const HOUR = { 열두: 12, 열한: 11, 열: 10, 아홉: 9, 여덟: 8, 일곱: 7, 여섯: 6, 다섯: 5, 네: 4, 세: 3, 두: 2, 한: 1 }, TEN = '일이삼사오육칠팔구';
  const digits = t => t.replace(/(열두|열한|열|아홉|여덟|일곱|여섯|다섯|네|세|두|한)\s*시(?!간)/g, (_, h) => HOUR[h] + '시')
    .replace(/([이]?십)?([일이삼사오육칠팔구])?\s*학점/g, (m, ten, one) => ten || one ? `${(ten ? ten.length * 10 : 0) + (one ? TEN.indexOf(one) + 1 : 0)}학점` : m);
  const ADD = /넣|담|확정|고정|추가|들을|듣고|듣는|들어야|신청|잡아|픽스|채워|선택할|할래|할게/, LATER = /나중|미루|미룰|미뤄|다음\s*(학기|해|에)|안\s*들|안\s*넣|안\s*할/;
  const ASK = /뭐|뭔|무엇|무슨|어떤|어느|몇|알려|궁금|있어\s*$|있나/;

  // 과목 이름을 다 말하지 않아도 알아들음: '공업수학' → 공업수학1, '서양철학' → 서양철학:쟁점과토론, '빅데이터' → 인공지능과빅데이터
  // 여럿이 맞으면 들어야 하는 과목, 담은 과목, 이번 학년 과목 순으로 고르고, 그래도 여럿이면 list로 돌려줘 물어봄
  const PLAIN = /^(모두|전부|모든|둘다|전공|교양|필수|선택|기초|균형|균필|과목|수업|강의|분반|시간표?|학점|온라인|인강|오전|오후|아침|저녁|점심|공강|나머지|남은|들어야|할|하는|것|거|들|배정|일괄|신청|학교|학기|학년|학과|과제|시험|팀플|발표|추천|요일|이번|다른|정도|하나|대학|실습|연습|이해|입문|개론)+$/;
  const TAIL = /(이랑|랑|하고|부터|까지|으로|로|을|를|은|는|이|가|도|만|과|와)$/, CALL = /넣|담|추가|들을|들어|듣|신청|할래|할게|빼|뺄|싫|제외|말고|수강|이수|마감|꽉|확정|고정|잡아/;
  function nick(part, courses, { need, picks, grade, no, redo }) {
    if (/교양|균필|온라인|영역|전공\s?(필수|선택|기초)|전필/.test(part)) return null;
    const words = part.split(/\s+/).filter(Boolean), call = CALL.test(part);
    for (let n = Math.min(3, words.length); n > 0; n--) for (let i = 0; i + n <= words.length; i++) {
      const run = words.slice(i, i + n), raw = tight(run.join(''));
      for (const w of new Set([raw, raw.replace(TAIL, '')])) {
        if (w.length < 2 || PLAIN.test(w)) continue;
        const hit = [], solo = n === 1 && i === 0 && /^(\S+)\s*(과목|수업|관련\s?과목)?\s*(하나|좀|도)?\s*(넣|담|추가|들을|듣고)/.test(words.slice(1).length ? `_ ${words.slice(1).join(' ')}` : ''); // '영어 넣어줘'처럼 그 말뿐이면 두 글자도 과목 이름으로 봄
        for (const c of courses) {
          const name = tight(c.name).replace(/^k-mooc:/, ''); if (!name.includes(w)) continue;
          const near = name.replace(/\d+$/, '') === w || name.split(/:|및/)[0] === w, vital = need.includes(c.id), mine = c.sections.some(s => picks.includes(s.id));
          if (!near && (!call || (w.length < 3 && !vital && !mine && !solo))) continue;
          hit.push([c, (mine ? no ? 400 : 60 : 0) + (redo && c.taken ? 300 : 0) + (vital ? 100 : 0) + (c.other ? 0 : 40) + (near ? 30 : 0) + (grade && c.grade === grade ? 20 : 0) + (c.taken ? 0 : 10)]);
        }
        if (!hit.length) continue;
        const top = Math.max(...hit.map(h => h[1])), list = hit.filter(h => h[1] === top).map(h => h[0]).filter((c, k, l) => l.findIndex(o => o.name === c.name) === k);
        return { list, rest: [...words.slice(0, i), ...words.slice(i + n)].join(' '), said: run.join(' ').replace(TAIL, '') };
      }
    }
    return null;
  }

  // 말하는 도중에 바로 반영해도 되는 만큼만 돌려줌: 마지막 마디는 서술어가 나왔을 때만 포함
  const settled = text => {
    const at = [...String(text).matchAll(new RegExp(SPLIT, 'g'))].at(-1), cut = at ? at.index + at[0].length : 0;
    return /싫|빼|없|않|쉬|쉴|비워|싶|좋|줘|주세|갈래|가고|들을|할래|할게|넣|담|확정|고정|추가|있어|있거|돼|안\s|못|말고|공강|마감|부탁|만들|해요|하자/.test(text.slice(cut)) ? text : text.slice(0, cut);
  };

  // 두루뭉술한 말 → 뜻이 분명한 말. 문장 전체가 그 말일 때만 바꿈
  const PUT = '(?:으로|로)?\\s*(?:좀\\s*)?(?:넣어|담아|추가해|채워|짜|골라|해|만들어)?\\s*(?:줘|주라|줘요|주세요|줄래)?', LOOSE = [
    ['들어야 하는 거 뭐야', '(?:나는?\\s*|난\\s*|이번\\s*(?:학기)?에?\\s*|졸업\\s*하려면\\s*|졸업까지\\s*)*(?:뭐|뭘|무슨\\s*과목을?|어떤\\s*거를?|뭐뭐)\\s*(?:들어야|들으면|들어야만|신청해야)\\s*(?:돼|되|하|해|될까|할까|하지|되지|하나|되나|좋을까|좋아)?(?:요|나요|지|냐|니)?'],
    ['들어야 하는 거 다 넣어줘', '(?:아직\\s*)?안\\s*(?:들은|들었던)\\s*(?:거|것|과목|필수)(?:들)?(?:을|를)?\\s*(?:다|전부|모두)?' + PUT],
    ['알아서 짜줘', '(?:아무\\s*거나|아무렇게나|좋은\\s*(?:거|걸|것|과목)|괜찮은\\s*(?:거|걸|것)|니\\s*맘대로|네\\s*맘대로|맘대로|마음대로|적당히|적당하게)' + PUT],
    ['알아서 짜줘', '(?:부탁해|맡길게|해|해봐|해\\s?줘|해\\s?주세요|시작해|시작)(?:요)?'],
    ['학점 줄여줘', '(?:조금만|적게|덜|적당히만|가볍게)\\s*(?:듣|들을|들었|넣)\\S*(?:\\s*(?:싶\\S*|좋겠\\S*|거야|래))?'],
    ['학점 줄여줘', '(?:안\\s*)?(?:빡세지|빡빡하지|힘들지)\\s*않게' + PUT], ['학점 줄여줘', '(?:널널|널럴|여유\\s?롭|여유\\s?있|느긋|가볍|헐렁)(?:하게|게|한\\s*걸로|한\\s*시간표|하게\\s*듣고\\s*싶어)' + PUT],
    ['꽉 채워줘', '(?:최대한\\s*|가능한\\s*)?(?:많이|꽉꽉?|풀로|빡세게|최대로)\\s*(?:듣|들을|들었|넣|채)?\\S*(?:\\s*(?:싶\\S*|좋겠\\S*|거야|래|줘))?'], ['꽉 채워줘', '학점\\s*(?:좀\\s*)?(?:늘려|올려|더\\s*채워)\\s*(?:줘|주세요)?'],
    ['학교 적게 갈래', '(?:학교\\s*)?(?:덜|적게|조금만)\\s*(?:가고|나가고)\\s*싶\\S*'], ['학교 적게 갈래', '학교\\s*(?:가기|나가기)\\s*(?:싫|귀찮)\\S*'],
    ['나머지는 교양으로 채워줘', '교양(?:을|만)?\\s*(?:많이|위주로|최대한\\s*많이|만)' + PUT], ['교양 하나 넣어줘', '교양\\s*(?:아무\\s*거나|아무거나\\s*하나)' + PUT],
    ['온라인 교양 하나 넣어줘', '집에서\\s*(?:듣는|들을\\s*수\\s*있는)\\s*(?:거|걸|것|수업|과목|강의)(?:를|을)?\\s*(?:하나)?' + PUT], ['교양 하나 더 넣어줘', '(?:과목\\s*)?(?:하나|한\\s*(?:개|과목))?\\s*더' + PUT],
  ].map(([to, re]) => [to, new RegExp(`^(?:음+|어+|아+|그냥|그럼|일단|제발|그러면)?\\s*${re}\\s*$`)]);
  const loose = t => { const x = String(t).trim().replace(/[?.!~ㅋㅎㅠㅜ]+$/g, '').trim(); return LOOSE.find(([, re]) => x.length > 1 && re.test(x))?.[0] || t; };

  // '금요일에 균필 넣어줘', '오프라인 교양', '화요일 오후에 전공선택': 더할 과목이 있어야 할 자리. 없으면 null
  function spot(part) {
    if (/공강|쉬|쉴|비워|비우|말고|빼|싫/.test(part)) return null;
    const days = daysIn(part), face = /오프라인/.test(part), half = part.match(/오전|아침|오후|저녁/)?.[0], hour = part.match(/(?:(오전|오후|저녁)\s*)?(\d{1,2})\s*시\s*(이후|부터|넘어|뒤|이전|전|까지)?/);
    let from = null, to = null;
    if (hour) { let h = +hour[2]; if (h < 9 && hour[1] !== '오전') h += 12; const m = h * 60; if (/이전|전|까지/.test(hour[3] || '')) to = m; else { from = m; if (!hour[3]) to = m + 60; } }
    else if (half) { if (/오전|아침/.test(half)) to = 720; else from = half === '저녁' ? 1020 : 720; }
    return days.length || face || ((from || to) && /에|수업|과목/.test(part)) ? { days, from, to, once: !!hour && !hour[3] } : null;
  }
  // x가 말한 자리에 맞는 분반인지. 온라인은 요일이 없으니 맞지 않음
  const fits = (x, w) => !w || (x.times.length > 0 && !x.online && x.times.every(t => (!w.days.length || w.days.includes(t.day)) && (w.once ? t.from >= w.from && t.from < w.to : (!w.from || t.from >= w.from) && (!w.to || t.to <= w.to))));

  // cond를 바꾸지 않고 새 조건을 돌려줌. miss: 알아듣지 못한 말
  // req: 지금 권하는 전공필수, hints: 윤곽으로 보이는 과목 (id). add: 바로 담을 과목, only: 담는 말만 했는지, ask: 전공필수가 뭔지 물었는지
  function understand(text, cond, { courses, picks = [], req = [], need = req, hints = [], grade = 0 }) { // need: 전공기초와 교양필수까지, 지금 들어야 하는 과목 모두
    const c = clone(cond), miss = [], names = [...courses].sort((a, b) => b.name.length - a.name.length), bare = x => tight(x.name.replace(/\(.*?\)/g, '').replace(/^K-MOOC:/i, '')) || tight(x.name); // '졸업작품(P/NP)'은 '졸업작품'으로도 알아들음
    const profs = [...new Set(courses.filter(x => !x.other).flatMap(x => x.sections.map(s => s.prof)).filter(p => p.length > 1))];
    let hits = 0, web = 0, rest = 0, plus = 0, major = null, core = '', save = false, reset = false, go = false, ask = false, plain = 0, none = false, must = false, retake = ''; const vague = []; let where = null; const add = [], from = {}; // from: 콕 집어 말한 개설 학과
    text = digits(String(loose(text))).replace(/(이고|하고|이랑|랑|이며|에다가?|그리고)\s+(?=온라인|이\s?러닝|e\s?-?\s?러닝|사이버|비대면|인강|원격|무크|mooc)/gi, '$1, '); // '수요일 공강이고 온라인 교양 두 개'
    // '전공선택이랑 교양 하나씩 넣어줘'는 두 부탁으로 나눔
    text = text.replace(/전선(?=\s|이|은|을|도|\d|$)/g, '전공선택').replace(/(전공\s?선택|전공\s?필수|균필|교양)\s*(?:과목)?\s*(?:이랑|랑|하고|과|와)\s+((?:전공\s?선택|전공\s?필수|균필|교양)\S*)\s+([^,.]+)$/, '$1 $3, $2 $3')
      .replace(/((?:짜|주|비우|빼|넣|담|채우|하|쉬|싫)고)\s+(?=전공|교양|균필|필수|나머지|남은|들어야|꼭)/g, '$1, ').replace(/전공(\s?선택)?\s*말고\s+(?=교양|균필)/g, '').replace(/꿀강(의)?/g, '꿀교양').replace(/공강(에|에다|이고|이랑)\s+(?=\S.*(넣|담|추가))/g, '공강, ');
    text = text.replace(/(온라인|이\s?러닝|비대면)\s*(말고|빼고|아닌|이?\s*아니고|대신)\s*(오프라인|대면)?(으로|로)?/g, '오프라인 ').replace(/(?<!비)대면(으로|로)?(?=\s|수업|강의)|현장\s?강의/g, '오프라인 ').replace(/오프라인\s*오프라인/g, '오프라인');
    if (!/전공|교양|균필|온라인/.test(text)) text = text.replace(/(최대한|가능한\s?한?)\s*많이\s*(넣|담|들|채)[^\s,.]*/g, '꽉 채워줘');
    const hold = list => list.forEach(id => { drop(c.ban, id); put(c.lock, id); put(add, id); });
    text = text.replace(/(이|가)?\s*아니면\s*(안\s*(돼|되)|싫)\S*/g, '만 듣고 싶어').replace(/없으면\s*(안\s*(돼|되)|싫)\S*/g, '꼭 넣어줘').replace(/(오전|아침|오후|저녁)\s*[,·/]\s*(?=오전|아침|오후|저녁)/g, '$1이랑 ');
    const queue = String(text).split(SPLIT).map(x => (x || '').trim()), reasons = new Set();
    while (queue.length) {
      let part = queue.shift(); if (part.length < 2) continue;
      const why = part.match(WHY);
      if (why && TOPIC.test(why[2]) && !names.some(x => tight(why[1]).includes(bare(x)))) {
        let [, head, tail] = why; const ds = daysIn(head), carry = ds.length && !daysIn(tail).length && TIME.test(tail) ? ds.map(d => `${DAYS[d]}요일 `).join('') : '';
        // '월요일은 알바가 있어서 오후에만': 이유가 아니라 부탁한 시간대로 비움
        queue.unshift(...(carry && !TIME.test(head) ? [] : [head]), carry + tail); reasons.add(head); continue;
      }
      const reason = reasons.has(part); if (reason && !TIME.test(part) && !daysIn(part).length && !/싫|빼|점심|잠/.test(part)) continue; // '집이 멀어서'는 그 자체로는 부탁이 아님
      let hit = false; const ok = () => { hit = true; };
      if (/처음부터|초기화|리셋/.test(part) || (/(전부|다|싹)\s*(지워|빼|비워)/.test(part) && !daysIn(part).length && !/수업|교양|전공|오전|오후|점심|시\s|교시/.test(part) && !names.some(x => tight(part).includes(bare(x))))) { Object.assign(c, blank()); reset = true; hits++; continue; }

      // 과목 이름과 교수 이름을 먼저 찾아 떼어냄
      const found = [];
      for (const x of names) {
        const name = bare(x); if (name.length < 2 || !tight(part).includes(name)) continue;
        found.push(x);
        part = part.replace(new RegExp([...name].map(ch => ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[\\s·.,()]*'), 'i'), ' ');
      }
      for (let k = 0, x; k < 4 && (x = nick(part, courses, { need, picks, grade, no: NO.test(part), redo: /재수강|재이수|다시\s?(듣|들)/.test(part) })); k++) {
        if (x.list.length > 1) { vague.push({ said: x.said, ids: x.list.map(c => c.id), no: NO.test(part) }); part = x.rest; continue; }
        if (!found.includes(x.list[0])) found.push(x.list[0]); part = x.rest || ' ';
      }
      if (!found.length && vague.length && !daysIn(part).length && !TIME.test(part)) { hits++; continue; }
      const spare = /우주\s?공강|공강\s?시간|(빈|비는|뜨는)\s?시간|시간.{0,3}(뜨|비는)/.test(part), noFree = !spare && /공강.{0,8}(싫|필요\s?없|별로|없이|없애|안\s)|공강\s?말(고|$)/.test(part);
      const no = NO.test(part), undo = UNDO.test(part) || noFree;
      // '재수강하고 싶어'는 무엇을 다시 들을 수 있는지 묻는 말, '자료구조 재수강할래'는 바로 담는 말
      const redo = /재수강|재이수|다시\s?(듣|들을|들어|수강)/.test(part);
      if (redo && !found.length) {
        const q = /뭐|뭘|어떤|있나|없나|추천|알려|가능|\?/.test(part);
        retake = !q && NO.test(part) ? 'no' : /모두|전부|다\s?(넣|담|들|할)/.test(part) ? 'all' : 'ask'; hits++; continue;
      }
      if (redo && !no) retake = 'add';
      for (const x of found) {
        if (x.taken && !redo && /들었|이수했|수강했|이미/.test(part)) { ok(); continue; }
        ok(); drop(c.must, x.id);
        if (/마감|꽉|실패|튕|놓쳤|못\s?(잡|넣|담)/.test(part)) {
          const now = picks.find(id => x.sections.some(s => s.id === id)), no = +(part.match(/(\d)\s*분반/)?.[1] || 0);
          x.sections.filter(s => no ? s.no === no : now ? s.id === now : true).forEach(s => put(c.full, s.id));
          drop(c.lock, x.id);
        } else if (undo) { drop(c.ban, x.id); drop(c.except, x.id); }
        else if (no) { put(c.ban, x.id); drop(c.lock, x.id); }
        else { drop(c.ban, x.id); put(c.must, x.id); put(add, x.id); }
      }
      const spoken = tight(part), elsewhere = /(다른|타)\s?(학\s?)?과/.test(part);
      if (!no) for (const x of found) { const host = [...new Set(x.sections.map(s => s.host).filter(Boolean))].sort((a, b) => b.length - a.length).find(h => spoken.includes(tight(h))); if (host || (elsewhere && x.sections.some(s => s.host))) { put(c.open, x.id); from[x.id] = host || '*'; } }
      if (!found.length && elsewhere && /분반|수업|강의|과목|꺼|거|것|들어/.test(part)) { c.open = /싫|빼|말고|않|제외|안\s?돼/.test(part) ? [] : ['*']; hits++; continue; }
      if (found.length && !no && !undo && add.length && !/마감|꽉|실패|튕|놓쳤|못\s?(잡|넣|담)/.test(part)) plain++;
      for (const p of profs) if (part.includes(p)) { ok(); part = part.replace(p, ' '); undo ? drop(c.noProf, p) : no && put(c.noProf, p); }
      if (found.length) { if (/짜\s?줘|만들어|채워/.test(part) && !no) go = true; hits++; continue; }

      // 균필(균형교양필수): '균필 뭐 들어야 해?'는 이수 현황을 묻는 말, '균필 하나 넣어줘'는 아직 필요한 영역만 더하는 말
      part = part.replace(/균필/g, '균형교양');
      if (/균형\s?교양/.test(part) && !/온라인|이\s?러닝|비대면/.test(part)) {
        const act = /넣|담|채우|채워|추천|골라|알아서|추가|들을래|듣고\s?싶/.test(part), make = /짜\s?줘|만들어/.test(part);
        if (!act && !make && (/뭐|뭘|뭔|무엇|무슨|어떤|어떻|어느|몇|알려|이수|체계|남았|필요|들어도|들어야|설명|궁금|확인|보여|얼마|\?/.test(part) || /^\s*균형\s?교양\s?(필수)?\s*[은는이가]?\s*$/.test(part))) { core = 'ask'; hits++; continue; }
        if (act && !make && !undo && !NO.test(part.replace(/필요\s?(없|한)\S*/g, ''))) {
          const n = part.match(/(하나|둘|셋)/) || part.match(/(\d|한|두|세)\s*(?:개|과목|영역)/);
          core = 'add'; rest = n ? +n[1] || COUNT[n[1]] : /채우|채워|추천|골라|알아서|모두|전부|다\s/.test(part) ? Infinity : 1;
          where = spot(part); if (where) c.off = c.off.filter(d => !where.days.includes(d));
          if (!/전공|전필/.test(part)) { hits++; plain++; continue; }
        }
      }

      // '들어야 하는 거 다 넣어줘', '필수 다 넣어줘', '전공기초 넣어줘': 이름 대신 들어야 하는 과목 전체를 가리키는 말
      const kind = part.match(/전공\s?기초|교양\s?필수/)?.[0].replace(/\s/g, ''), due = !kind && !/전공|전필|교양/.test(part) && /들어야\s*(만\s*)?(하는|되는|될|할|돼는)|필수(인|는|를|만|부터|도|로|\s|$)|필수\s?(과목|수업)|필요한\s*(거|것|걸|과목|수업|강의)/.test(part);
      if ((due || kind) && !undo) {
        const list = kind ? need.filter(id => courses.find(x => x.id === id)?.type === kind) : need, lookup = ASK.test(part) && !/넣|담|확정|고정|추가|채워/.test(part);
        if (no && !ADD.test(part)) { list.forEach(id => { put(c.ban, id); drop(c.lock, id); drop(c.must, id); }); hits++; continue; }
        hits++; must = !kind;
        if (lookup) ask = 'need'; else if (!list.length) none = kind || 'need'; else { hold(list); plain++; if (/짜\s?줘|만들어/.test(part)) { go = true; plain--; } }
        continue;
      }
      // '전공 넣어줘': 아직 안 담은 전공필수가 있으면 그것부터, 없으면 전공선택
      if (/전공(?!\s?(만|기초|필수|선택))/.test(part) && !no && !undo && !/교양|위주|많이|최대한|\d|하나|둘|셋|한\s?(개|과목)|두\s?(개|과목)|세\s?(개|과목)|더/.test(part) && (/넣|담|추천|추가|채워|골라/.test(part) || ASK.test(part))) {
        const left = req.filter(id => !courses.find(x => x.id === id)?.sections.some(s => picks.includes(s.id))), every = /다\s|모두|전부/.test(part), look = ASK.test(part) && !/넣|담|추가|채워/.test(part);
        hits++; if (look) { major = { ask: true }; continue; }
        plain++; if (left.length) hold(left); if (!left.length || every) major = { n: every ? Infinity : 1, credits: 0, total: false }; continue;
      }
      // '전공필수 두 개 확정해줘': 이름을 몰라도 권하는 전공필수를 가리키는 말로 이해함
      const group = /전공\s?필수|전필|필수\s?(과목|수업|전공)/.test(part), these = /윤곽|실루엣|점선|(그|이|저)거|(그|이|저)\s?(과목|두|둘)|(두|둘|\d)\s?(개|과목)|둘\s?다|모두|전부|다\s/.test(part);
      const n = part.match(/(하나|둘|셋)/) || part.match(/(\d|한|두|세|네)\s*(?:개|과목)/), size = n ? +n[1] || COUNT[n[1]] : Infinity;
      if (group) {
        hits++;
        if (LATER.test(part) || (no && !ADD.test(part))) { req.forEach(id => { put(c.ban, id); drop(c.lock, id); drop(c.must, id); }); if (!req.length) none = true; }
        else if (ASK.test(part) && !/넣|담|확정|고정|추가/.test(part)) { ask = true; }
        else { req.length ? hold(req.slice(0, size)) : none = true; plain++; if (/짜\s?줘|만들어|나머지/.test(part)) { go = true; plain--; } }
        continue;
      }
      // 전공선택: '전공선택 3과목만 담아줘', '전공선택 추가', '전공 하나 더'
      if (/전공\s?선택/.test(part) || /전공(\s?과목)?(을|를)?\s*(위주|많이|최대한)/.test(part) || (/전공(?!\s?(만|기초|필수))/.test(part) && !no && /더|추가|\d\s*(개|과목|학점)|(한|두|세|네)\s*(개|과목)|하나|둘|셋/.test(part) && ADD.test(part + (/더/.test(part) ? '추가' : '')))) {
        hits++; const credits = +(part.match(/(\d{1,2})\s*학점/)?.[1] || 0), have = courses.filter(x => x.type === '전공선택' && x.sections.some(s => picks.includes(s.id))), free = () => have.forEach(x => { drop(c.lock, x.id); drop(c.must, x.id); });
        const act = /넣|담|추가|더|채우|채워|골라|추천|들을|듣고|신청|할래/.test(part), make = /짜\s?줘|만들어|짜줄/.test(part);
        if (undo) c.elect = null;
        else if (no) { c.elect = size === Infinity ? 0 : Math.max(0, have.length - size); free(); }
        else if (make && (size < Infinity || credits)) { c.elect = size < Infinity ? size : Math.max(1, Math.round(credits / 3)); go = true; }
        else if (/전공(\s?선택)?(\s?과목)?(을|를)?\s*(위주|많이|최대한)/.test(part)) { c.elect = null; c.lib = 1; if (make) go = true; }
        else if (act || size < Infinity || credits) { major = { n: size < Infinity ? size : credits ? Infinity : /채우|채워|모두|전부/.test(part) ? Infinity : 1, credits, total: /만(\s|$)/.test(part) && size < Infinity && !/더|추가/.test(part) }; where = spot(part); if (where) c.off = c.off.filter(d => !where.days.includes(d)); plain++; if (make) go = true; }
        else major = { ask: true };
        continue;
      }
      // 온라인 교양: '온라인 교양 넣어줘', '이러닝 두 개', '온라인은 싫어'
      if (/온라인|이\s?러닝|e\s?-?\s?러닝|사이버|비대면|인강|원격|무크|mooc/i.test(part)) {
        const has = courses.reduce((a, x) => a + (x.type === '교양' && x.sections.some(s => s.online && picks.includes(s.id))), 0), base = Math.max(c.online || 0, has), num = size === Infinity ? 0 : size;
        hits++;
        if (undo || no) { c.online = undo && !/없어도|안\s?들어도/.test(part) ? null : 0; courses.filter(x => x.type === '교양' && x.sections.every(s => s.online)).forEach(x => drop(c.lock, x.id)); }
        else { c.online = /더|또|추가/.test(part) || (!num && base) || (num === 1 && has) ? base + (num || 1) : num || (/위주|많이|최대한|전부|모두|만\s/.test(part) ? 3 : 1); web = Math.max(0, c.online - has); if (/넣|담|추가|듣|들을|줘/.test(part) && !/짜\s?줘|만들어/.test(part)) plain++; }
        continue;
      }
      if (/저장/.test(part) && !/저장\s?(한|된|함)/.test(part) && !no) { save = true; hits++; plain++; continue; }
      const days = daysIn(part), at = times(part), busy = BUSY.test(part) || (HAVE.test(part) && !/수업|강의|과목|팀플|공강/.test(part)), quit = BUSY.test(part) && /안\s?(해|가|하)|없|그만|관뒀|끝났/.test(part);
      const block = (ds, from, to) => c.busy.some(b => b.days.join() === ds.join() && b.from === from && b.to === to) || c.busy.push({ days: ds, from, to });
      // 나중에 한 말이 앞의 말과 정반대면 나중 말을 따름
      const from_ = m => { c.start = m; if (m >= 720 && c.prefer === 'am') c.prefer = null; if (c.end && c.end <= m) c.end = null; };
      const until = m => { c.end = m; if (m <= 720 && c.prefer === 'pm') c.prefer = null; if (c.start && c.start >= m) c.start = null; };
      const lean = way => { c.prefer = way; if (way === 'am' && (c.start >= 720 || (c.start >= 630 && c.start === cond.start))) c.start = null; if (way === 'pm' && c.end && c.end <= 720) c.end = null; };
      const ease = () => { if (!c.start || c.start < 630) from_(630); }; // 아침에 약한 사람: 10시 30분부터
      // 시간대마다 좋다는 말인지, 싫다는 말인지, 다른 일이 있는지 따로 읽음
      const moods = text => {
        const at = [...text.matchAll(/오전|아침|오후|저녁|(?<![가-힣])밤|야간|대낮|낮(?=에|\s?수업|\s?시간)/g)];
        const list = at.map((m, i) => { const seg = text.slice(m.index + m[0].length, at[i + 1]?.index), kind = /오전|아침/.test(m[0]) ? 'am' : /저녁|밤|야간/.test(m[0]) ? 'eve' : 'pm';
          const how = /^\s*형/.test(seg) ? (NO.test(seg) ? 'less' : 'more') : /^\s*(시간|수업)?\s*보다/.test(seg) ? 'than' : /^\s*(시간|수업|강의)?\s*(이랑|랑|하고|과|와|이나|도)?\s*$/.test(seg) && at[i + 1] ? 'same'
            : kind === 'eve' && /늦게\s?자|새(서|고|우|워)|안\s?자|잠/.test(seg) ? null : m[0] === '아침' && /^\s*(밥|(을|은|도)?\s*(꼭\s*)?(안\s*)?먹)/.test(seg) ? null
            : m[0] === '아침' && /일어나|일어날|자고|자서|피곤|졸|눈\s?뜨/.test(seg) ? (NO.test(seg) || /자고|자서|피곤|졸|늦게/.test(seg) ? 'sleepy' : 'more')
            : UNDO.test(seg) ? 'undo' : /최소|적게|적은|적었|조금|줄이|줄여|덜/.test(seg) ? 'less' : /자고|잘래|잠|\s말$/.test(seg) || NO.test(seg) || BUSY.test(seg) || (HAVE.test(seg) && !/수업|강의|과목/.test(seg)) ? 'no'
            : /^\s*(시간|수업|강의|타임)?\s*(에|으로|로)?\s*만(?!들)|^\s*부터/.test(seg) || (kind === 'am' && /^\s*까지/.test(seg)) ? 'only' : 'more';
          return { kind, how }; });
        for (let i = list.length - 1; i >= 0; i--) if (list[i].how === 'same') list[i].how = list[i + 1].how === 'than' ? 'more' : list[i + 1].how;
        if (list.some(x => x.how === 'than') && list.length > 1) { const bad = NO.test(text.replace(/보다/g, '')); return list.map(x => ({ ...x, how: (x.how === 'than') !== bad ? null : 'more' })); } // '오후보다 오전이 좋아'
        return list;
      };
      const SPAN = { am: [0, 720], pm: [720, 1440], eve: [1080, 1440] };
      const tide = (text, ds) => { let any = false; for (const { kind, how } of moods(text)) {
        any = true; const [a, b] = SPAN[kind];
        if (!how) continue;
        if (ds.length) { if (how === 'sleepy') block(ds, 0, 630); else if (/no|less/.test(how)) block(ds, a, b); else if (how !== 'undo') { if (a > 0) block(ds, 0, a); if (b < 1440) block(ds, b, 1440); } }
        else if (how === 'undo') { c.prefer = null; kind === 'am' ? c.start = null : c.end = null; }
        else if (how === 'sleepy') ease();
        else if (how === 'no') kind === 'am' ? from_(720) : until(a);
        else if (how === 'only') kind === 'am' ? until(720) : from_(a);
        else if (how === 'less') kind === 'eve' ? until(1080) : lean(kind === 'am' ? 'pm' : 'am');
        else lean(kind === 'am' ? 'am' : 'pm');
      } return any; };
      const credit = part.match(/(\d{1,2})\s*학점/);
      // '남은 2학점', '3학점 더'는 전체 학점이 아니라 지금 시간표에 더할 학점
      const adding = credit && !no && !undo && !/학점\s*(까지|이\s*되)/.test(part) && (/(남은|나머지|남는|빈|비는|부족한|모자란)\s*\d{1,2}\s*학점/.test(part) || (/학점\s*(어치\s*|만큼\s*|정도\s*)?(더|추가)|더\s*\d{1,2}\s*학점/.test(part)) || (+credit[1] <= 9 && /채우|채워|교양|짜리|넣|담/.test(part)));
      if (adding && !(/전공/.test(part) && !/교양/.test(part))) {
        const n = part.replace(/\d+\s*학점/, '').match(/(하나|둘|셋|한|두|세|\d)\s*(?:개|과목)?(?=\s|만|더|$|정도|를|을)/);
        plus = +credit[1]; rest = n ? +n[1] || COUNT[n[1]] : Infinity; if (!days.length && !at.length) tide(part, []); hits++; plain++; continue;
      }
      if (adding) { miss.push(part); continue; } // '전공 3학점 더'는 아직 못 하지만 총 3학점으로 오해하지 않음
      if (credit) { ok(); c.target = Math.max(1, +credit[1] + (/너무\s*(많|부담|힘)|많아|많은|부담|힘들|싫/.test(part) ? -3 : /너무\s*적|적어|부족/.test(part) ? 3 : 0)); }
      else if (/학점/.test(part) && !/교양|전공/.test(part)) { ok(); c.target = undo || /많|꽉|최대|가득|풀/.test(part) ? null : /적|줄|덜|널널|가볍|조금/.test(part) ? 15 : c.target; }

      if (/팀플|조별|팀\s?프로젝트|조모임|발표/.test(part)) { ok(); c.team = undo ? null : no || /적|낮/.test(part) ? 'avoid' : 'want'; }
      if (/과제|레포트|리포트/.test(part)) { ok(); c.work = undo ? null : no || /적|낮/.test(part) ? 'low' : 'high'; }
      if (/시험|중간고사|기말고사/.test(part)) { ok(); c.exam = undo ? null : no || /적|낮/.test(part) ? 'low' : 'high'; }
      if (/거리|가까|가깝|이동|동선|건물/.test(part)) { ok(); c.near = !undo; }
      const meal = /점심|밥/.test(part), later = meal && !at.length && /(점심|밥)\S*\s*((먹|지나|끝나)고?\s*(?!싶)|이후|다음|뒤)/.test(part) && /부터|시작|이후|나서|듣|수업/.test(part) && !/싶\S*$/.test(part.replace(/(시작|듣)\S*\s*싶\S*$/, ''));
      if (later && !days.length) { ok(); from_(780); }
      else if (meal && /(점심|밥)\S*\s*전에?\s*(끝|마)/.test(part)) { ok(); until(720); }
      else if (meal && !at.length && !(days.length && !undo)) { ok(); c.lunch = !(undo || /안\s?먹|굶|거르|걸러|건너/.test(part)); }
      // '나머지는 교양으로 채워줘', '교양 하나 더': 지금 시간표는 두고 교양만 더함. rest: 더할 과목 수(Infinity는 남은 학점만큼)
      const left = /나머지|남은|부족|모자/.test(part), fillup = /채우|채워|추천|골라|알아서/.test(part), extra = /더|또|추가|넣|담/.test(part);
      if (!no && !undo && !/짜\s?줘|만들어/.test(part) && (/교양/.test(part) ? left || fillup || (extra && (picks.length || spot(part))) : left && (fillup || extra)) && !/교양\D{0,6}?\d+\s*개만/.test(part)) {
        const n = part.replace(/\d+\s*학점/, '').match(/(하나|둘|셋|한|두|세|\d)\s*(?:개|과목)?(?=\s|만|더|$|정도|를|을)/), num = n ? +n[1] || COUNT[n[1]] : 0;
        const at0 = /교양/.test(part) ? spot(part) : null;
        if (!num || picks.length || at0) {
          if (at0) { where = at0; c.off = c.off.filter(d => !at0.days.includes(d)); if (c.lib !== null) c.lib = null; rest = num || (left || /채우|채워/.test(part) ? Infinity : 1); hits++; plain++; continue; }
          const most = part.match(/(\d{1,2})\s*학점/); if (most) c.target = Math.max(1, +most[1]);
          if (c.lib !== null) c.lib = null;
          if (!days.length && !at.length) tide(part, []); rest = num && !left ? num : /교양/.test(part) && !left && !fillup ? 1 : Infinity; hits++; plain++; continue;
        }
      }
      const lib = part.match(/교양\D{0,6}?(\d|하나|한|둘|두|셋|세)\s*(?:개|과목)?/);
      if (/전공만/.test(part)) { ok(); c.lib = 0; } else if (lib) { ok(); c.lib = +lib[1] || COUNT[lib[1]]; } else if (/교양/.test(part)) { ok(); c.lib = (no && !undo) || /없어도|안\s?들어도/.test(part) ? 0 : null; }

      const week = part.match(/(?:주|일주일에)\s*(\d|이틀|사흘)\s*일?/) || part.match(/(\d|이틀|사흘|하루)\s*일?(?:에|로|만)?\s*(?:만\s*)?(?:몰아|(?:학교|등교|가고|갈래|나가))/), free = part.match(/공강\D{0,4}?(\d|하루|이틀|사흘|하나|둘)/) || part.match(/(하루|이틀|사흘)\D{0,5}(?:공강|쉬|쉴)/);
      if (spare) { ok(); c.pack = undo ? null : no && !/공강\s*(시간)?\s*(있|좋|많)/.test(part.replace(/우주/, '')) || /싫|없|줄|적/.test(part) ? 'tight' : 'loose'; }
      else if (/몰아|몰아서|모아/.test(part) && /수업|강의|시간표|시간/.test(part) && !days.length) { ok(); c.pack = undo ? null : no ? 'loose' : 'tight'; }
      else if (/연강|연달아|연속(으로|된|\s)|붙여|붙어/.test(part) && !found.length) { ok(); c.pack = undo ? null : no ? 'loose' : 'tight'; }
      else if (/쉬는\s?시간/.test(part)) { ok(); c.pack = undo || /없/.test(part) ? null : 'loose'; }
      else if (week && !days.length) { ok(); const n = +week[1] || COUNT[week[1]]; c.days = undo ? null : Math.max(1, Math.min(5, n - (/싫|힘들|많|부담|무리/.test(part) ? 1 : 0))); }
      else if (free && !days.length) { ok(); c.days = undo ? null : 5 - (+free[1] || COUNT[free[1]]); }
      else if (/공강/.test(part) && !days.length) { ok(); c.days = undo ? null : /많/.test(part) ? 3 : 4; }
      else if (/(학교|등교|통학|나가는|가는)\D{0,8}(적게|덜|조금|줄이|줄여|줄었|최소|적었)/.test(part)) { ok(); c.days = Math.max(2, (c.days || 5) - 1); }

      const first = /1\s*교시|일교시/.test(part);
      // 일찍·늦게: 시작인지 끝인지에 따라 뜻이 반대
      const lateEnd = !at.length && /늦게(까지)?\s*\S{0,4}\s*(끝|마치|마쳐|남|있)|늦은\s*(시간|수업)|밤늦/.test(part), earlyEnd = !at.length && !lateEnd && /(일찍|빨리)\s*\S{0,4}\s*(끝|마치|마쳐|집|하교|퇴근)|집에?\s*(일찍|빨리)/.test(part);
      const lateIn = !at.length && !lateEnd && (/늦잠/.test(part) || /늦게\s*(시작|일어|가|나가|등교)/.test(part)), earlyIn = !at.length && !earlyEnd && /일찍\s*(못\s*|안\s*)?(시작|일어|가|나가|등교)/.test(part);
      const sleep = part.match(/아침\s?잠\S*\s*(\S{1,3}\s+)?(많|없|적|심|약)?\S*/) || part.match(/(잠)이?\s?(\S{1,3}\s+)?많\S*|야행성|올빼미\S*/);
      if (sleep) { ok(); /아침\s?잠.{0,6}(없|적)/.test(sleep[0]) ? lean('am') : ease(); part = part.replace(sleep[0], ' '); }
      const clock = /오전|아침|오후|저녁|(?<![가-힣])밤|야간|대낮|낮(?=에|\s?수업|\s?시간)/.test(part);

      const swap = part.match(/^(.*[월화수목금].*?)\s*(말고|대신에?)\s*(.*[월화수목금](?:요일|공강|\s).*)$/), except = part.match(/^(.*?)\s*(빼고|제외하고|말고|빼곤)\s*(.+)$/);
      if (swap && daysIn(`${swap[1]} `.replace(/공강\s*$/, '공강')).length && daysIn(swap[3]).length) { ok(); daysIn(`${swap[1]} `).forEach(d => drop(c.off, d)); queue.unshift(swap[3]); hits++; continue; }
      if (days.length && except && daysIn(except[1]).length && !daysIn(except[3]).length && /다|전부|모두|나머지/.test(except[3]) && !TIME.test(part)) {
        ok(); const others = [0, 1, 2, 3, 4].filter(d => !days.includes(d));
        if (/공강|쉬|쉴|비워/.test(except[3])) { c.off = others; if (c.days) c.days = null; } else { days.forEach(d => put(c.off, d)); others.forEach(d => drop(c.off, d)); }
      }
      else if (days.length && (undo || quit)) { ok(); days.forEach(d => drop(c.off, d)); c.busy = c.busy.filter(b => !b.days.some(d => days.includes(d))); }
      else if (days.length && spare) {}
      else if (days.length && at.length) {
        ok();
        const [a, b] = at, after = /이후|부터|넘어|뒤/.test(a.tail), before = /전|까지/.test(a.tail) || (/끝/.test(part) && !after);
        const [from, to] = b ? [a.at, b.at] : after ? [a.at, 1440] : before ? [0, a.at] : [a.at, a.at + 60];
        // '화요일은 1시 이후에 들을래'처럼 원하는 시간을 말하면 나머지를 비움
        if (no || busy) block(days, from, to); else { if (from > 0) block(days, 0, from); if (to < 1440) block(days, to, 1440); }
      }
      else if (days.length && first) { ok(); if (no || busy) block(days, 0, 600); }
      else if (days.length && (lateEnd || earlyEnd)) { ok(); block(days, earlyEnd ? 900 : 1080, 1440); }
      else if (days.length && (lateIn || (earlyIn && no) || sleep)) { ok(); if (sleep) c.start = clone(cond).start; block(days, 0, 630); }
      else if (days.length && /점심/.test(part)) { ok(); block(days, 720, 780); }
      else if (days.length && clock) { ok(); tide(part, days); }
      else if (days.length) {
        ok();
        if (/만\s|만$|에만/.test(part) && !no) [0, 1, 2, 3, 4].filter(d => !days.includes(d)).forEach(d => put(c.off, d));
        else if (no || busy) days.forEach(d => put(c.off, d));
        else days.forEach(d => drop(c.off, d));
      } else if (first) { ok(); if (undo) c.start = null; else if (no || busy) { if (!c.start || c.start < 600) from_(600); } else { c.start = null; lean('am'); } }
      else if (at.length && !credit && !meal) {
        ok();
        const [a, b] = at, after = /이후|부터|넘어|뒤/.test(a.tail), before = /전|까지/.test(a.tail) || (/끝/.test(part) && !after);
        if (undo) c.start = c.end = null;
        else if (b) { if (no || busy) block([0, 1, 2, 3, 4], a.at, b.at); else { from_(a.at); until(b.at); } }
        else if (after) no || busy ? until(a.at) : from_(a.at);
        else if (before) (no || busy) && !/끝/.test(part) ? from_(a.at) : until(a.at);
        else if (busy) until(a.at);
        else if (no) { if (a.at <= 540) from_(600); else block([0, 1, 2, 3, 4], a.at, a.at + 60); }
        else from_(a.at);
      }
      else if (at.length && meal) { ok(); block([0, 1, 2, 3, 4], at[0].at, at[1]?.at || at[0].at + 60); }
      else if (lateEnd) { ok(); undo ? c.end = null : no ? until(1080) : lean('pm'); }
      else if (earlyEnd) { ok(); undo ? c.end = null : until(900); if (earlyIn || /시작/.test(part)) lean('am'); }
      else if (lateIn) { ok(); if (undo) {} else if (/싫|별로/.test(part)) lean('am'); else ease(); if (/오후/.test(part)) tide(part.replace(/오전|아침/g, ''), []); }
      else if (earlyIn) { ok(); undo ? c.start = null : no ? ease() : lean('am'); }
      else if (clock) { if (tide(part, [])) ok(); }
      if (/꽉\s*채/.test(part)) c.target = null; // 전에 줄여 말한 학점보다 나중에 한 말을 따름
      if (/짜\s?줘|만들어|채워|추천|골라|알아서|시작|다시/.test(part)) { ok(); go = true; }
      if (!hit && /넣|담|확정|고정|추가|이대로|저장/.test(part) && !no) { // '두 과목 확정해줘', '이대로 확정'
        // 모르는 이름이 섞여 있으면 짐작해서 담지 않음
        const rest = part.replace(/시간표|과목|수업|강의|윤곽|실루엣|점선|지금|이대로|그대로|현재|제발|확정|고정|추가|저장|전부|모두|하나|둘|셋/g, '').replace(/(넣|담|해|할)[가-힣]*|줘|주세요|부탁\S*|[그이저]\s?거|으?로|된|되어\s?있는|있는|거|다|만|좀|에|을|를|은|는|도|개|한|두|세|네|[그이저]|\d|\s/g, '');
        if (rest.length > 1) {} else if (hints.length && (these || !picks.length)) { hold(hints.slice(0, size)); ok(); plain++; }
        else if (picks.length) { courses.filter(x => x.sections.some(s => picks.includes(s.id))).forEach(x => { put(c.lock, x.id); put(add, x.id); }); ok(); plain++; }
      }
      hit ? hits++ : reason || miss.push(part);
    }
    return { cond: c, hits, miss, reset, go, ask, none, add, from, web, rest, plus, major, where, core, must, vague, save, retake, only: (add.length > 0 || web > 0 || rest > 0 || !!(major && !major.ask)) && plain === hits && !go };
  }

  /* 지금 걸린 조건을 사람 말로. key로 하나씩 지울 수 있음 */
  function describe(c, find) {
    const out = [], add = (key, label) => out.push({ key, label });
    c.off.forEach(d => add(`off:${d}`, `${DAYS[d]}요일 공강`));
    c.busy.forEach((b, i) => {
      const who = b.days.length > 4 ? '매일' : b.days.map(d => DAYS[d]).join('·') + (b.days.length > 1 ? '' : '요일');
      add(`busy:${i}`, `${who} ${b.from <= 0 ? `${hm(b.to)} 전` : b.to >= 1440 ? `${hm(b.from)} 이후` : `${hm(b.from)}~${hm(b.to)}`} 비움`);
    });
    if (c.days) add('days', `주 ${c.days}일만`);
    if (c.start) add('start', `${hm(c.start)}부터`);
    if (c.end) add('end', `${hm(c.end)} 전에 끝`);
    if (c.prefer) add('prefer', c.prefer === 'am' ? '오전 위주' : '오후 위주');
    if (c.pack) add('pack', c.pack === 'tight' ? '빈 시간 적게' : '연강 적게');
    if (c.lunch) add('lunch', '점심시간 비움');
    if (c.team) add('team', c.team === 'avoid' ? '팀플 없이' : '팀플 있는 수업');
    if (c.work) add('work', c.work === 'low' ? '과제 적게' : '과제 위주');
    if (c.exam) add('exam', c.exam === 'low' ? '시험 비중 낮게' : '시험 위주');
    if (c.near) add('near', '강의실 가깝게');
    if (c.target) add('target', `${c.target}학점`);
    if (c.elect !== null) add('elect', c.elect ? `전공선택 ${c.elect}개` : '전공선택 없이');
    if (c.online !== null) add('online', c.online ? `온라인 교양 ${c.online}개` : '온라인 제외');
    if (c.lib !== null) add('lib', c.lib ? `교양 ${c.lib}개` : '교양 없이');
    for (const [k, tail] of [['must', '꼭 넣기'], ['ban', '빼기'], ['except', '조건 예외']]) c[k].forEach(id => find(id) && !(k === 'must' && c.again.includes(id)) && add(`${k}:${id}`, `${find(id).name} ${tail}`));
    c.full.forEach(id => { const x = find(id); if (x) add(`full:${id}`, `${x.name} ${id.split('-').pop()}분반 마감`); });
    c.again.forEach(id => find(id) && !c.ban.includes(id) && add(`again:${id}`, `${find(id).name} 재수강`));
    c.open.forEach(id => id === '*' ? add('open:*', '다른 학과 분반도 가능') : find(id) && add(`open:${id}`, `${find(id).name} 다른 학과 분반`));
    c.noProf.forEach(p => add(`noProf:${p}`, `${p} 교수 제외`));
    return out;
  }
  function forget(cond, name) {
    const c = clone(cond), [k, v] = [name.split(':')[0], name.slice(name.indexOf(':') + 1)];
    if (k === 'again') { drop(c.lock, v); drop(c.must, v); }
    if (k === 'off') drop(c.off, +v); else if (k === 'busy') c.busy.splice(+v, 1); else if (Array.isArray(c[k])) drop(c[k], v); else c[k] = blank()[k];
    return c;
  }
  // 밖(AI)에서 온 값은 형식을 확인하고 필요한 것만 합침
  function merge(cond, raw, { courses }) {
    const c = clone(cond), day = d => Number.isInteger(d) && d >= 0 && d < 5, min = v => Number.isFinite(v) && v >= 0 && v <= 1440;
    if (!raw || typeof raw !== 'object') return c;
    const list = v => Array.isArray(v) ? v : [], id = n => courses.find(x => tight(x.name) === tight(n))?.id;
    list(raw.off).filter(day).forEach(d => put(c.off, d));
    list(raw.busy).forEach(b => { const ds = list(b?.days).filter(day); if (ds.length && min(b.from) && min(b.to) && b.from < b.to) c.busy.push({ days: ds, from: b.from, to: b.to }); });
    for (const k of ['start', 'end']) if (min(raw[k]) && raw[k]) c[k] = raw[k];
    const pick = { team: ['avoid', 'want'], work: ['low', 'high'], exam: ['low', 'high'], prefer: ['am', 'pm'], pack: ['tight', 'loose'] };
    for (const k in pick) if (pick[k].includes(raw[k])) c[k] = raw[k];
    for (const k of ['lunch', 'near']) if (raw[k] === true) c[k] = true;
    if (raw.target >= 1 && raw.target <= 30) c.target = Math.round(raw.target);
    if (raw.days >= 1 && raw.days <= 5) c.days = Math.round(raw.days);
    if (raw.lib >= 0 && raw.lib <= 9 && raw.lib !== null) c.lib = Math.round(raw.lib);
    if (raw.elect >= 0 && raw.elect <= 7 && raw.elect !== null) c.elect = Math.round(raw.elect);
    if (raw.online >= 0 && raw.online <= 5 && raw.online !== null) c.online = Math.round(raw.online);
    list(raw.must).map(id).filter(Boolean).forEach(x => { drop(c.ban, x); put(c.must, x); });
    list(raw.ban).map(id).filter(Boolean).forEach(x => { drop(c.must, x); drop(c.lock, x); put(c.ban, x); });
    return c;
  }

  /* ── 조건 → 시간표 ── */
  const slots = x => x.test ? [...x.times, ...x.test] : x.times; // 온라인 강의도 시험 시간은 겹치면 안 됨
  const meet = (a, b) => slots(a).some(s => slots(b).some(t => s.day === t.day && s.from < t.to && t.from < s.to));
  // 원하는 시간대에 얼마나 맞는지: 0(전혀)~1(모두). 온라인은 어느 쪽도 아니므로 조금만
  const lean = (x, c) => !c.prefer ? 0 : x.times.length ? x.times.filter(t => (t.from < 720) === (c.prefer === 'am')).length / x.times.length : .3;
  // 이 분반을 막는 조건의 이름. 없으면 null
  function blocked(x, course, c, need) {
    if (course.batch) return null; // 학교가 일괄신청한 과목은 어떤 조건보다 먼저임
    if (c.full.includes(x.id)) return '마감';
    if (c.except.includes(course.id)) return null;
    for (const t of x.times) {
      if (c.off.includes(t.day)) return `${DAYS[t.day]}요일 공강`;
      if (c.busy.some(b => b.days.includes(t.day) && b.from < t.to && t.from < b.to)) return `${DAYS[t.day]}요일에 비울 시간`;
      if (c.start && t.from < c.start) return `${hm(c.start)}부터 시작`;
      if (c.end && t.to > c.end) return `${hm(c.end)} 전에 끝`;
      if (c.lunch && t.from < 780 && t.to > 720) return '점심시간';
    }
    if (!need && c.online === 0 && x.online) return '온라인 제외';
    if (!need && c.team === 'avoid' && x.team) return '팀플 없이';
    if (!need && c.noProf.includes(x.prof)) return `${x.prof} 교수 제외`;
    return null;
  }
  // need: 조건에 덜 맞아도 넣는 과목. want: 먼저 넣되 조건은 지키는 전공필수. 나머지는 조건을 꼭 지키며 채움
  // room: 묶음별로 더 담을 수 있는 과목 수(균형교양 영역 등). elect: 자동으로 넣을 전공선택 학점. lib: 자동으로 넣을 교양 수
  // cap: 더 필요한 전공필수 학점. 채운 뒤에는 직접 고르지 않은 전공필수를 더 넣지 않음. grade: 이 학년 과목을 먼저 고름
  function solve({ courses, need = [], want = [], cond: c, target, limit, keep = [], fixed = [], force = {}, cap = Infinity, grade = null, room = {}, elect = Infinity, lib = c.lib }) {
    const must = new Set([...c.must, ...c.lock]), required = new Set(need), wanted = new Set(want);
    const cost = x => x.free ? 0 : x.credit, req = x => x.type === '전공필수' && !c.again?.includes(x.id) ? x.credit : 0, sum = (list, f) => list.reduce((a, x) => a + f(x.course), 0); // free: 신청학점 제한에서 빠지는 과목
    const full = s => sum(s.picks, req) >= cap;
    const rank = x => c.first?.includes(x.id) ? 3000 : must.has(x.id) ? 1000 : required.has(x.id) || wanted.has(x.id) ? 300 : (x.type === '교양' ? (c.lib > 0 ? 80 : 10) + (x.balance ? 15 : 0) : 60) + x.credit * 5 - (grade && x.grade && x.grade !== grade && !x.sections.some(s => keep.includes(s.id)) ? 30 : 0);
    const web = x => c.online > 0 && x.type === '교양' && x.sections.some(s => s.online), order = x => web(x) && !must.has(x.id) ? 350 + (x.balance ? 5 : 0) + x.credit - (/^5/.test(x.code || '') ? 3 : 0) : rank(x);
    const list = courses.filter(x => !c.ban.includes(x.id) && !fixed.some(f => f.course.id === x.id)).sort((a, b) => order(b) - order(a));
    const taste = (x, vital) => {
      let v = 0;
      if (c.team === 'want') v += x.team ? 12 : 0;
      if (vital && c.team === 'avoid' && x.team) v -= 20;
      if (vital && c.noProf.includes(x.prof)) v -= 20;
      if (c.work && x.work !== null) v += (c.work === 'low' ? 40 - x.work : x.work - 20) * .6;
      if (c.exam && x.mid !== null) v += (c.exam === 'low' ? 70 - x.mid - x.final : x.mid + x.final - 50) * .5;
      v += lean(x, c) * 60;
      return v + (keep.includes(x.id) ? 8 : 0) - (x.host ? 15 : 0) - x.no * .001;
    };
    const daysOf = p => new Set(p.flatMap(x => x.times.map(t => t.day)));
    let beam = [{ picks: fixed, credits: sum(fixed, cost), major: 0, lib: fixed.filter(x => x.course.type === '교양').length, score: 0 }];
    for (const course of list) {
      const vital = required.has(course.id) || must.has(course.id);
      const open = course.sections.map(x => ({ ...x, course })).filter(x => (!force[course.id] || force[course.id] === x.id) && (!x.loose || vital) && !blocked(x, course, c, vital));
      const same = keep.some(id => course.sections.some(x => x.id === id)) ? 10 : 0, next = [];
      for (const s of beam) {
        if (cost(course) && s.credits + cost(course) > (vital ? limit : target)) continue;
        if (req(course) && !vital && full(s)) continue;
        if (course.type === '교양' && !vital && lib !== null && s.lib >= lib) continue;
        if (course.type === '전공선택' && !vital && c.elect != null && s.picks.filter(p => p.course.type === '전공선택').length >= c.elect) continue;
        if (course.type === '전공선택' && !vital && s.major + course.credit > elect) continue;
        if (!vital && course.groups?.some(g => s.picks.filter(p => p.course.groups?.includes(g)).length >= (room[g] ?? 1))) continue;
        if (s.picks.some(p => p.course.code && p.course.code === course.code)) continue; // 다른 학과에서 여는 같은 과목
        const wish = web(course) && s.picks.filter(p => p.online && p.course.type === '교양').length < c.online; // 부탁한 만큼은 온라인 교양부터
        for (const x of open) {
          if (wish ? !x.online : !vital && c.online > 0 && x.online && course.type === '교양') continue; // 부탁한 수를 넘기지 않음
          if (s.picks.some(p => meet(p, x))) continue;
          const picks = [...s.picks, x], extra = c.days ? daysOf(picks).size - c.days : 0;
          if (extra > 0 && !vital && !c.except.includes(course.id)) continue;
          next.push({ picks, credits: s.credits + cost(course), lib: s.lib + (course.type === '교양'), major: s.major + (course.type === '전공선택' && !vital ? course.credit : 0), score: s.score + (wish ? order(course) : rank(course)) + taste(x, vital) + same - (extra > 0 ? 40 : 0) });
        }
      }
      if (next.length) beam = beam.concat(next).sort((a, b) => b.score - a.score).slice(0, 300);
    }
    const hall = x => String(x.room).match(/^\D*/)[0].trim(); // '집301' → '집'
    const polish = s => {
      let v = s.score - daysOf(s.picks).size * 3;
      for (let d = 0; d < 5; d++) {
        const day = s.picks.flatMap(x => x.times.filter(t => t.day === d).map(t => ({ ...t, hall: hall(x) }))).sort((a, b) => a.from - b.from);
        day.slice(1).forEach((t, i) => { const gap = t.from - day[i].to; v -= Math.max(0, gap - 60) / 60 * (c.pack === 'tight' ? 16 : 4); if (c.pack === 'loose' && gap < 30) v -= 18; if (gap <= 30 && t.hall !== day[i].hall) v -= c.near ? 15 : 2; });
      }
      return v;
    };
    const all = beam.map(s => ({ ...s, score: polish(s) })).sort((a, b) => b.score - a.score), best = all[0];
    const plans = all.filter(s => best.score - s.score < 60).slice(0, 12);
    const problems = courses.filter(x => (required.has(x.id) || must.has(x.id) || (wanted.has(x.id) && !full(best))) && !c.ban.includes(x.id) && !best.picks.some(p => p.course.id === x.id)).map(course => {
      const why = course.sections.map(x => {
        const by = blocked(x, course, c, true); if (by) return { by, rule: by !== '마감' };
        const hit = best.picks.find(p => meet(p, x)); if (hit) return { by: hit.course.name, clash: true };
        return c.days && daysOf([...best.picks, x]).size > c.days ? { by: `주 ${c.days}일만`, rule: true } : { by: '학점', credit: true };
      });
      return { course, why, bend: why.some(w => w.rule) };
    });
    return { plans, problems };
  }

  const api = { blank, clone, settled, understand, describe, forget, merge, solve, blocked, meet, lean, fits };
  if (typeof module !== 'undefined') module.exports = api; else window.Planner = api;
}
