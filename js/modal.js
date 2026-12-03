// ==========================================================
// 가운데 팝업 (공통)
// 열기: data-modal-open="팝업id" 가 붙은 요소를 클릭 (또는 Enter)
// 닫기: ✕ 버튼(data-modal-close), 바깥 어두운 영역 클릭, Esc 키
// ==========================================================
(function () {
  let current = null;

  function open(id) {
    const modal = document.getElementById(id);
    if (!modal) return;
    modal.hidden = false;
    document.body.classList.add("modal-open");
    current = modal;
    const closeBtn = modal.querySelector("[data-modal-close]");
    if (closeBtn) closeBtn.focus();
  }

  function close() {
    if (!current) return;
    current.hidden = true;
    document.body.classList.remove("modal-open");
    current = null;
  }

  document.querySelectorAll("[data-modal-open]").forEach(el => {
    el.addEventListener("click", () => open(el.dataset.modalOpen));
    el.addEventListener("keydown", e => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        el.click(); // 클릭과 똑같이: 팝업 + 문제 묶음 + 효과음
      }
    });
  });

  document.querySelectorAll(".modal").forEach(modal => {
    modal.addEventListener("click", e => {
      // 어두운 바깥 영역이나 ✕ 버튼을 눌렀을 때만 닫기
      if (e.target === modal || e.target.closest("[data-modal-close]")) close();
    });
  });

  document.addEventListener("keydown", e => {
    if (e.key === "Escape") close();
  });
})();
