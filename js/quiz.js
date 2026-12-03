// ==========================================================
// 문제 카드 동작 (공통)
// 문제는 data/quiz-*.csv 에서 만들어진 QUIZ_SETS 를 써요.
// - data-quiz="묶음이름" 카드가 있는 페이지(태양계): 카드를 누를 때
//   그 묶음의 제목과 문제를 그려요. (팝업 열기는 modal.js 가 해요)
// - 그런 카드가 없는 페이지(홈): 첫 번째 묶음을 처음부터 그려요.
//
// 보기 방식
// - 목록형(기본): 문제를 위아래로 모두 보여 줘요. (홈 사이드바)
// - 슬라이드형: <div id="quiz-list" data-mode="slide"> 이면 한 문제씩 보여 주고,
//   답을 고르면 "다음 →" 으로 넘어가요. (태양계 팝업)
//   슬라이드 순서: 문제 1~N → 결과 → 오답풀이 1~K
//
// 틀리면 해설 아래에 "🔍 왜 틀렸을까?"(CSV 오답풀이 열)가 함께 보여요.
// ==========================================================
(function () {
  const list = document.getElementById("quiz-list");
  if (!list) return;
  const scoreEl = document.getElementById("score");
  const totalEl = document.getElementById("total");
  const titleEl = document.querySelector("[data-quiz-title]");
  const resetBtn = document.getElementById("reset");
  const isSlide = list.dataset.mode === "slide";

  // 슬라이드형 조작 버튼
  const prevBtn = document.querySelector("[data-slide-prev]");
  const nextBtn = document.querySelector("[data-slide-next]");
  const dotsEl = document.getElementById("slide-dots");

  let items = [];
  let score = 0;
  let current = 0;   // 지금 보고 있는 슬라이드 번호
  let results = [];  // 문제마다 null(안 풂) 또는 { ok: 정답여부, picked: 고른 보기 번호 }

  const wrongList = () => items.map((_, i) => i).filter(i => results[i] && !results[i].ok);
  const RESULT = () => items.length;            // 결과 슬라이드 번호
  const isReview = i => i > items.length;       // 오답풀이 슬라이드인지

  // ── 문제 카드 하나 만들기 ──
  function makeCard(item, i) {
    const card = document.createElement("div");
    card.className = "quiz";
    card.innerHTML = `
      <div class="num">Q${i + 1}${isSlide ? ` <span>/ ${items.length}</span>` : ""}</div>
      <div class="q">${item.q}</div>
      <div class="opts"></div>
      <div class="explain">💡 ${item.explain}</div>
      ${item.wrong ? `<div class="why"><b>🔍 왜 틀렸을까?</b> ${item.wrong}</div>` : ""}`;
    const opts = card.querySelector(".opts");

    item.options.forEach((text, idx) => {
      const btn = document.createElement("button");
      btn.textContent = text;
      btn.addEventListener("click", () => {
        const buttons = opts.querySelectorAll("button");
        buttons.forEach(b => (b.disabled = true));
        buttons[item.answer].classList.add("correct");
        const ok = idx === item.answer;
        if (ok) score++;
        else { btn.classList.add("wrong"); card.classList.add("missed"); }
        results[i] = { ok, picked: idx };
        scoreEl.textContent = score;
        card.classList.add("done");
        if (isSlide) updateNav();
      });
      opts.appendChild(btn);
    });
    return card;
  }

  // ── 결과 화면 ──
  function makeResult() {
    const box = document.createElement("div");
    box.className = "quiz quiz-result";
    box.innerHTML = `
      <div class="result-emoji"></div>
      <div class="result-score"></div>
      <p class="result-msg"></p>
      <div class="result-actions">
        <button class="slide-btn primary" type="button" data-review>📝 오답풀이 보기</button>
        <button class="slide-btn" type="button" data-retry>↺ 다시 풀기</button>
      </div>`;
    box.querySelector("[data-retry]").addEventListener("click", () => render());
    box.querySelector("[data-review]").addEventListener("click", () => go(RESULT() + 1));
    return box;
  }

  function fillResult() {
    const box = list.querySelector(".quiz-result");
    const total = items.length;
    const wrongCount = wrongList().length;
    const rate = total ? score / total : 0;
    const [emoji, msg] =
      rate === 1 ? ["🏆", "모두 맞혔어요! 우주 박사예요."] :
      rate >= 0.6 ? ["🚀", `잘했어요! 틀린 ${wrongCount}문제를 오답풀이로 확인해 봐요.`] :
                    ["🌙", `괜찮아요. 틀린 ${wrongCount}문제를 오답풀이로 정리하고 다시 도전해 봐요.`];
    box.querySelector(".result-emoji").textContent = emoji;
    box.querySelector(".result-score").innerHTML = `<b>${score}</b> / ${total}`;
    box.querySelector(".result-msg").textContent = msg;
    const reviewBtn = box.querySelector("[data-review]");
    reviewBtn.hidden = wrongCount === 0;
    reviewBtn.textContent = `📝 오답풀이 보기 (${wrongCount})`;
  }

  // ── 오답풀이 슬라이드 (결과 화면에 올 때마다 새로 만들기) ──
  function buildReviews() {
    list.querySelectorAll(".quiz-review").forEach(el => el.remove());
    const wrong = wrongList();
    wrong.forEach((qi, k) => {
      const item = items[qi];
      const picked = results[qi].picked;
      const box = document.createElement("div");
      box.className = "quiz quiz-review";
      box.innerHTML = `
        <div class="num">오답풀이 ${k + 1} <span>/ ${wrong.length} · Q${qi + 1}</span></div>
        <div class="q">${item.q}</div>
        <div class="review-row no"><span>❌ 내 답</span>${item.options[picked]}</div>
        <div class="review-row ok"><span>✅ 정답</span>${item.options[item.answer]}</div>
        <div class="review-text">💡 ${item.explain}</div>
        ${item.wrong ? `<div class="review-text why-text"><b>🔍 왜 틀렸을까?</b> ${item.wrong}</div>` : ""}`;
      list.appendChild(box);
    });
  }

  // ── 슬라이드 이동 ──
  function go(n) {
    if (n === RESULT()) { buildReviews(); fillResult(); }
    const slides = list.children;
    current = Math.max(0, Math.min(n, slides.length - 1));
    [...slides].forEach((s, i) => s.classList.toggle("active", i === current));
    updateNav();
  }

  function next() {
    const lastSlide = list.children.length - 1;
    if (isReview(current) && current === lastSlide) go(RESULT()); // 마지막 오답풀이 → 결과로
    else go(current + 1);
  }

  function setDots(count, activeIdx, colorOf) {
    dotsEl.innerHTML = "";
    for (let i = 0; i < count; i++) {
      const d = document.createElement("span");
      d.className = "dot";
      const c = colorOf(i);
      if (c) d.classList.add(c);
      if (i === activeIdx) d.classList.add("current");
      dotsEl.appendChild(d);
    }
  }

  function updateNav() {
    if (!nextBtn) return;
    const show = (btn, on) => (btn.style.visibility = on ? "visible" : "hidden");
    const qColor = i => (results[i] ? (results[i].ok ? "ok" : "no") : "");

    if (current < RESULT()) {
      // 문제 풀기
      show(prevBtn, true); show(nextBtn, true);
      prevBtn.disabled = current === 0;
      nextBtn.disabled = !results[current];
      nextBtn.textContent = current === items.length - 1 ? "결과 보기 →" : "다음 →";
      setDots(items.length, current, qColor);
    } else if (current === RESULT()) {
      // 결과 화면
      show(prevBtn, false); show(nextBtn, false);
      setDots(items.length, -1, qColor);
    } else {
      // 오답풀이
      const k = current - RESULT() - 1;
      const total = list.children.length - RESULT() - 1;
      show(prevBtn, true); show(nextBtn, true);
      prevBtn.disabled = false;
      nextBtn.disabled = false;
      nextBtn.textContent = k === total - 1 ? "결과로 ↩" : "다음 오답 →";
      setDots(total, k, () => "no");
    }
  }

  // ── 전체 그리기 ──
  function render(newItems) {
    if (newItems) items = newItems;
    score = 0;
    results = items.map(() => null);
    scoreEl.textContent = 0;
    totalEl.textContent = items.length;
    list.innerHTML = "";
    items.forEach((item, i) => list.appendChild(makeCard(item, i)));

    if (isSlide) {
      list.appendChild(makeResult());
      go(0);
    } else {
      list.scrollTop = 0;
    }
  }

  if (isSlide && nextBtn) {
    nextBtn.addEventListener("click", next);
    prevBtn.addEventListener("click", () => go(current - 1));
    // 키보드 ← → 로도 넘기기 (팝업이 열려 있을 때)
    document.addEventListener("keydown", e => {
      if (!list.offsetParent) return; // 화면에 안 보이면 무시
      const visible = b => b.style.visibility !== "hidden" && !b.disabled;
      if (e.key === "ArrowRight" && visible(nextBtn)) next();
      if (e.key === "ArrowLeft" && visible(prevBtn)) go(current - 1);
    });
  }
  if (resetBtn) resetBtn.addEventListener("click", () => render());

  if (typeof QUIZ_SETS === "undefined") return;

  function showSet(key) {
    const set = QUIZ_SETS[key];
    if (!set) return;
    if (titleEl) titleEl.textContent = set.title;
    render(set.items);
  }

  const triggers = document.querySelectorAll("[data-quiz]");
  if (triggers.length) {
    // 카드를 누르면 그 묶음으로 바꿔 그리기
    triggers.forEach(el => el.addEventListener("click", () => showSet(el.dataset.quiz)));
  } else {
    // 카드가 없으면 첫 번째 묶음을 바로 그리기
    showSet(Object.keys(QUIZ_SETS)[0]);
  }
})();
