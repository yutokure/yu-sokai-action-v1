import { applicationLocalization, t } from "./localization/index.js";
import { localizeElements } from "./localization/dom.js";
import "./localization/ja-blockdim.js";
import "./tutorial/mode-messages.js";
import "./localization/ja-shell.js";
import { handleDialogPad } from "./menu-dialog.js";
import { blockDimSourceId, resolveBlockDimIndex, resolveBlockDimRecord } from "./blockdim-records.js";
import { localizedPlayerLabel, playerLabel } from "./ui-display-names.js";
import { COLOR } from "./combat-ui-tokens.js";
import { acceptMenuAction } from "./menu-ui.js";
import { createMenuTabs, focusMenuControl, handleMenuKey, menuControlAvailable, moveDomMenu, repairMenuFocus } from "./ui-nav.js";

export const BLOCK_SLOTS = [
  ["dimensions", "dimensionIndex"], ["blocks1", "block1Index"],
  ["blocks2", "block2Index"], ["blocks3", "block3Index"]
];

export function blockSelectionIds(catalog, selection) {
  return BLOCK_SLOTS.map(([slot, key], i) => catalog?.[slot]?.[selection[key]]?.id ?? selection.missingIds?.[i] ?? null);
}

// An omitted slot preserves unknown provenance in old saves. JSON serializes
// unspecified array elements to null, which would incorrectly identify them as builtin.
export function blockSelectionSources(catalog, selection) {
  const sources = {};
  for (const [slot, key] of BLOCK_SLOTS) {
    const entry = catalog?.[slot]?.[selection[key]];
    const source = entry ? blockDimSourceId(entry) : selection.missingSources?.[slot];
    if (source !== undefined) sources[slot] = source;
  }
  return sources;
}

export function restoreBlockSelectionIds(catalog, selection, ids, sources = {}) {
  if (!Array.isArray(ids)) return;
  selection.missingIds = [];
  selection.missingSources = {};
  BLOCK_SLOTS.forEach(([slot, key], i) => {
    const id = ids[i];
    if (id == null) return; // Older saves can carry only the numeric selection.
    const source = sources?.[slot];
    selection[key] = resolveBlockDimIndex(catalog?.[slot], id, source);
    if (selection[key] < 0 && typeof id === "string" && id) {
      selection.missingIds[i] = id;
      if (source !== undefined) selection.missingSources[slot] = source;
    }
  });
}

function savedNumber(value) { return Number.isSafeInteger(value) ? String(value) : "—"; }

function entryName(entry) {
  const provider = blockDimSourceId(entry);
  const name = localizedPlayerLabel(entry.displayName, entry.name, entry.nameJa, entry.id);
  return provider ? t("blockdim.provided-name", { name, provider }) : name;
}

function entryDetails(entry, slot, typeLabel) {
  if (slot === "dimensions") return t("blockdim.base-level", { level: String(entry.baseLevel ?? 1) });
  return t("blockdim.entry-details", { level: String(entry.level ?? "—"), type: typeLabel(entry.type),
    size: String(entry.size ?? 0), depth: String(entry.depth ?? 0) });
}

function missingChoice(id, source) {
  if (!id) return t("blockdim.no-candidate");
  const owner = typeof source === "string" ? t("blockdim.need-mod", { source })
    : t(source === null ? "blockdim.standard-candidate" : "blockdim.unknown-source");
  return t("blockdim.missing-choice", { id, source: owner });
}

/** Filtering only controls the displayed choices. The host owns the four deployment indices. */
export function blockListView(entries, index, id, source, slot, query, typeLabel) {
  const rows = [];
  let current = null;
  let selectedIndex = -1;
  const needle = query.trim().toLowerCase();
  entries.forEach((entry, catalogIndex) => {
    const caption = entryName(entry);
    const details = entryDetails(entry, slot, typeLabel);
    const row = { index: catalogIndex, id: entry.id, source: blockDimSourceId(entry), caption };
    if (catalogIndex === index) current = { row, details };
    if (needle && !`${caption} ${details} ${entry.id} ${entry.type || ""}`.toLowerCase().includes(needle)) return;
    if (catalogIndex === index) selectedIndex = rows.length;
    rows.push(row);
  });
  const matchCount = rows.length;
  let status;
  if (!current) {
    status = missingChoice(id, source);
    rows.unshift({ id: id || "", caption: id ? t("blockdim.missing-label", { id }) : t("blockdim.nothing-selected"), unavailable: true });
    selectedIndex = 0;
  } else if (selectedIndex === -1) {
    const name = t("blockdim.filtered-caption", { name: current.row.caption });
    status = t("blockdim.caption-details", { name, details: current.details });
    rows.unshift({ ...current.row, caption: name });
    selectedIndex = 0;
  } else {
    status = t("blockdim.caption-details", { name: current.row.caption, details: current.details });
  }
  return { rows, selectedIndex, matchCount, total: entries.length, status, available: Boolean(current) };
}

export function blockPreviewText(spec, seed, typeLabel) {
  if (!spec) return t("blockdim.choose-four");
  const bias = ["normal", "more", "less"].includes(spec.chestBias) ? spec.chestBias : "unknown";
  const types = spec.typePool.map(typeLabel).join("・") || t("blockdim.all-types");
  return [
    t("blockdim.preview.summary", { level: applicationLocalization.formatNumber(spec.level), depth: String(spec.depth),
      size: String(spec.sizeFactor), seed: String(seed) }),
    t("blockdim.preview.types", { types }),
    t("blockdim.preview.bosses", { floors: spec.bossFloors.join("・"), chests: t("blockdim.chest." + bias) }),
    t("blockdim.preview.note")
  ].join("\n");
}

export function createBlockDimScreen({ host, read, action, typeLabel, feedback }) {
  const root = document.createElement("section");
  root.id = "blockdim-panel";
  root.className = "menu-surface";
  root.dataset.l10nAriaLabel = "blockdim.native-title";
  root.hidden = true;
  const shades = {
    raised: COLOR.surfaceRaised, inset: COLOR.surfaceBottom, secondary: COLOR.textSecondary,
    gold: COLOR.textGold, soft: COLOR.keylineSoft
  };
  Object.entries(shades).forEach(([name, color]) => root.style.setProperty(`--bd-${name}`, color));
  // Only static markup is inserted. MOD names, IDs and save labels are written as text.
  root.innerHTML = `<header><h2 data-l10n="blockdim.native-title"></h2><button data-action="back" data-l10n="dialog.back"></button></header>
    <nav class="bd-sections menu-tabs" data-l10n-aria-label="blockdim.native-title">
      <button data-section="configuration" data-l10n="blockdim.tab.configuration"></button>
      <button data-section="draw" data-l10n="blockdim.tab.draw"></button>
      <button data-section="preview" data-l10n="blockdim.tab.preview"></button>
      <button data-section="records" data-l10n="blockdim.tab.records"></button>
    </nav>
    <div class="bd-body">
      <section id="bd-configuration" class="bd-configuration" data-pane="configuration">
        <div class="bd-config-controls">
          <div class="bd-slots" data-l10n-aria-label="blockdim.slots-label"></div>
          <div class="bd-controls">
            <button data-action="nested" data-l10n="blockdim.nested"></button>
            <label class="bd-exploration"><input type="checkbox" data-explore><span data-l10n="blockdim.exploration"></span></label>
            <button data-action="advanced" data-l10n="blockdim.advanced"></button>
          </div>
        </div>
        <div id="bd-choices" class="bd-choice-editor" role="group" aria-labelledby="bd-edit-title" hidden>
          <header><h3 id="bd-edit-title" data-edit-title></h3><button data-close data-l10n="blockdim.close-candidates"></button></header>
          <label class="bd-search"><span data-l10n="blockdim.search"></span> <input type="search" data-search data-menu-vertical data-l10n-placeholder="blockdim.search-placeholder" autocomplete="off"></label>
          <div class="bd-candidates"></div>
          <div class="bd-controls"><button data-action="random-item" data-l10n="blockdim.random-slot"></button><button data-action="reset-item" data-l10n="blockdim.reset-slot"></button></div>
        </div>
      </section>
      <section id="bd-draw" data-pane="draw" hidden>
        <div class="bd-controls"><button data-action="uniform" data-l10n="blockdim.uniform"></button></div>
        <div class="bd-controls"><button data-action="target"></button><label><span data-l10n="blockdim.preferred-type"></span> <select data-type></select></label><button data-action="weighted" data-l10n="blockdim.weighted"></button></div>
        <div class="bd-controls"><button data-action="level" data-menu-variant="primary" data-l10n="blockdim.launch-level"></button></div>
      </section>
      <section id="bd-preview" data-pane="preview" hidden><p data-preview></p></section>
      <section id="bd-records" data-pane="records" hidden>
        <div class="bd-controls"><label><span data-l10n="blockdim.record-kind"></span> <select data-kind><option value="history" data-l10n="blockdim.history"></option><option value="bookmarks" data-l10n="blockdim.bookmarks"></option></select></label><button data-action="add" data-l10n="blockdim.add-bookmark"></button></div>
        <select data-record data-l10n-aria-label="blockdim.saved-combinations" size="3"></select><p data-record-info></p>
        <div class="bd-controls"><button data-action="restore" data-l10n="blockdim.restore"></button><button data-action="delete" data-menu-variant="danger" data-l10n="blockdim.delete"></button><button data-action="clear" data-menu-variant="danger" data-l10n="blockdim.clear"></button></div>
      </section>
    </div>
    <footer class="bd-departure">
      <div class="bd-current"><p data-summary></p><p data-combination></p></div>
      <button data-action="launch" data-menu-variant="primary" data-l10n="blockdim.launch"></button>
      <p role="status" aria-live="polite" data-status></p>
    </footer>`;
  host.append(root);
  const el = selector => root.querySelector(selector);
  const button = id => el(`[data-action="${id}"]`);
  const search = el("[data-search]"), type = el("[data-type]"), kind = el("[data-kind]"), records = el("[data-record]");
  const body = el(".bd-body"), editorPane = el("#bd-choices"), tabList = el(".bd-sections");
  const tabButtons = [...tabList.querySelectorAll("[data-section]")];
  const tabs = createMenuTabs(root, tabList, tabButtons.map(tab => ({
    id: tab.dataset.section, tab, panel: el(`[data-pane="${tab.dataset.section}"]`)
  })), { scroll: body, footer: el(".bd-departure") });
  const currentTab = () => tabButtons.find(tab => tab.dataset.section === tabs.active);
  const slotEditors = BLOCK_SLOTS.map(([slot]) => {
    const edit = document.createElement("button");
    edit.id = `bd-edit-${slot}`;
    edit.dataset.editSlot = slot;
    edit.setAttribute("aria-controls", "bd-choices");
    edit.setAttribute("aria-expanded", "false");
    const label = document.createElement("span");
    label.dataset.l10n = "blockdim.slot." + slot;
    const summary = document.createElement("strong");
    edit.append(label, summary);
    el(".bd-slots").append(edit);

    const candidate = document.createElement("div");
    candidate.hidden = true;
    const list = document.createElement("select");
    list.id = `bd-list-${slot}`;
    list.size = 4;
    list.dataset.slot = slot;
    const status = document.createElement("p");
    status.className = "bd-choice-status";
    status.id = `bd-choice-${slot}`;
    list.dataset.l10nAriaLabel = "blockdim.slot." + slot;
    list.setAttribute("aria-describedby", status.id);
    candidate.append(list, status);
    el(".bd-candidates").append(candidate);
    return { edit, summary, candidate, list, status, scroll: null };
  });
  localizeElements(root);
  let slotIndex = 0;
  let lastCatalog = null, lastRows = null, lastFocus = null, searchValue = null, targetSum = 0;
  let itemFocus = 0, composing = false, unfilteredScroll = null, hiddenScroll = null, recordsScroll = 0, lastSpec;
  let hasComposition = false;
  let renderedLocale;
  const rendered = [];
  const editing = () => tabs.active === "configuration" && !editorPane.hidden;
  const visibleSlot = () => !root.hidden && editing() ? slotEditors[slotIndex] : null;

  function storeSlotScroll() {
    const editor = visibleSlot();
    if (editor) editor.scroll = editor.list.scrollTop;
  }
  function restoreSlotScroll() {
    const editor = visibleSlot();
    if (editor?.scroll != null) editor.list.scrollTop = editor.scroll;
  }
  function storeViewScroll() {
    storeSlotScroll();
    if (tabs.active === "records") recordsScroll = records.scrollTop;
  }
  function restoreViewScroll() {
    restoreSlotScroll();
    if (tabs.active === "records") records.scrollTop = recordsScroll;
  }
  let rehearsal = false;
  function updateLaunchControl() {
    const launch = button("launch");
    launch.disabled = rehearsal || !hasComposition || editing();
    launch.title = editing() ? t("blockdim.close-to-launch") : "";
  }
  function setEditor(nextSlot) {
    storeSlotScroll();
    const open = nextSlot != null;
    if (open) slotIndex = nextSlot;
    editorPane.hidden = !open;
    slotEditors.forEach(({ edit, candidate }, i) => {
      edit.setAttribute("aria-expanded", String(open && i === slotIndex));
      candidate.hidden = !open || i !== slotIndex;
    });
    updateLaunchControl();
    const editor = slotEditors[slotIndex];
    if (open) {
      itemFocus = slotIndex + 1;
      el("[data-edit-title]").textContent = t("blockdim.slot-title", { slot: t("blockdim.slot." + BLOCK_SLOTS[slotIndex][0]) });
      focusMenuControl(editor.list);
      restoreSlotScroll();
    } else focusMenuControl(editor.edit);
  }
  function confirmCandidate() {
    const list = visibleSlot()?.list;
    if (!list || document.activeElement !== list) return false;
    const selection = list.selectedOptions[0];
    if (selection && !selection.disabled) acceptMenuAction(feedback, () => setEditor(null));
    return true;
  }
  function selectTab(id) {
    if (tabs.active === id || rehearsal && id === "records") return false;
    storeViewScroll();
    tabs.select(id);
    updatePracticeNotice(read());
    updateLaunchControl();
    restoreViewScroll();
    return true;
  }
  function move(axis, direction, pad = false) {
    return tabs.move(axis, direction, { pad }) || moveDomMenu(root, axis, direction, { pad });
  }

  function updateRecords(model, force) {
    const rows = model[kind.value];
    if (force || rows !== lastRows) {
      const selected = lastRows?.[records.selectedIndex];
      const scroll = records.scrollTop;
      records.replaceChildren(...rows.map((record, i) => {
        const labels = Array.isArray(record?.labels) ? record.labels.slice(0, 4).map(value => playerLabel(value)).join("・")
          : t("blockdim.old-record");
        return new Option(t("blockdim.record-option", { nested: savedNumber(record?.nested), labels }), String(i));
      }));
      records.selectedIndex = rows.length ? Math.max(0, rows.indexOf(selected)) : -1;
      records.scrollTop = scroll;
      lastRows = rows;
    }
    const row = rows[records.selectedIndex];
    const selected = records.selectedIndex >= 0;
    const restored = resolveBlockDimRecord(model.catalog, row);
    el("[data-record-info]").textContent = !selected ? t("blockdim.no-records") : restored.ok
      ? t("blockdim.record-info", { level: savedNumber(row.level), depth: savedNumber(row.depth),
        type: typeLabel(row.type), seed: savedNumber(row.seed) }) : restored.reason;
    records.disabled = !rows.length;
    button("restore").disabled = !restored.ok;
    button("delete").disabled = !selected;
    button("clear").disabled = !rows.length;
  }
  function updatePracticeNotice(model) {
    if (!rehearsal) return;
    if (!model.success && !model.complete && model.changed && tabs.active === "preview") action("preview");
    const notice = model.complete ? "tutorial.block-dim.complete"
      : model.success ? "tutorial.notice.step-complete" : "tutorial.block-dim.hint";
    showStatus(t(notice));
  }

  function refresh(restoring = false, retranslate = false) {
    const focus = document.activeElement;
    if (!restoring) storeSlotScroll();
    const model = read();
    const practiceChanged = rehearsal !== (model.practice === true);
    rehearsal = model.practice === true;
    if (practiceChanged) {
      for (const id of ["launch", "level", "advanced"]) button(id).hidden = rehearsal;
      el('[data-section="records"]').hidden = rehearsal;
      if (rehearsal && tabs.active === "records") tabs.select("configuration", { focus: "none" });
      if (!rehearsal) showStatus("");
    }
    const title = t(rehearsal ? "tutorial.block-dim.title" : "blockdim.native-title");
    if (el("header h2").textContent !== title) el("header h2").textContent = title;
    if (root.getAttribute("aria-label") !== title) root.setAttribute("aria-label", title);
    const localeChanged = retranslate || renderedLocale !== applicationLocalization.locale;
    const newCatalog = localeChanged || model.catalog !== lastCatalog;
    renderedLocale = applicationLocalization.locale;
    const query = composing ? searchValue || "" : search.value.trim().toLowerCase();
    const ids = blockSelectionIds(model.catalog, model.selection);
    const sources = blockSelectionSources(model.catalog, model.selection);
    if (!searchValue && query) unfilteredScroll = slotEditors.map(editor => editor.scroll);
    BLOCK_SLOTS.forEach(([slot, key], i) => {
      const { list, summary, status } = slotEditors[i];
      const index = model.selection[key];
      const previous = rendered[i];
      if (!newCatalog && query === searchValue && previous?.index === index
        && previous.id === ids[i] && previous.source === sources[slot]) {
        if (list.selectedIndex !== previous.selectedIndex) list.selectedIndex = previous.selectedIndex;
        return;
      }
      const entries = model.catalog?.[slot] || [];
      const view = blockListView(entries, index, ids[i], sources[slot], slot, query, typeLabel);
      if (!query && searchValue && unfilteredScroll) slotEditors[i].scroll = unfilteredScroll[i];
      const retained = previous && previous.id === ids[i] && previous.source === sources[slot] ? list.selectedOptions[0] : null;
      const options = view.rows.map((row, rowIndex) => {
        const option = rowIndex === view.selectedIndex && retained ? retained : new Option();
        option.text = row.caption;
        option.value = row.id;
        option.disabled = Boolean(row.unavailable);
        if (row.unavailable) delete option.dataset.catalogIndex;
        else option.dataset.catalogIndex = String(row.index);
        return option;
      });
      if (retained) {
        // Keep the active option in its list while its filtered neighbours change.
        // Detaching it makes the browser scroll to it again on the next layout.
        for (const option of [...list.options]) if (option !== retained) option.remove();
        retained.before(...options.slice(0, view.selectedIndex));
        retained.after(...options.slice(view.selectedIndex + 1));
      } else {
        list.replaceChildren(...options);
        list.selectedIndex = view.selectedIndex;
      }
      const entry = entries[index];
      summary.textContent = entry ? entryName(entry) : ids[i]
        ? t("blockdim.missing-label", { id: ids[i] }) : t("blockdim.nothing-selected");
      summary.title = summary.textContent;
      status.textContent = t("blockdim.selection-count", { count: view.matchCount, total: view.total, status: view.status });
      rendered[i] = { index, id: ids[i], source: sources[slot], selectedIndex: view.selectedIndex };
    });
    restoreSlotScroll();
    if (!query) unfilteredScroll = null;
    if (newCatalog || !type.options.length) {
      const prior = type.value;
      const allTypes = new Set(BLOCK_SLOTS.slice(1).flatMap(([slot]) => (model.catalog?.[slot] || []).map(entry => entry.type).filter(Boolean)));
      type.replaceChildren(new Option(t("blockdim.no-preferred-type"), ""), ...Array.from(allTypes, id => new Option(typeLabel(id), id)));
      if (prior) {
        if (!allTypes.has(prior)) type.add(new Option(t("blockdim.missing-type", { type: prior }), prior));
        type.value = prior;
      }
    }
    lastCatalog = model.catalog;
    searchValue = query;
    button("nested").textContent = t("blockdim.nested-value", { nested: applicationLocalization.formatNumber(model.selection.nested, "integer") });
    button("target").textContent = t("blockdim.target-value", { target: String(targetSum) });
    el("[data-explore]").checked = model.exploration;
    const spec = model.seed == null ? null : model.spec;
    el("[data-summary]").textContent = spec
      ? t("blockdim.summary", { level: applicationLocalization.formatNumber(spec.level), depth: String(spec.depth) })
      : t("blockdim.needs-candidates");
    el("[data-preview]").textContent = blockPreviewText(spec, model.seed, typeLabel);
    lastSpec = model.spec;
    hasComposition = Boolean(spec);
    button("add").disabled = !spec;
    updateLaunchControl();
    const combination = el("[data-combination]");
    combination.textContent = slotEditors.map(({ summary }) => summary.textContent).join(" ／ ");
    combination.title = combination.textContent;
    updateRecords(model, localeChanged);
    updatePracticeNotice(model);
    if (localeChanged) {
      const editorTitle = editing() ? t("blockdim.slot-title", { slot: t("blockdim.slot." + BLOCK_SLOTS[slotIndex][0]) })
        : t("blockdim.choose-candidate");
      el("[data-edit-title]").textContent = editorTitle;
    }
    if (!restoring && focus !== null && root.contains(focus) && !menuControlAvailable(root, focus)) {
      repairMenuFocus(root, tabs.active === "records" ? kind : currentTab());
    }
  }
  function showStatus(message) {
    const status = el("[data-status]");
    if (typeof message === "string" && status.textContent !== message) status.textContent = message;
  }
  let busy = false;
  async function activate(id, activeItem = itemFocus) {
    const departure = id === "launch" || id === "level";
    if (busy || button(id)?.disabled || button(id)?.hidden || (departure && editing())) return;
    const model = read();
    const locksPage = departure || ["add", "delete", "clear"].includes(id);
    if (locksPage) {
      busy = true;
      root.setAttribute("aria-busy", "true");
    }
    if (departure) showStatus(t("blockdim.preparing"));
    try {
      const options = { itemFocus: activeItem, targetSum, preferredType: type.value,
        setTarget: value => { targetSum = value; }, kind: kind.value,
        record: model[kind.value][records.selectedIndex], recordIndex: records.selectedIndex };
      const message = await acceptMenuAction(feedback, () => action(id, options));
      if (id === "add" && model.bookmarks !== read().bookmarks) { kind.value = "bookmarks"; lastRows = null; }
      showStatus(typeof message === "string" ? message : departure ? "" : undefined);
    } catch (error) {
      showStatus(error?.message || t("blockdim.action-failed"));
    } finally {
      if (locksPage) {
        busy = false;
        root.removeAttribute("aria-busy");
      }
      if (!root.hidden) refresh();
    }
  }
  root.addEventListener("focusin", event => {
    lastFocus = event.target;
    const focusedSlot = slotEditors.findIndex(({ edit, list }) => event.target === edit || event.target === list);
    if (focusedSlot >= 0) itemFocus = 1 + focusedSlot;
    if (event.target === button("nested")) itemFocus = 0;
    if (event.target.matches("[data-explore]")) itemFocus = 5;
  });
  root.addEventListener("click", event => {
    const clicked = event.target.closest("button");
    if (!clicked || clicked.disabled || busy) return;
    if (clicked.hasAttribute("data-close")) acceptMenuAction(feedback, () => setEditor(null));
    else if (clicked.dataset.editSlot) {
      const nextSlot = slotEditors.findIndex(({ edit }) => edit === clicked);
      acceptMenuAction(feedback, () => setEditor(editing() && nextSlot === slotIndex ? null : nextSlot));
    } else if (clicked.dataset.section) acceptMenuAction(feedback, () => selectTab(clicked.dataset.section));
    else if (clicked.dataset.action) {
      lastFocus = clicked;
      void activate(clicked.dataset.action, clicked.closest("#bd-choices") ? slotIndex + 1 : itemFocus);
    }
  });
  root.addEventListener("change", event => {
    if (event.target === kind) {
      acceptMenuAction(feedback, () => { lastRows = null; updateRecords(read(), true); });
      return;
    }
    if (event.target === records) { acceptMenuAction(feedback, () => updateRecords(read(), false)); return; }
    if (event.target === type) { acceptMenuAction(feedback, () => true); return; }
    if (event.target.matches("[data-explore]")) acceptMenuAction(feedback, () => action("explore", { checked: event.target.checked }));
    else if (event.target.dataset.slot) {
      const option = event.target.selectedOptions[0];
      const slot = event.target.dataset.slot;
      if (!option || option.disabled || option.dataset.catalogIndex === undefined) return;
      const entry = lastCatalog?.[slot]?.[Number(option.dataset.catalogIndex)];
      if (!entry) return;
      showStatus(acceptMenuAction(feedback, () => action("select", { slot, id: entry.id, source: blockDimSourceId(entry) })));
    }
    refresh();
  });
  search.addEventListener("compositionstart", () => { composing = true; });
  search.addEventListener("compositionend", () => { composing = false; refresh(); });
  search.addEventListener("input", event => { if (!composing && !event.isComposing) refresh(); });
  root.addEventListener("keydown", event => {
    if (composing || event.isComposing || event.keyCode === 229) return;
    if (event.code === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat) back();
      return;
    }
    if (["Enter", "NumpadEnter"].includes(event.code) && !event.repeat && !busy
      && !event.altKey && !event.ctrlKey && !event.metaKey && confirmCandidate()) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    handleMenuKey(root, event, (axis, direction) => !busy && move(axis, direction));
    if (event.target === search || event.altKey || event.ctrlKey || event.metaKey) return;
    const keys = { KeyV: "random-item", KeyZ: "reset-item", KeyR: "uniform", KeyX: "level", PageUp: "nested-plus", PageDown: "nested-minus" };
    if (keys[event.code]) { event.preventDefault(); event.stopPropagation(); if (!event.repeat) void activate(keys[event.code]); }
  });
  function back() {
    if (busy) return;
    if (editing()) acceptMenuAction(feedback, () => setEditor(null));
    else void activate("back");
  }
  root.addEventListener("cancel", event => { event.preventDefault(); back(); });
  const unsubscribeLocalization = applicationLocalization.onChange(() => {
    if (!root.hidden) refresh(false, true);
    else renderedLocale = undefined;
  });
  function hide() {
    if (!root.hidden) {
      storeViewScroll();
      hiddenScroll = body.scrollTop;
    }
    root.hidden = true;
  }
  function detach() {
    hide();
    root.remove();
  }
  return {
    get visible() { return !root.hidden; },
    advancedContext() { return { search: search.value, slot: BLOCK_SLOTS[slotIndex][0] }; },
    show(catalog, spec) {
      if (root.parentElement !== host) {
        host.append(root);
        localizeElements(root);
      }
      if (root.hidden) {
        root.hidden = false;
        refresh(true);
        if (hiddenScroll !== null) body.scrollTop = hiddenScroll;
        hiddenScroll = null;
        restoreViewScroll();
        repairMenuFocus(root, lastFocus, currentTab());
      } else if (catalog !== lastCatalog || spec !== lastSpec) refresh();
      else if (rehearsal) updatePracticeNotice(read());
    },
    hide,
    detach,
    dispose() {
      detach();
      unsubscribeLocalization();
    },
    controller(intent, shortcut) {
      if (composing || busy) return;
      if (!intent.cancel && shortcut) {
        if (document.activeElement !== search) void activate(shortcut);
        return;
      }
      if (intent.confirm && !intent.cancel && !intent.vertical && !intent.horizontal && confirmCandidate()) return;
      handleDialogPad(root, intent, (axis, direction) => move(axis, direction, true));
    }
  };
}
