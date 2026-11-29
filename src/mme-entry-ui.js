import { applicationLocalization, t } from './localization/index.js';
import { localizeElements } from './localization/dom.js';
import './localization/ja-mme-entry.js';
import { mmeCategoryLabel } from './localization/ja-official-worlds.js';
import './localization/ja-shell.js';
import { visibleWorldName, playerLabel } from './ui-display-names.js';
import { MME_ENTRY_POINTS, MME_RELEASE_CATALOG } from './mme-selector.js';
import { acceptMenuAction } from './menu-ui.js';
import { handleDialogPad } from './menu-dialog.js';
import { createMenuTabs, focusMenuControl, handleMenuKey, menuControlAvailable, moveDomMenu, repairMenuFocus, visibleMenuControls } from './ui-nav.js';

const metadata = new Map(MME_RELEASE_CATALOG.worlds.map(world => [world.logicalWorldId, world]));
const categories = [...new Set(MME_RELEASE_CATALOG.worlds.map(row => row.category))];
const costTiers = new Set(['light', 'medium', 'heavy', 'experimental']);

export function mmeWorldAvailability(row) {
  if (!row) return { canTry: false, message: t('mme-entry.no-world') };
  if (row.state === 'UNKNOWN') return { canTry: true, message: t('mme-entry.verify-on-launch') };
  if (row.state === 'AVAILABLE') return { canTry: true, message: t('mme-entry.available') };
  const missing = /^Required active pack (.+) is unavailable$/.exec(row.reason || '');
  if (missing) return { canTry: false, message: t('mme-entry.require-pack', { pack: missing[1] }) };
  return { canTry: false, message: row.reason || t('mme-entry.unavailable') };
}

export function mmeEntrySeed(input) {
  const value = Number(input);
  if (!String(input).trim() || !Number.isSafeInteger(value) || value < 0 || value > 0xffffffff) {
    throw Error(t('mme-entry.invalid-seed'));
  }
  return value;
}

export function createMMEEntryUI({ shell, canvas, state, startEntry, startWorld, openSeedEditor, resumeCurrentPlayable, setWorld, closeHub, resumeWorld, discardSaves, openQuarantine, feedback }) {
  const panel = document.createElement('section');
  panel.id = 'mme-entry-panel';
  panel.className = 'menu-surface';
  panel.hidden = true;
  panel.dataset.l10nAriaLabel = 'mme-entry.aria-panel';
  panel.innerHTML = `<header><h2>MME</h2><button type="button" id="mme-entry-close" data-l10n="dialog.back"></button></header>
    <nav class="menu-tabs" data-l10n-aria-label="mme-entry.aria-nav"><button type="button" data-page="draw" data-l10n="mme-entry.page.draw"></button>
      <button type="button" data-page="world" data-l10n="mme-entry.page.world"></button>
      <button type="button" data-page="resume" data-l10n="mme-entry.page.resume"></button></nav>
    <div class="mme-body"><section data-content="draw"><form id="mme-entry-form">
      <label><span data-l10n="mme-entry.method"></span><select id="mme-entry-kind" aria-describedby="mme-method-description"></select></label>
      <p id="mme-method-description"></p>
      <label id="mme-theme-label"><span data-l10n="mme-entry.theme"></span><select id="mme-theme"></select></label>
      <label id="mme-geography-label"><span data-l10n="mme-entry.geography"></span><select id="mme-geography"></select></label>
      <label class="mme-check"><input id="mme-include-heavy" type="checkbox"><span data-l10n="mme-entry.include-heavy"></span></label>
      <div data-seed-slot="draw"><div id="mme-seed-settings">
        <div id="mme-seed-controls">
          <label><span data-l10n="mme-entry.seed"></span><input id="mme-entry-seed" type="number" min="0" max="4294967295" step="1" required
            data-menu-vertical aria-describedby="mme-seed-guide"></label>
          <button type="button" id="mme-seed-random" data-l10n="mme-entry.reroll-seed"></button>
        </div>
        <p id="mme-seed-guide" data-l10n="mme-entry.seed-hint"></p>
      </div></div>
      <div class="mme-actions"><button id="mme-entry-start" type="submit" data-menu-variant="primary" data-l10n="mme-entry.draw-launch"></button></div>
    </form></section>
    <section data-content="world" hidden><form id="mme-world-form">
      <div class="mme-world-filters">
        <label><span data-l10n="mme-entry.category"></span><select id="mme-category"></select></label>
        <label><span data-l10n="mme-entry.search"></span><input id="mme-world-search" type="search" inputmode="search" enterkeyhint="search"
          autocomplete="off" data-menu-vertical></label>
      </div>
      <div class="mme-world-selection">
        <div class="mme-world-results">
          <label for="mme-direct-world" data-l10n="mme-entry.world-candidates"></label>
          <p id="mme-world-count" aria-live="polite"></p>
          <select id="mme-direct-world" size="6" aria-describedby="mme-world-count mme-world-navigation"></select>
          <p id="mme-world-navigation" data-l10n="mme-entry.world-hint"></p>
        </div>
        <div class="mme-world-details">
          <div id="mme-world-info">
            <h3 data-world="name">ワールド情報</h3>
            <dl><div><dt>ID</dt><dd data-world="id"></dd></div>
              <div><dt data-l10n="mme-entry.category"></dt><dd data-world="category"></dd></div>
              <div><dt data-l10n="mme-entry.geography"></dt><dd data-world="geography"></dd></div>
              <div><dt data-l10n="mme-entry.cost"></dt><dd data-world="cost"></dd></div>
              <div><dt data-l10n="mme-entry.required-mods"></dt><dd data-world="packs"></dd></div></dl>
            <p id="mme-world-availability" role="status"></p>
          </div>
          <div data-seed-slot="world"></div>
          <div class="mme-actions"><button type="submit" id="mme-direct-start" data-menu-variant="primary" data-l10n="mme-entry.direct-launch"></button>
            <button type="button" id="mme-set-world" data-l10n="mme-entry.set-freeplay"></button></div>
        </div>
      </div>
    </form></section>
    <section data-content="resume" hidden><p id="mme-resume-info"></p><div class="mme-actions">
        <button type="button" id="mme-resume-current" data-menu-variant="primary" data-l10n="mme-entry.resume-current"></button>
        <button type="button" id="mme-open-quarantine" data-l10n="dialog.quarantined-saves"></button>
        <button type="button" id="mme-discard-saves" data-menu-variant="danger" data-l10n="dialog.discard-mme-saves"></button>
      </div></section>
    <p id="mme-entry-status" role="status" aria-live="polite"></p></div>`;
  localizeElements(panel);
  shell.append(panel);
  const find = selector => panel.querySelector(selector);
  const status = find('#mme-entry-status'), worlds = find('#mme-direct-world');
  const kind = find('#mme-entry-kind'), theme = find('#mme-theme'), geography = find('#mme-geography');
  const category = find('#mme-category'), search = find('#mme-world-search'), seedBox = find('#mme-entry-seed');
  const resume = find('#mme-resume-current'), directStart = find('#mme-direct-start'), setWorldButton = find('#mme-set-world');
  const seedSettings = find('#mme-seed-settings'), closeButton = find('#mme-entry-close');
  const quarantine = find('#mme-open-quarantine');
  const worldInfo = Object.fromEntries([...panel.querySelectorAll('[data-world]')].map(field => [field.dataset.world, field]));
  const availability = find('#mme-world-availability');
  const tabs = [...panel.querySelectorAll('[data-page]')];
  const controls = [...panel.querySelectorAll('button,input,select')];
  const tabNav = createMenuTabs(panel, find('.menu-tabs'), tabs.map(tab => ({
    id: tab.dataset.page, tab, panel: find(`[data-content="${tab.dataset.page}"]`)
  })), {
    scroll: find('.mme-body'),
    onChange(id) {
      if (id !== 'resume') find(`[data-seed-slot="${id}"]`).append(seedSettings);
      status.textContent = '';
    }
  });
  let busy = false, composing = false, catalog = null, saved, lastFocusId = '', requestedPage, pendingFocus;
  let preferredWorldId = '';
  let displayedRows = [];

  function options(select, rows) {
    select.replaceChildren(...rows.map(([value, label]) => {
      const option = document.createElement('option');
      option.value = value;
      option.textContent = label;
      return option;
    }));
  }
  options(kind, MME_ENTRY_POINTS.map(row => [row.id, t('mme-entry.mode.' + row.id)]));
  const categoryLabels = categories.map(id => [id, mmeCategoryLabel(id)]);
  options(theme, categoryLabels);
  options(category, [['', t('mme-entry.all-categories')], ...categoryLabels]);
  options(geography, [...new Set(MME_RELEASE_CATALOG.worlds.map(row => row.geographyFamily))].sort().map(id => [id, id]));
  const tiers = [...new Set(MME_RELEASE_CATALOG.worlds.map(row => row.costTier))];
  const newSeed = () => { seedBox.value = crypto.getRandomValues(new Uint32Array(1))[0]; };
  newSeed();
  function selectedRow() { return state.mmeCurrentCatalog.find(row => row.logicalWorldId === worlds.value); }
  function updateSelection() {
    const row = selectedRow(), meta = metadata.get(row?.logicalWorldId);
    const { canTry, message } = mmeWorldAvailability(row);
    worlds.disabled = busy || !worlds.options.length;
    directStart.disabled = setWorldButton.disabled = busy || !canTry;
    worldInfo.name.textContent = row ? visibleWorldName(meta ?? row) : t('mme-entry.world-info');
    const details = {
      id: row?.logicalWorldId,
      category: mmeCategoryLabel(meta?.category),
      geography: meta?.geographyFamily,
      cost: meta && (costTiers.has(meta.costTier) ? t('mme-entry.cost.' + meta.costTier) : meta.costTier),
      packs: meta?.requiredPackIds?.join('、')
    };
    for (const [name, value] of Object.entries(details)) {
      worldInfo[name].textContent = value || '';
      worldInfo[name].parentElement.hidden = !value;
    }
    availability.textContent = message;
  }
  function worldCaption(row) {
    const localeKey = mmeWorldAvailability(row).canTry ? 'mme-entry.candidate' : 'mme-entry.candidate-unavailable';
    return t(localeKey, { name: visibleWorldName(metadata.get(row.logicalWorldId) ?? row), id: row.logicalWorldId });
  }
  function updateWorldCount() {
    find('#mme-world-count').textContent = t('mme-entry.count', {
      matches: displayedRows.length, catalog: catalog?.length || 0,
      attemptable: displayedRows.filter(row => mmeWorldAvailability(row).canTry).length
    });
  }
  function refreshWorlds() {
    const query = search.value.trim().toLocaleLowerCase();
    const rows = (catalog || []).filter(row => {
      const meta = metadata.get(row.logicalWorldId);
      return (!category.value || meta?.category === category.value)
        && (!query || [row.logicalWorldId, row.displayName, meta?.name?.ja, meta?.name?.en, meta?.categoryNameJa,
          visibleWorldName(meta ?? row), mmeCategoryLabel(meta?.category)]
          .some(field => playerLabel(field).toLocaleLowerCase().includes(query)));
    });
    displayedRows = rows;
    options(worlds, rows.map(row => [row.logicalWorldId, worldCaption(row)]));
    const preferred = rows.find(row => row.logicalWorldId === preferredWorldId);
    worlds.value = preferred?.logicalWorldId ?? rows[0]?.logicalWorldId ?? '';
    if (!preferredWorldId) preferredWorldId = worlds.value;
    updateWorldCount();
    updateSelection();
  }
  function refreshMode() {
    find('#mme-method-description').textContent = t('mme-entry.mode-description.' + kind.value);
    find('#mme-theme-label').hidden = kind.value !== 'theme-random';
    find('#mme-geography-label').hidden = kind.value !== 'geography-random';
  }
  function refreshResume() {
    const world = resumeWorld();
    resume.disabled = busy || !world;
    find('#mme-resume-info').textContent = world
      ? t('mme-entry.saved-world', { world: visibleWorldName(world), floor: String(state.currentPlayableSave.checkpoint.floor) })
      : (state.currentPlayableSave != null ? t('mme-entry.unreadable-save') : t('mme-entry.no-save'));
  }
  applicationLocalization.onChange(() => {
    for (const option of kind.options) option.textContent = t('mme-entry.mode.' + option.value);
    for (const option of theme.options) option.textContent = mmeCategoryLabel(option.value);
    for (const option of category.options) option.textContent = mmeCategoryLabel(option.value) || t('mme-entry.all-categories');
    displayedRows.forEach((row, index) => { worlds.options[index].textContent = worldCaption(row); });
    refreshMode();
    if (!panel.hidden) {
      updateSelection();
      updateWorldCount();
      refreshResume();
    }
  });
  const activeTab = () => tabs.find(tab => tab.dataset.page === tabNav.active);
  function restoreOwnedFocus(origin, afterAction = false) {
    if (!origin || panel.hidden || busy || state.screen !== 'mme-hub' || state.numericEditor) return;
    if (document.querySelector('dialog[open]')) {
      pendingFocus = origin;
      return;
    }
    const active = document.activeElement;
    if (active !== document.body && active !== canvas && !panel.contains(active)) return;
    const safeOrigin = origin.dataset.menuVariant !== 'danger' ? origin : null;
    const related = tabNav.active === 'resume' ? [quarantine]
      : tabNav.active === 'world' ? [worlds, search] : [kind];
    if (afterAction && active === origin && !safeOrigin) {
      focusMenuControl(related.find(control => menuControlAvailable(panel, control)) || activeTab());
    } else {
      repairMenuFocus(panel, safeOrigin, ...related, activeTab());
    }
  }
  function refreshWithFocus(update) {
    const active = document.activeElement;
    const origin = panel.contains(active) ? active
      : active?.closest('dialog[open]') ? document.getElementById(lastFocusId) : null;
    update();
    restoreOwnedFocus(origin);
  }
  document.addEventListener('close', event => {
    if (event.target.tagName !== 'DIALOG' || !pendingFocus) return;
    const origin = pendingFocus;
    pendingFocus = null;
    restoreOwnedFocus(origin, true);
  }, true);
  const enterWorldSettings = () => focusMenuControl(seedBox);
  function editSeed() {
    // Leave an invalid draft alone if the editor is cancelled. The digit editor needs a valid starting value.
    const value = seedBox.validity.valid ? seedBox.valueAsNumber : 0;
    return acceptMenuAction(feedback, () => openSeedEditor(value, seed => { seedBox.value = String(seed); }));
  }
  function move(axis, dir, pad = false) {
    const active = document.activeElement;
    if (axis === 'v' && tabNav.active === 'world') {
      if (dir > 0 && active === search && !worlds.disabled) return focusMenuControl(worlds);
      if (dir < 0 && active === worlds && worlds.selectedIndex === 0) return focusMenuControl(search);
    }
    return tabNav.move(axis, dir, { pad }) || moveDomMenu(panel, axis, dir, { pad });
  }
  async function action(task, saving = false) {
    if (busy || composing) return;
    const origin = document.activeElement;
    const previousMessage = state.toast;
    busy = true;
    panel.setAttribute('aria-busy', 'true');
    controls.forEach(control => { control.disabled = true; });
    status.textContent = t('mme-entry.preparing');
    try {
      const result = await acceptMenuAction(feedback, task);
      if (!result) {
        status.textContent = state.toast && state.toast !== previousMessage ? state.toast : t('mme-entry.did-not-start');
        return;
      }
      status.textContent = saving ? result : '';
      if (state.screen !== 'mme-hub') canvas.focus();
    } catch (error) {
      status.textContent = t(saving ? 'mme-entry.discard-failed' : 'mme-entry.start-failed', {
        reason: String(error.message || error)
      });
    } finally {
      busy = false;
      panel.removeAttribute('aria-busy');
      controls.forEach(control => { control.disabled = false; });
      updateSelection();
      refreshResume();
      restoreOwnedFocus(origin, true);
    }
  }
  function withWorld(callback) {
    const row = selectedRow();
    if (mmeWorldAvailability(row).canTry) void action(() => callback(row.logicalWorldId, mmeEntrySeed(seedBox.value)));
  }
  function close() {
    if (busy) return;
    acceptMenuAction(feedback, closeHub);
    panel.hidden = true;
    canvas.focus();
  }
  tabs.forEach(tab => tab.addEventListener('click', () => {
    if (!busy) acceptMenuAction(feedback, () => tabNav.select(tab.dataset.page));
  }));
  panel.addEventListener('focusin', event => {
    if (event.target !== closeButton && event.target.id) lastFocusId = event.target.id;
  });
  panel.addEventListener('compositionstart', () => { composing = true; });
  panel.addEventListener('compositionend', event => {
    composing = false;
    if (event.target === search) refreshWithFocus(refreshWorlds);
  });
  panel.addEventListener('keydown', event => {
    event.stopPropagation();
    if (composing || event.isComposing || event.keyCode === 229) return;
    if (event.code === 'Escape') { event.preventDefault(); if (!event.repeat) close(); return; }
    if (event.key === 'Enter' && [search, worlds, seedBox].includes(event.target)) {
      event.preventDefault();
      if (!event.repeat && !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
        if (event.target === seedBox) editSeed();
        else if (event.target === worlds) enterWorldSettings();
        else if (!worlds.disabled) focusMenuControl(worlds);
      }
      return;
    }
    if (event.key === 'Tab' && !event.altKey && !event.ctrlKey && !event.metaKey) {
      const visible = visibleMenuControls(panel).filter(control => control.tabIndex >= 0);
      if (visible.length && document.activeElement === (event.shiftKey ? visible[0] : visible.at(-1))) {
        event.preventDefault();
        focusMenuControl(event.shiftKey ? visible.at(-1) : visible[0]);
      }
    }
    handleMenuKey(panel, event, move);
  });
  for (const name of ['keyup', 'pointerdown', 'pointerup', 'click', 'touchstart', 'touchend']) {
    panel.addEventListener(name, event => event.stopPropagation());
  }
  closeButton.addEventListener('click', close);
  find('#mme-seed-random').addEventListener('click', () => acceptMenuAction(feedback, newSeed));
  kind.addEventListener('change', () => acceptMenuAction(feedback, () => refreshWithFocus(refreshMode)));
  refreshMode();
  category.addEventListener('change', () => acceptMenuAction(feedback, () => refreshWithFocus(refreshWorlds)));
  search.addEventListener('input', event => { if (!composing && !event.isComposing) refreshWithFocus(refreshWorlds); });
  worlds.addEventListener('change', () => {
    preferredWorldId = worlds.value;
    acceptMenuAction(feedback, () => refreshWithFocus(updateSelection));
  });
  for (const field of [theme, geography, seedBox, find('#mme-include-heavy')]) {
    field.addEventListener('change', () => acceptMenuAction(feedback, () => field.checkValidity()));
  }
  find('#mme-entry-form').addEventListener('submit', event => {
    event.preventDefault();
    if (tabNav.active !== 'draw') return;
    void action(() => startEntry({ entryPoint: kind.value, seed: mmeEntrySeed(seedBox.value), drawIndex: 0,
      allowedCostTiers: find('#mme-include-heavy').checked ? tiers : ['light', 'medium'],
      ...(kind.value === 'theme-random' ? { themeCategory: theme.value } : {}),
      ...(kind.value === 'geography-random' ? { geographyFamily: geography.value } : {}) }));
  });
  find('#mme-world-form').addEventListener('submit', event => {
    event.preventDefault();
    if (tabNav.active === 'world') withWorld(startWorld);
  });
  find('#mme-set-world').addEventListener('click', () => withWorld(setWorld));
  find("#mme-discard-saves").addEventListener("click", () => { void action(discardSaves, true); });
  quarantine.addEventListener("click", () => {
    if (!busy) {
      focusMenuControl(quarantine);
      void acceptMenuAction(feedback, openQuarantine);
    }
  });
  resume.addEventListener('click', () => { if (resumeWorld()) void action(resumeCurrentPlayable); });
  return {
    open(id) { requestedPage = id; },
    sync() {
      const open = state.screen === 'mme-hub' && !state.numericEditor, wasOpen = !panel.hidden;
      panel.hidden = !open;
      if (!open) {
        pendingFocus = null;
        return;
      }
      const catalogChanged = catalog !== state.mmeCurrentCatalog || !wasOpen;
      const saveChanged = saved !== state.currentPlayableSave || !wasOpen;
      if (catalogChanged || saveChanged) refreshWithFocus(() => {
        if (catalogChanged) { catalog = state.mmeCurrentCatalog; refreshWorlds(); }
        if (saveChanged) { saved = state.currentPlayableSave; refreshResume(); }
      });
      if (!wasOpen) {
        tabNav.select(requestedPage || tabNav.active, { focus: 'none' });
        const last = document.getElementById(lastFocusId);
        const restoreFocus = !requestedPage && menuControlAvailable(panel, last) && last.dataset.menuVariant !== 'danger';
        const preferred = requestedPage === 'resume' && !resume.disabled ? resume : restoreFocus ? last : activeTab();
        if (document.querySelector('dialog[open]')) pendingFocus = preferred;
        else focusMenuControl(preferred);
        requestedPage = undefined;
      }
    },
    controller(intent) {
      if (panel.hidden || busy || composing) return;
      if (intent.cancel) { close(); return; }
      if (intent.confirm && !intent.horizontal && !intent.vertical) {
        if (document.activeElement === seedBox) { editSeed(); return; }
        if (document.activeElement === worlds) { enterWorldSettings(); return; }
        if (document.activeElement === search && !worlds.disabled) { focusMenuControl(worlds); return; }
      }
      handleDialogPad(panel, intent, (axis, dir) => move(axis, dir, true));
    }
  };
}
