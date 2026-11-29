(() => {
  if (!navigator.clipboard?.writeText) return;
  const guide = document.querySelector("#hunt-guide");
  const status = guide.querySelector(".hunt-status");
  let clearStatus;

  for (const button of guide.querySelectorAll(".hunt-copy")) {
    button.hidden = false;
    button.addEventListener("click", async () => {
      const entry = button.closest(".hunt-query");
      try {
        await navigator.clipboard.writeText(entry.querySelector("code").textContent);
        status.textContent = "Copied: " + entry.querySelector("summary").textContent;
      } catch {
        status.textContent = "Clipboard unavailable. Select and copy the query text.";
      }
      clearTimeout(clearStatus);
      clearStatus = setTimeout(() => { status.textContent = ""; }, 4000);
    });
  }
})();
