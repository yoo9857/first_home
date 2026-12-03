// ==========================================================
// 탭 전환 (공통)
// <button class="tab" data-tab="패널id"> 를 누르면
// <div class="tab-panel" id="패널id"> 하나만 보여 줘요.
// 주소 끝에 #패널id 를 붙이면 그 탭으로 바로 열려요. (예: solar.html#jovian)
// ==========================================================
(function () {
  const tabs = document.querySelectorAll(".tab[data-tab]");
  const panels = document.querySelectorAll(".tab-panel");
  if (!tabs.length) return;

  function show(id) {
    tabs.forEach(t => {
      const on = t.dataset.tab === id;
      t.classList.toggle("active", on);
      t.setAttribute("aria-selected", on);
    });
    panels.forEach(p => (p.hidden = p.id !== id));
  }

  tabs.forEach(t =>
    t.addEventListener("click", () => {
      show(t.dataset.tab);
      history.replaceState(null, "", "#" + t.dataset.tab);
    })
  );

  const fromHash = location.hash.slice(1);
  const valid = [...tabs].some(t => t.dataset.tab === fromHash);
  show(valid ? fromHash : tabs[0].dataset.tab);
})();
