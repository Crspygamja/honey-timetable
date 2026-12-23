// 음성 입력. 쓸 수 있는 방법을 찾아 같은 모양으로 돌려주고, 없으면 null
{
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
    const listen = (ok, no) => {
      r = new Speech(); r.lang = 'ko-KR'; r.interimResults = true;
      r.continuous = !/Android/.test(navigator.userAgent); // 안드로이드 크롬은 이어 듣기에서 같은 말을 되풀이해, 한 마디씩 듣고 다시 켬
      r.onstart = () => { born = Date.now(); on.state(true); ok?.(); };
      r.onerror = e => { if (e.error !== 'no-speech' && e.error !== 'aborted') { wanted = false; no?.({ code: e.error }); } };
      // 브라우저가 조용하다고 스스로 끄면 다시 켬. 켜자마자 꺼지기를 되풀이하면 멈춤
      r.onend = () => { quick = Date.now() - born < 800 ? quick + 1 : 0; if (wanted && quick < 3) return listen(); wanted = false; on.state(false); };
      r.onresult = e => {
        let live = '';
        for (let i = e.resultIndex; i < e.results.length; i++) e.results[i].isFinal ? on.final(e.results[i][0].transcript) : live += e.results[i][0].transcript;
        if (live) on.partial(live);
      };
      try { r.start(); } catch (e) { wanted = false; on.state(false); no?.({ code: e.name }); }
    };
    return { start: () => new Promise((ok, no) => { wanted = true; quick = 0; listen(ok, no); }), stop: async () => { wanted = false; r?.stop(); } };
  }
  window.Voice = { open };
}
