// 성적 엑셀 → 이수 과목 목록. 화면과 무관한 순수 함수만 둡니다.
{
  const POINT = { 'A+': 4.5, A0: 4, 'B+': 3.5, B0: 3, 'C+': 2.5, C0: 2, 'D+': 1.5, D0: 1, F: 0 };
  const FIELD = {
    name: /^(교과목명|과목명|교과목|과목|강좌명|강의명)(\(.*\))?$/,
    credit: /^(학점|이수학점|취득학점|학점수|과목학점)$/,
    grade: /^(성적|등급|성적등급|평점등급|취득성적|취득등급|평가)$/,
    point: /^(평점|평점값|성적평점)$/,
    code: /^(학수번호|학수코드|과목코드|과목번호|교과목코드|교과목번호)$/,
    type: /^(이수구분|이수영역|과목구분|구분|영역)$/,
    year: /^(년도|연도|학년도|이수년도|이수연도|수강년도|수강연도)$/,
    term: /^(학기|이수학기|수강학기|개설학기|년도[\/·-]?학기|연도[\/·-]?학기)$/,
  };
  const text = v => String(v ?? '').normalize('NFKC').trim();
  const tight = v => text(v).replace(/\s+/g, '');

  // '타이포그래피 II', '타이포그래피Ⅱ', '타이포그래피2'를 같은 과목으로 봅니다.
  const key = name => tight(name).toLowerCase().replace(/[·.,_\-:()\[\]]/g, '')
    .replace(/(iii|ii|i)$/, (m, _, at, all) => /[가-힣]/.test(all[at - 1] || '') ? m.length : m);

  const season = s => /여름|하계/.test(s) ? 1.5 : /겨울|동계/.test(s) ? 2.5 : +(s.match(/([12])\s*(?:학기)?$/)?.[1] || 0);
  const semester = (year, term) => {
    const joined = tight(year) + ' ' + tight(term), y = joined.match(/20\d\d|19\d\d/)?.[0];
    const t = season(joined.replace(y, ''));
    return y && t ? +y * 10 + t : null;
  };
  const letter = v => {
    const g = tight(v).toUpperCase();
    return /^[ABCD]$/.test(g) ? g + '0' : /^[ABCD]O$/.test(g) ? g[0] + '0' : g;
  };

  // 머리글 행에서 표의 열 위치를 찾습니다. 학기별 표가 좌우로 놓인 성적표도 처리합니다.
  function blocks(row) {
    const cells = Array.from(row, tight), names = cells.flatMap((c, i) => FIELD.name.test(c) ? [i] : []);
    if (!names.length) return [];
    const credits = cells.flatMap((c, i) => FIELD.credit.test(c) ? [i] : []);
    const many = names.length > 1 && credits.length >= names.length;
    const list = many ? names : names.slice(0, 1), step = many ? names[1] - names[0] : Infinity;
    const first = cells.findIndex(Boolean);
    return list.map((_, k) => {
      const from = many ? first + k * step : 0, to = many ? from + step : cells.length, col = { from, to };
      for (const f in FIELD) {
        const at = cells.findIndex((c, i) => i >= from && i < to && FIELD[f].test(c));
        if (at >= 0) col[f] = at;
      }
      return col;
    }).filter(c => 'name' in c && 'credit' in c);
  }

  // sheets: 시트마다 2차원 배열
  function parse(sheets) {
    const rows = [];
    for (const sheet of sheets) {
      let cols = [], now = [], heading = null;
      for (const row of sheet) {
        const head = blocks(row);
        if (head.length) { cols = head; now = cols.map((_, i) => now[i] ?? heading); continue; }
        const filled = Array.from(row, text).filter(Boolean);
        if (filled.length <= Math.max(3, cols.length)) {
          const hits = Array.from(row, (c, i) => [i, /학기/.test(text(c)) ? semester('', c) : null]).filter(h => h[1]);
          if (hits.length) {
            heading = hits[0][1];
            if (cols.length) now = cols.map((c, i) => hits.find(h => h[0] >= c.from && h[0] < c.to)?.[1] ?? (cols.length === 1 ? heading : now[i]));
            else now = hits.map(h => h[1]);
            continue;
          }
        }
        cols.forEach((c, i) => {
          const get = f => f in c ? row[c[f]] : '';
          const name = text(get('name')), raw = text(get('credit')), credit = Number(raw);
          if (!name || !raw || !(credit >= 0 && credit <= 30) || /^(소계|합계|총계|총|계)/.test(tight(name))) return;
          const point = parseFloat(get('point'));
          let grade = letter(get('grade'));
          if (!grade && point >= 0) grade = Object.keys(POINT).find(g => POINT[g] === point) || '';
          const graded = 'grade' in c || 'point' in c;
          if (graded && !grade) return; // 아직 성적이 없는 수강 중 과목
          rows.push({ name, credit, grade, code: text(get('code')), type: text(get('type')), sem: semester(get('year'), get('term')) ?? now[i] ?? null });
        });
      }
    }
    return rows;
  }

  // 재수강은 C+ 이하만 가능하고 P로 이수한 과목은 안 됨 (수강편람 '재수강 안내')
  const low = g => /^(C\+|C0|D\+|D0)$/.test(g);
  const failed = g => /^(F|FA|NP|N|U|W|NF)$/.test(g);
  const gpa = list => {
    const g = list.filter(r => r.grade in POINT && r.credit), sum = g.reduce((a, r) => a + r.credit, 0);
    return sum ? g.reduce((a, r) => a + POINT[r.grade] * r.credit, 0) / sum : null;
  };

  function summarize(rows, rule) {
    const best = new Map(); // 재수강은 가장 좋은 성적 한 번만
    for (const r of rows) {
      const k = key(r.name), old = best.get(k), rank = x => failed(x.grade) ? -1 : POINT[x.grade] ?? 5;
      if (!old || rank(r) > rank(old)) best.set(k, r);
    }
    const kept = [...best.values()], done = kept.filter(r => !failed(r.grade));
    // 직전 학기: 계절학기를 뺀 가장 최근 정규 학기
    const last = Math.max(0, ...rows.map(r => r.sem).filter(s => s && Number.isInteger(s)));
    const recent = rows.filter(r => r.sem === last), lastGpa = last ? gpa(recent) : null;
    const lastCredits = recent.filter(r => !failed(r.grade)).reduce((a, r) => a + r.credit, 0);
    return {
      done, failed: kept.filter(r => failed(r.grade)), credits: done.reduce((a, r) => a + r.credit, 0), gpa: gpa(kept), lastGpa, lastCredits,
      limit: rule.base + (lastGpa !== null && lastGpa >= rule.gpa && lastCredits >= (rule.min || 0) ? rule.bonus : 0),
    };
  }

  const api = { parse, summarize, key, low };
  if (typeof module !== 'undefined') module.exports = api; else window.Transcript = api;
}
