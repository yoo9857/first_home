// ==========================================================
// 효과음 SFX (공통)
// 소리 파일 없이 브라우저(Web Audio)로 직접 만들어요.
// 사용: 요소에 data-sfx="소리이름" 을 붙이면 클릭할 때 재생돼요.
//   예) <article data-sfx="warp">
// 소리 목록: warp(우주 워프 + 반짝), (필요하면 아래 SOUNDS 에 추가)
// ==========================================================
(function () {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return;
  let ctx = null;
  const VOLUME = 0.35; // 전체 볼륨 (0 ~ 1)

  function getCtx() {
    if (!ctx) ctx = new AudioCtx();
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  // 하얀 잡음 (바람·슉 소리 재료)
  function noise(ac, seconds) {
    const buf = ac.createBuffer(1, ac.sampleRate * seconds, ac.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource();
    src.buffer = buf;
    return src;
  }

  const SOUNDS = {
    // 우주로 빨려 들어가는 "슈우웅" + 별빛 "띠링"
    warp() {
      const ac = getCtx();
      const t = ac.currentTime;
      const out = ac.createGain();
      out.gain.value = VOLUME;
      out.connect(ac.destination);

      // 1) 슈우웅: 잡음을 좁은 필터로 낮은 소리 → 높은 소리로 쓸어 올리기
      const whoosh = noise(ac, 0.9);
      const bp = ac.createBiquadFilter();
      bp.type = "bandpass";
      bp.Q.value = 6;
      bp.frequency.setValueAtTime(250, t);
      bp.frequency.exponentialRampToValueAtTime(3200, t + 0.55);
      const wg = ac.createGain();
      wg.gain.setValueAtTime(0.0001, t);
      wg.gain.exponentialRampToValueAtTime(0.9, t + 0.25);
      wg.gain.exponentialRampToValueAtTime(0.0001, t + 0.8);
      whoosh.connect(bp).connect(wg).connect(out);
      whoosh.start(t);
      whoosh.stop(t + 0.9);

      // 2) 낮게 깔리는 우주 울림
      const hum = ac.createOscillator();
      hum.type = "sine";
      hum.frequency.setValueAtTime(90, t);
      hum.frequency.exponentialRampToValueAtTime(180, t + 0.6);
      const hg = ac.createGain();
      hg.gain.setValueAtTime(0.0001, t);
      hg.gain.exponentialRampToValueAtTime(0.5, t + 0.15);
      hg.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
      hum.connect(hg).connect(out);
      hum.start(t);
      hum.stop(t + 0.95);

      // 3) 별빛 띠링: 높은 음 세 개를 차례로
      [1318.5, 1760, 2637].forEach((freq, i) => {
        const s = t + 0.38 + i * 0.09;
        const o = ac.createOscillator();
        o.type = "triangle";
        o.frequency.value = freq;
        const g = ac.createGain();
        g.gain.setValueAtTime(0.0001, s);
        g.gain.exponentialRampToValueAtTime(0.35, s + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, s + 0.5);
        o.connect(g).connect(out);
        o.start(s);
        o.stop(s + 0.55);
      });
    }
  };

  function play(name) {
    const fn = SOUNDS[name];
    if (!fn) return;
    try { fn(); } catch (e) { /* 소리가 안 나도 페이지는 그대로 동작 */ }
  }

  document.querySelectorAll("[data-sfx]").forEach(el => {
    el.addEventListener("click", () => play(el.dataset.sfx));
  });

  window.SFX = { play }; // 다른 스크립트에서도 SFX.play("warp") 로 쓸 수 있어요
})();
