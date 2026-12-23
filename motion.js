// 움직임만 모아둔 파일. 과목 블록은 모두 같은 스프링으로 움직입니다.
{
  const reduce = matchMedia('(prefers-reduced-motion:reduce)');
  const still = () => reduce.matches;
  const curve = getComputedStyle(document.documentElement).getPropertyValue('--spring').trim();
  const SPRING = curve && CSS.supports('animation-timing-function', curve) ? curve : 'cubic-bezier(.2,.9,.25,1)';
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = t => t * t * (3 - 2 * t);
  const mix = (a, b, t) => a + (b - a) * t;

  /* 숫자가 굴러가며 바뀜 */
  const rolls = new WeakMap();
  function roll(el, to, from = +el.textContent || 0) {
    cancelAnimationFrame(rolls.get(el));
    if (still() || from === to || document.hidden) { el.textContent = to; return; }
    const t0 = performance.now(), ms = 300 + Math.min(500, Math.abs(to - from) * 30);
    const tick = now => {
      const t = clamp((now - t0) / ms);
      el.textContent = Math.round(mix(from, to, 1 - (1 - t) ** 3));
      if (t < 1) rolls.set(el, requestAnimationFrame(tick));
    };
    el.textContent = from; rolls.set(el, requestAnimationFrame(tick));
  }

  const copy = (el, box) => {
    const c = el.cloneNode(true);
    c.className = 'block flyer'; c.removeAttribute('data-drop'); c.setAttribute('aria-hidden', 'true'); c.tabIndex = -1;
    Object.assign(c.style, { left: box.left + 'px', top: box.top + 'px', width: box.width + 'px', height: box.height + 'px' });
    document.body.append(c); return c;
  };
  const frame = b => ({ left: b.left + 'px', top: b.top + 'px', width: b.width + 'px', height: b.height + 'px' });

  /* 블록이 한 자리에서 다른 자리로, 살짝 떠올랐다가 내려앉음 */
  function fly(el, from, to, delay, fade) {
    if (still()) return Promise.resolve();
    const c = copy(el, from), way = Math.hypot(to.left - from.left, to.top - from.top);
    const ms = clamp(420 + way * .45, 480, 900), lean = clamp((to.left - from.left) / 90, -7, 7);
    c.animate([{ transform: 'none' }, { transform: `translateY(${-clamp(way * .09, 8, 60)}px) rotate(${lean}deg)`, offset: .3 }, { transform: 'none', offset: .75 }, { transform: 'none' }], { duration: ms, delay, easing: 'ease-in-out', fill: 'both' });
    if (fade) c.animate([{ opacity: 1 }, { opacity: 1, offset: .4 }, { opacity: 0, offset: .7 }, { opacity: 0 }], { duration: ms, delay, fill: 'both' });
    return c.animate([frame(from), frame(to)], { duration: ms, delay, easing: SPRING, fill: 'both' }).finished.catch(() => {}).then(() => c.remove());
  }
  /* 쏙: 작은 알약이 날아가 칸에 빨려 들어간 뒤 말랑하게 눌렸다 펴짐 */
  function plop(el, from) {
    if (still()) return Promise.resolve();
    const to = el.getBoundingClientRect();
    if (from) {
      const c = copy(el, to), w = Math.min(to.width, 104), h = 38, sx = from.left + from.width / 2 - w / 2, sy = from.top + from.height / 2 - h / 2;
      const ex = to.left + to.width / 2 - w / 2, ey = to.top + to.height / 2 - h / 2, side = ex < sx ? -1 : 1, up = Math.min(sy, ey) - clamp(Math.abs(ex - sx) * .16, 26, 90);
      c.replaceChildren(c.querySelector('b')); c.classList.add('pill');
      Object.assign(c.style, { left: 0, top: 0, width: w + 'px', height: h + 'px', borderRadius: '19px', justifyContent: 'center' });
      const at = (x, y, r, s) => `translate(${x}px,${y}px) rotate(${r}deg) scale(${s})`;
      return c.animate([
        { transform: at(sx, sy, 0, .3), opacity: 0, easing: 'cubic-bezier(.2,.8,.3,1)' },
        { transform: at(mix(sx, ex, .45), up, side * 9, 1.1), opacity: 1, offset: .5, easing: 'cubic-bezier(.6,0,.9,.5)' },
        { transform: at(ex, ey, 0, .86), opacity: 1 },
      ], { duration: 460, fill: 'both' }).finished.catch(() => {}).then(() => { c.remove(); squish(el); });
    }
    squish(el); return Promise.resolve();
  }
  function squish(el) {
    el.classList.remove('flying');
    el.animate([
      { transform: 'scale(.55,.4)', borderRadius: '24px', easing: 'cubic-bezier(.2,.9,.4,1)' }, { transform: 'scale(1.12,.86)', offset: .24 }, { transform: 'scale(.93,1.1)', offset: .44 },
      { transform: 'scale(1.045,.965)', offset: .64 }, { transform: 'scale(.985,1.012)', offset: .82 }, { transform: 'none' },
    ], { duration: 620, easing: 'ease-in-out' });
  }
  /* 윤곽이 다른 분반 자리로 미끄러짐 */
  function slide(el, from) {
    if (still() || !from) return;
    const to = el.getBoundingClientRect();
    el.animate([{ transform: `translate(${from.left - to.left}px,${from.top - to.top}px)` }, { transform: 'none' }], { duration: 620, easing: SPRING });
  }
  /* 뺀 블록은 힘이 빠지듯 떨어짐 */
  function vanish(el) {
    if (still()) return;
    const c = copy(el, el.getBoundingClientRect()), r = Math.random() * 16 - 8;
    c.animate([{ transform: 'none', opacity: 1 }, { transform: `translateY(90px) rotate(${r}deg) scale(.9)`, opacity: 0 }], { duration: 380, easing: 'cubic-bezier(.5,0,.9,.6)', fill: 'both' }).finished.catch(() => {}).then(() => c.remove());
  }

  /* 첫 화면: 흩어짐(0) → 전체 목록(1) → 들은 과목이 빠진 목록(2) → 시간표(3) */
  function story({ story, stage, lines, holder, caps, items, open, span }) { // items: 시간이 있는 7과목 + 빠질 5과목
    const KEYS = [[0, 0], [.04, 0], [.28, 1], [.4, 1], [.56, 2], [.66, 2], [.9, 3], [1, 3]];
    const WIDE = [[9, 20], [28, 11], [51, 8], [73, 13], [90, 25], [9, 52], [91, 56], [12, 82], [31, 91], [52, 93], [72, 88], [89, 83]];
    const SLIM = [[25, 5], [73, 7], [21, 14], [78, 16], [29, 23], [70, 25], [76, 76], [24, 77], [70, 85], [28, 86], [77, 94], [23, 95]];
    const PROPS = ['x', 'y', 'w', 'h', 'r', 'c', 'e'];
    const rows = [0, 7, 1, 8, 2, 9, 3, 10, 4, 5, 11, 6]; // 전체 목록에서의 순서
    const pieces = items.flatMap((it, i) => (it.times || [null]).map((time, k) => {
      const el = document.createElement('div'), b = document.createElement('b'), em = document.createElement('em');
      b.textContent = it.name; em.textContent = it.tag; el.className = 'piece'; el.style.setProperty('--t', it.color); el.append(b, em);
      if (k) holder.prepend(el); else holder.append(el);
      return { el, b, em, it, i, k, time, now: null, vel: {} };
    }));
    let W = 0, H = 0, slim = false, states = [], at = 0, run = 0, last = 0, seen = false;
    const mouse = { x: -999, y: -999 };

    function measure() {
      W = stage.clientWidth; H = stage.clientHeight; if (!W) return;
      slim = W < 735;
      const edge = Math.max(slim ? 16 : 24, (W - 1200) / 2), top = slim ? 176 : 40, low = H - (slim ? 20 : 40), n = items.length, keep = n - items.filter(x => x.gone).length;
      const gw = slim ? W - 32 : Math.min(760, W * .56), gh = Math.min(low - top - (slim ? 44 : 0), 640), gx = W - edge - gw, gy = slim ? top + 44 : (H - gh) / 2, side = slim ? 30 : 48;
      Object.assign(lines.style, { left: gx + 'px', top: gy + 'px', width: gw + 'px', height: gh + 'px' });
      const lw = slim ? W - 32 : Math.min(460, W * .42), lx = slim ? 16 : W - edge - lw, bw = slim ? 116 : clamp(W * .14, 150, 230), bh = slim ? Math.min(50, H * .06) : clamp(W * .056, 66, 88);
      const full = Math.min(50, (low - top) / n - 6), some = Math.min(68, (low - top) / keep - 8);
      states = pieces.map(p => {
        const [px, py] = (slim ? SLIM : WIDE)[p.i], row = rows.indexOf(p.i), tilt = (p.i * 47 % 17) - 8;
        const a = { x: px / 100 * W - bw / 2, y: py / 100 * H - bh / 2, w: bw, h: bh, r: tilt, c: bh * .32, e: 1 };
        const b = { x: lx, y: (slim ? top : (H - n * (full + 6)) / 2) + row * (full + 6), w: lw, h: full, r: 0, c: 13, e: 0 };
        const c = p.it.gone ? { ...b, x: b.x + tilt * 9, y: H + 90 + p.i * 14, r: tilt * 2.2 }
          : { ...b, y: (slim ? top : (H - keep * (some + 8)) / 2) + p.i * (some + 8), h: some, c: 16, e: some > 48 ? 1 : 0 };
        const cw = (gw - side) / 5, gap = slim ? 1 : 4, t = p.time;
        const d = t ? { x: gx + side + t.day * cw + gap, y: gy + 44 + (t.from - open) / span * (gh - 44), w: cw - gap * 2, h: (t.to - t.from) / span * (gh - 44) - 2, r: 0, c: slim ? 8 : 11, e: 1 } : c;
        return [a, b, c, d];
      });
      wake();
    }
    const progress = () => {
      const t = clamp((story.getBoundingClientRect().top - 52) / -(story.offsetHeight - H));
      const k = KEYS.findIndex(x => x[0] >= t);
      return k < 1 ? 0 : mix(KEYS[k - 1][1], KEYS[k][1], (t - KEYS[k - 1][0]) / (KEYS[k][0] - KEYS[k - 1][0]));
    };
    function caption(el, o) { el.style.opacity = o; el.style.visibility = o > .02 ? 'visible' : 'hidden'; el.style.transform = el === caps[0] || !slim ? `translateY(calc(-50% + ${(1 - o) * 30}px))` : `translateY(${(1 - o) * 16}px)`; }

    function tick(now) {
      run = 0;
      if (!seen || !states.length) return;
      const dt = Math.min(.034, (now - last) / 1000 || .016); last = now;
      at = progress(); if (still()) at = Math.round(at);
      const loose = clamp(1 - at * 1.6), sec = now / 1000;
      let busy = loose > 0 && !still();
      caption(caps[0], clamp(1 - at * 3)); caption(caps[1], clamp((at - .55) * 3) * clamp((2.45 - at) * 4)); caption(caps[2], clamp((at - 2.5) * 3));
      lines.style.opacity = clamp((at - 2.2) * 1.8);
      pieces.forEach((p, n) => {
        // 과목마다 조금씩 늦게 출발해 한 덩어리로 움직이지 않게 함
        const leg = Math.min(2, Math.floor(at)), late = (p.i % 7) / 7 * .35, t = smooth(clamp(((at - leg) - late) / .65)), [a, b] = [states[n][leg], states[n][leg + 1]], goal = {};
        for (const k of PROPS) goal[k] = mix(a[k], b[k], t);
        if (loose && !still()) {
          goal.x += Math.sin(sec * .55 + p.i * 1.7) * 10 * loose; goal.y += Math.cos(sec * .7 + p.i * 2.3) * 12 * loose; goal.r += Math.sin(sec * .5 + p.i) * 2.5 * loose;
          const dx = goal.x + goal.w / 2 - mouse.x, dy = goal.y + goal.h / 2 - mouse.y, d = Math.hypot(dx, dy) || 1, push = clamp(1 - d / 240) ** 2 * 90 * loose;
          goal.x += dx / d * push; goal.y += dy / d * push; goal.r += dx / d * push * .12;
        }
        p.now ??= still() ? { ...goal } : { ...goal, x: mix(goal.x, W / 2 - goal.w / 2, .45), y: mix(goal.y, H / 2, .45), r: goal.r * 3 };
        const v = p.vel, stiff = 95 - (p.i % 5) * 8, damp = 2 * Math.sqrt(stiff) * .8;
        for (const k of PROPS) {
          if (still()) { p.now[k] = goal[k]; continue; }
          for (let s = 0; s < 2; s++) { v[k] = (v[k] || 0) + ((goal[k] - p.now[k]) * stiff - (v[k] || 0) * damp) * dt / 2; p.now[k] += v[k] * dt / 2; }
          if (Math.abs(goal[k] - p.now[k]) + Math.abs(v[k]) > .05) busy = true;
        }
        const q = p.now, st = p.el.style;
        st.transform = `translate3d(${q.x.toFixed(2)}px,${q.y.toFixed(2)}px,0) rotate(${q.r.toFixed(2)}deg)`;
        st.width = q.w.toFixed(1) + 'px'; st.height = q.h.toFixed(1) + 'px'; st.borderRadius = q.c.toFixed(1) + 'px';
        p.em.style.height = clamp(q.e) * 1.3 + 'em';
        if (p.k) p.b.style.opacity = p.em.style.opacity = clamp((at - 2.6) * 4); // 갈라지기 전에는 뒤쪽 블록의 글자를 숨김
        p.el.classList.toggle('gone', !!p.it.gone && at > .92);
      });
      if (busy) wake();
    }
    const wake = () => { run ||= requestAnimationFrame(tick); };
    const ro = new ResizeObserver(measure); ro.observe(stage);
    const io = new IntersectionObserver(e => { seen = e[e.length - 1].isIntersecting; last = performance.now(); wake(); }); io.observe(stage);
    addEventListener('scroll', wake, { passive: true });
    stage.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; const b = stage.getBoundingClientRect(); mouse.x = e.clientX - b.left; mouse.y = e.clientY - b.top; wake(); });
    stage.addEventListener('pointerleave', () => { mouse.x = mouse.y = -999; wake(); });
  }

  window.Motion = { still, roll, fly, plop, slide, vanish, story };
}
