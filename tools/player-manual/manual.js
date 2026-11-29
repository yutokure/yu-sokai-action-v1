(() => {
  const contents = document.getElementById("contents");
  const compact = matchMedia("(max-width: 52rem)");
  const fitSidebar = () => { contents.open = !compact.matches; };
  compact.addEventListener("change", fitSidebar);
  fitSidebar();

  const languages = document.getElementById("language-picker");
  languages.addEventListener("keydown", event => {
    if (event.key !== "Escape" || !languages.open) return;
    languages.open = false;
    languages.querySelector("summary").focus();
  });
  function updateAnchor() {
    const current = location.hash;
    let target;
    try { target = document.getElementById(decodeURIComponent(current.slice(1))); }
    catch (error) { if (!(error instanceof URIError)) throw error; }
    const section = /^(guide|chapter|topic)-/u.test(target?.id ?? "") ? current : "";
    for (const link of languages.querySelectorAll("[data-locale]")) {
      link.setAttribute("href", link.getAttribute("href").split("#")[0] + section);
    }
    if (target?.matches("details.topic")) target.open = true;
  }
  addEventListener("hashchange", updateAnchor);
  updateAnchor();

  const form = document.getElementById("manual-search");
  if (!Array.isArray(window.manualSearchIndex)) return;
  const input = document.getElementById("q");
  const results = document.getElementById("search-results");
  const status = document.getElementById("search-status");
  const items = document.getElementById("search-items");
  const locale = document.documentElement.lang;
  const normal = value => value.normalize("NFKC").toLocaleLowerCase(locale).replace(/\s+/gu, " ").trim();
  const format = new Intl.NumberFormat(locale);
  let index;

  function search() {
    const terms = normal(input.value).split(" ").filter(Boolean);
    results.hidden = !terms.length;
    items.replaceChildren();
    if (!terms.length) {
      status.textContent = "";
      return;
    }

    index ??= window.manualSearchIndex.map(entry => ({
      ...entry, titleText: normal(entry.title), fullText: normal(entry.title + " " + entry.text)
    }));
    const matches = index.filter(({ fullText }) => terms.every(term => fullText.includes(term)));
    const ranked = matches.filter(({ titleText }) => terms.every(term => titleText.includes(term)))
      .concat(matches.filter(({ titleText }) => !terms.every(term => titleText.includes(term))));
    status.textContent = ranked.length ? format.format(ranked.length) : form.dataset.empty;
    for (const entry of ranked) {
      const row = document.createElement("li");
      const link = document.createElement("a");
      link.href = form.dataset.prefix + entry.id + ".html";
      link.lang = entry.locale;
      link.textContent = entry.title;
      row.append(link);
      if (entry.status !== "original") {
        const badge = document.createElement("span");
        badge.className = "article-state " + entry.status;
        badge.textContent = form.dataset[entry.status];
        row.append(badge);
      }
      items.append(row);
    }
  }
  form.addEventListener("submit", event => { event.preventDefault(); search(); });
  input.addEventListener("input", search);
  input.addEventListener("keydown", event => {
    if (event.key !== "Escape" || !input.value) return;
    input.value = "";
    search();
  });
  form.hidden = false;
  search();
  addEventListener("pageshow", search);
})();
