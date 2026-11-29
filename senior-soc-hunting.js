(() => {
  const guide = document.querySelector("#hunt-guide");
  const status = guide.querySelector(".hunt-status");
  const filters = guide.querySelector("#hunt-filters");
  const search = guide.querySelector("#hunt-search");
  const platform = guide.querySelector("#hunt-platform");
  const goal = guide.querySelector("#hunt-goal");
  const result = guide.querySelector("#hunt-result-count");
  const groups = [...guide.querySelectorAll(".hunt-platform[id]")].map((section) => ({
    section,
    entries: [...section.querySelectorAll(".hunt-query")].map((entry) => ({
      entry,
      goals: entry.dataset.goal.split(" "),
      keywords: `${section.querySelector("h2").textContent} ${entry.textContent} ${entry.dataset.goal}`.toLowerCase(),
    })),
  }));
  let clearStatus;

  const apply = () => {
    const terms = search.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const visible = [];
    for (const { section, entries } of groups) {
      let matches = 0;
      for (const { entry, goals, keywords } of entries) {
        const show = (!platform.value || section.id === platform.value)
          && (!goal.value || goals.includes(goal.value))
          && terms.every((term) => keywords.includes(term));
        entry.hidden = !show;
        if (show) {
          matches += 1;
          visible.push(entry);
        }
      }
      section.hidden = matches === 0;
    }
    result.textContent = visible.length
      ? `${visible.length} ${visible.length === 1 ? "query" : "queries"} shown.`
      : "No queries match. Try another term or clear the filters.";
    if (visible.length === 1) visible[0].open = true;
  };

  const reset = () => {
    search.value = platform.value = goal.value = "";
    apply();
  };

  const followLink = () => {
    const id = window.location.hash.slice(1);
    const target = document.getElementById(id);
    if (!target) return;
    if (target.matches(".hunt-query")) {
      if (target.hidden) reset();
      target.open = true;
    } else if (target.matches(".hunt-platform[id]") && target.hidden) {
      reset();
    } else {
      return;
    }
    target.scrollIntoView({ block: "start" });
  };

  filters.hidden = false;
  search.addEventListener("input", apply);
  platform.addEventListener("change", apply);
  goal.addEventListener("change", apply);
  guide.querySelector("#hunt-reset").addEventListener("click", () => {
    reset();
    search.focus();
  });
  apply();
  followLink();
  window.addEventListener("hashchange", followLink);

  if (!navigator.clipboard?.writeText) return;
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
