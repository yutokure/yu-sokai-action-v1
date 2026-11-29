import { applicationLocalization, t } from "../localization/index.js";
import { localizeElements } from "../localization/dom.js";
import "../localization/ja-research.js";
import { RESEARCH_LAB_GEOGRAPHY_LAYERS, RESEARCH_LAB_VIEWS } from "./research-lab.js";

const PREVIEW_COLORS = Object.freeze([
  "#0d2235",
  "#3e7895",
  "#d9b761",
  "#79b66b",
  "#b9759e",
  "#d9795f",
  "#e9e7c7",
  "#5270bb"
]);

function element(tag, className = "", text = "") {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}
function button(label, action, value = "", className = "") {
  const node = element("button", className, label);
  node.type = "button";
  node.dataset.action = action;
  if (value) node.dataset.value = value;
  return node;
}

function option(label, value) {
  const node = element("option", "", label);
  node.value = value;
  return node;
}

function safeJson(value) {
  try { return JSON.stringify(value); } catch { return "—"; }
}

function valueText(value) {
  const text = safeJson(value);
  return text === undefined ? "—" : text;
}

function objectEntriesText(value, empty = t("research.none")) {
  if (!value || typeof value !== "object" || !Object.keys(value).length) return empty;
  return Object.entries(value).map(([key, child]) => `${key} = ${valueText(child)}`).join(" · ");
}

function portSignatureText(ports, empty = t("research.none")) {
  if (!ports || typeof ports !== "object" || !Object.keys(ports).length) return empty;
  return Object.entries(ports).map(([name, port]) => `${name}: ${port.type}${port.required === false ? t("research.optional") : ""}`).join(" · ");
}

function literalInputsText(literals) {
  if (!literals || typeof literals !== "object" || !Object.keys(literals).length) return t("research.none");
  return Object.entries(literals).map(([name, value]) => {
    const payload = value && typeof value === "object" && "value" in value ? value.value : value;
    const type = value && typeof value === "object" && value.type ? `${value.type} ` : "";
    return `${name} = ${type}${valueText(payload)}`;
  }).join(" · ");
}

function shortHash(value) {
  const text = String(value || "—");
  return text.length > 18 ? `${text.slice(0, 10)}…${text.slice(-8)}` : text;
}

function setText(node, value) {
  node.textContent = value === undefined || value === null || value === "" ? "—" : String(value);
}

function addField(parent, messageKey, value, { code = false } = {}) {
  const row = element("div", "research-lab__field");
  row.dataset.field = messageKey.slice("research.field.".length);
  row.append(element("dt", "", t(messageKey)));
  const valueNode = element(code ? "code" : "dd", "research-lab__value");
  setText(valueNode, value);
  row.append(valueNode);
  parent.append(row);
}

function resultMessage(result) {
  if (!result) return t("research.status.idle");
  if (result.status === "incompatible") return t("research.incompatible-contract");
  if (result.code === "nondeterministic-rerun") return t("research.result.rerun-mismatch");
  if (result.code === "geography-parity-mismatch") return t("research.result.geography-mismatch");
  return t(result.status === "error" ? "research.run-failed" : "research.showing-result");
}

function resultTone(result) {
  if (!result) return "idle";
  if (result.status === "error" || result.status === "incompatible") return "error";
  return "ready";
}

function setButtonBusy(buttonNode, busy) {
  if (!buttonNode) return;
  buttonNode.disabled = busy;
  buttonNode.setAttribute("aria-busy", busy ? "true" : "false");
}

function listButton(row, action, selected) {
  const node = button(`${row.name || row.id}　${row.family ? `· ${row.family}` : ""}`, action, row.resourceIdentity || row.id, "research-lab__list-item");
  node.classList.toggle("is-selected", selected);
  node.setAttribute("role", "option");
  node.setAttribute("aria-selected", selected ? "true" : "false");
  node.title = row.resourceIdentity || row.id;
  const meta = element("small", "research-lab__list-meta", `${row.inputTypes?.join(" → ") || "—"}　${row.outputTypes?.join(", ") || "—"}`);
  node.append(meta);
  return node;
}

function renderList(container, rows, action, selectedId, emptyLabel) {
  container.replaceChildren();
  if (!rows?.length) {
    container.append(element("p", "research-lab__empty", emptyLabel));
    return;
  }
  for (const row of rows) container.append(listButton(row, action, (row.resourceIdentity || row.id) === selectedId));
}

function renderResultSummary(container, result, title = t("research.result")) {
  container.replaceChildren();
  const heading = element("h3", "research-lab__subheading", title);
  container.append(heading);
  if (!result) {
    container.append(element("p", "research-lab__muted", t("research.run-to-materialize")));
    return;
  }
  const status = element("p", `research-lab__result-status is-${resultTone(result)}`);
  if (result.message) status.title = result.message;
  status.textContent = `${result.status === "ready" ? t("research.ready") : result.status === "incompatible" ? t("research.incompatible") : t("research.error")}　${resultMessage(result)}`;
  container.append(status);
  const fields = element("dl", "research-lab__fields");
  addField(fields, "research.field.output-type", result.outputType || result.outputTypes?.join(", ") || "—");
  addField(fields, "research.field.output-hash", shortHash(result.outputHash || result.materializedHash), { code: true });
  addField(fields, "research.field.deterministic-rerun", result.deterministicRerun === undefined ? "—" : result.deterministicRerun ? t("research.pass") : t("research.mismatch"));
  if (result.context) {
    addField(fields, "research.field.context", t("research.result.context-seed", {
      mode: result.context.algorithmMode || result.context.backend || "—", seed: result.context.worldSeed
    }));
    addField(fields, "research.field.bounds", safeJson(result.context.bounds));
    addField(fields, "research.field.region-identity", result.context.regionIdentity || result.regionIdentity);
  }
  if (result.resourceIdentity) addField(fields, "research.field.resource", result.resourceIdentity, { code: true });
  container.append(fields);
}

function renderAlgorithmDetail(container, row, result) {
  container.replaceChildren();
  if (!row) {
    container.append(element("p", "research-lab__muted", t("research.select-algorithm")));
    return;
  }
  const heading = element("h3", "research-lab__subheading", row.name || row.id);
  container.append(heading);
  const fields = element("dl", "research-lab__fields");
  addField(fields, "research.field.identity", row.resourceIdentity, { code: true });
  addField(fields, "research.field.local-id", row.localId, { code: true });
  addField(fields, "research.field.family", row.family);
  addField(fields, "research.field.kind", row.kind);
  addField(fields, "research.field.input-ports", row.inputTypes.join(", "));
  addField(fields, "research.field.output-ports", row.outputTypes.join(", "));
  addField(fields, "research.field.parameters", row.params === null ? t("research.none") : objectEntriesText(row.params));
  addField(fields, "research.field.parameter-defaults", row.parameterDefaults === null ? t("research.none") : objectEntriesText(row.parameterDefaults));
  addField(fields, "research.field.parameter-constraints", row.parameterConstraints === null ? t("research.not-declared-by-runtime") : objectEntriesText(row.parameterConstraints));
  addField(fields, "research.field.budget", objectEntriesText(row.budget));
  addField(fields, "research.field.definition-hash", shortHash(row.definitionHash), { code: true });
  addField(fields, "research.field.raw-capability", row.raw ? t("research.yes") : t("research.no"));
  addField(fields, "research.field.playable-capability", row.playable ? t("research.yes") : t("research.no"));
  addField(fields, "research.field.cost-class", row.costClass);
  container.append(fields);
  const resultBox = element("div", "research-lab__result");
  container.append(resultBox);
  renderResultSummary(resultBox, result, t("research.algorithm-output"));
}

function renderComparison(container, result) {
  container.replaceChildren();
  if (!result) {
    container.append(element("p", "research-lab__muted", t("research.select-algorithm-pair")));
    return;
  }
  const status = element("p", `research-lab__result-status is-${resultTone(result)}`);
  status.textContent = `${result.status === "ready" ? t("research.ready") : result.status === "incompatible" ? t("research.incompatible") : t("research.error")}　${resultMessage(result)}`;
  container.append(status);
  const fields = element("dl", "research-lab__fields");
  addField(fields, "research.field.changed-dimension", result.changedDimension);
  addField(fields, "research.field.context-parity", result.contextParity === undefined ? "—" : result.contextParity ? t("research.pass") : t("research.mismatch"));
  addField(fields, "research.field.deterministic-reruns", result.deterministicRerun === undefined ? "—" : result.deterministicRerun ? t("research.pass") : t("research.mismatch"));
  addField(fields, "research.field.output-type-parity", result.outputTypeParity === undefined ? "—" : result.outputTypeParity ? t("research.pass") : t("research.different"));
  if (result.context) addField(fields, "research.field.shared-context", `${result.context.worldSeed} / ${safeJson(result.context.bounds)} / ${result.context.regionIdentity}`);
  container.append(fields);
  const columns = element("div", "research-lab__comparison-columns");
  for (const [label, side] of [["A", result.left], ["B", result.right]]) {
    const column = element("div", "research-lab__comparison-column");
    column.append(element("h4", "research-lab__minor-heading", label));
    const sideFields = element("dl", "research-lab__fields");
    addField(sideFields, "research.field.resource", side?.resourceIdentity, { code: true });
    addField(sideFields, "research.field.output", side?.outputType || side?.outputTypes?.join(", ") || "—");
    addField(sideFields, "research.field.hash", shortHash(side?.outputHash), { code: true });
    addField(sideFields, "research.field.rerun-hash", shortHash(side?.rerunOutputHash), { code: true });
    column.append(sideFields);
    columns.append(column);
  }
  container.append(columns);
}

function renderPipelineDetail(container, inspection, run) {
  container.replaceChildren();
  if (!inspection && !run) {
    container.append(element("p", "research-lab__muted", t("research.inspect-to-materialize")));
    return;
  }
  if (inspection?.status === "error") {
    renderResultSummary(container, inspection, t("research.pipeline-inspection"));
    return;
  }
  if (inspection) {
    container.append(element("h3", "research-lab__subheading", inspection.resourceIdentity));
    const fields = element("dl", "research-lab__fields");
    addField(fields, "research.field.definition-hash", shortHash(inspection.definitionHash), { code: true });
    addField(fields, "research.field.canonical-strategy", inspection.canonicalStrategy);
    addField(fields, "research.field.depth", inspection.depth);
    addField(fields, "research.field.required-halo", inspection.requiredHalo);
    addField(fields, "research.field.node-order", inspection.nodeOrder?.join(" → "));
    addField(fields, "research.field.edge-count", inspection.edges?.length);
    addField(fields, "research.field.budget", safeJson(inspection.budget));
    addField(fields, "research.field.mode", inspection.editor);
    container.append(fields);
    const edgeHeading = element("h4", "research-lab__minor-heading", t("research.edge-endpoints"));
    container.append(edgeHeading);
    const edgeList = element("div", "research-lab__edge-list");
    for (const edge of inspection.edges || []) {
      const edgeRow = element("div", "research-lab__edge", edge.label || `${edge.from?.node}.${edge.from?.port} → ${edge.to?.node}.${edge.to?.port}`);
      edgeRow.dataset.role = "pipeline-edge";
      edgeRow.dataset.from = `${edge.from?.node || ""}.${edge.from?.port || ""}`;
      edgeRow.dataset.to = `${edge.to?.node || ""}.${edge.to?.port || ""}`;
      edgeList.append(edgeRow);
    }
    if (!edgeList.childElementCount) edgeList.append(element("p", "research-lab__muted", t("research.none")));
    container.append(edgeList);
    const nodeList = element("div", "research-lab__node-list");
    for (const node of inspection.nodes || []) {
      const row = element("div", "research-lab__node");
      row.dataset.role = "pipeline-node";
      row.dataset.nodeId = node.id;
      row.append(element("strong", "", `${node.id} · ${node.kernelKind || node.kind}`));
      const nodeFields = element("dl", "research-lab__node-fields");
      addField(nodeFields, "research.field.node-kind", node.kind);
      addField(nodeFields, node.kind === "adapter" ? "research.field.adapter-identity" : "research.field.kernel-identity", node.resourceIdentity || node.kernelResourceIdentity || node.adapterIdentity || "literal", { code: true });
      addField(nodeFields, "research.field.kernel-kind", node.kernelKind || "—");
      addField(nodeFields, "research.field.definition-hash", shortHash(node.definitionHash), { code: true });
      addField(nodeFields, "research.field.input-ports", portSignatureText(node.inputs));
      addField(nodeFields, "research.field.output-ports", portSignatureText(node.outputs));
      addField(nodeFields, "research.field.literal-inputs", literalInputsText(node.literalInputs));
      addField(nodeFields, "research.field.parameters", objectEntriesText(node.params));
      addField(nodeFields, "research.field.required-halo", node.requiredHalo);
      row.append(nodeFields);
      nodeList.append(row);
    }
    container.append(nodeList);
  }
  if (run) {
    const resultBox = element("div", "research-lab__result");
    container.append(resultBox);
    renderResultSummary(resultBox, run, t("research.pipeline-output"));
  }
}

function layerData(layer) {
  const value = layer?.value;
  if (!value?.data || !Number.isInteger(value.width) || !Number.isInteger(value.height)) return null;
  return { width: value.width, height: value.height, data: value.data };
}

function geographyLayerLabel(layer) {
  if (layer?.id === "macro-landmass") return t("research.layer.macro-landmass");
  if (layer?.id === "biome-architecture") return t("research.layer.biome-architecture");
  return layer?.label || t("research.layer");
}

function renderGeoPreview(container, result, selectedLayerId) {
  container.replaceChildren();
  if (!result || result.status !== "ready") {
    container.append(element("p", "research-lab__muted", t("research.materialize-layer")));
    return;
  }
  const layer = result.layers?.find(row => row.id === selectedLayerId) || result.layers?.find(row => layerData(row)) || null;
  const data = layerData(layer);
  const label = element("p", "research-lab__preview-label", `${geographyLayerLabel(layer)}　${layer?.value?.type || "—"}　${data ? `${data.width}×${data.height}` : t("research.no-raster-preview")}`);
  container.append(label);
  if (!data) return;
  const grid = element("div", "research-lab__preview-grid");
  grid.style.gridTemplateColumns = `repeat(${Math.max(1, Math.min(64, data.width))}, minmax(4px, 1fr))`;
  const limit = Math.min(data.width * data.height, 4096);
  for (let index = 0; index < limit; index++) {
    const cell = element("span", "research-lab__preview-cell");
    const raw = Number(data.data[index]);
    const normalized = Number.isFinite(raw) ? Math.max(0, Math.min(PREVIEW_COLORS.length - 1, Math.round((raw + 1) * 2))) : 0;
    cell.style.backgroundColor = PREVIEW_COLORS[normalized];
    cell.title = `${index}: ${Number.isFinite(raw) ? raw : "—"}`;
    grid.append(cell);
  }
  container.append(grid);
}

function renderGeography(container, result, pair, selectedLayerId) {
  container.replaceChildren();
  if (result) {
    const status = element("p", `research-lab__result-status is-${resultTone(result)}`);
    status.textContent = `${result.status === "ready" ? t("research.ready") : t("research.error")}　${resultMessage(result)}`;
    container.append(status);
    const fields = element("dl", "research-lab__fields");
    addField(fields, "research.field.resource", result.resourceIdentity, { code: true });
    addField(fields, "research.field.seed-backend", `${result.seed} / ${result.backend}`);
    addField(fields, "research.field.bounds", safeJson(result.bounds));
    addField(fields, "research.field.materialized-hash", shortHash(result.materializedHash), { code: true });
    addField(fields, "research.field.provenance", result.provenance);
    container.append(fields);
    const layerList = element("div", "research-lab__layer-list");
    for (const layer of result.layers || []) {
      const node = button(`${geographyLayerLabel(layer)}　${layer.value?.type || "—"}`, "geography-layer", layer.id, "research-lab__layer-item");
      node.classList.toggle("is-selected", layer.id === selectedLayerId);
      layerList.append(node);
    }
    container.append(layerList);
    const preview = element("div", "research-lab__preview");
    renderGeoPreview(preview, result, selectedLayerId);
    container.append(preview);
  } else {
    container.append(element("p", "research-lab__muted", t("research.select-geography")));
  }
  if (pair) {
    const pairBox = element("div", "research-lab__pair-result");
    const status = element("p", `research-lab__result-status is-${resultTone(pair)}`);
    status.textContent = `${pair.status === "ready" ? t("research.fixed-chunked-parity") : t("research.parity-error")}　${pair.status === "ready" ? t("research.matching-region") : resultMessage(pair)}`;
    pairBox.append(status);
    const fields = element("dl", "research-lab__fields");
    addField(fields, "research.field.context-parity", pair.contextParity ? t("research.pass") : t("research.mismatch"));
    addField(fields, "research.field.stage-parity", pair.stageParity ? t("research.pass") : t("research.mismatch"));
    addField(fields, "research.field.fixed-materialized-hash", shortHash(pair.fixed?.materializedHash), { code: true });
    addField(fields, "research.field.chunked-materialized-hash", shortHash(pair.chunked?.materializedHash), { code: true });
    pairBox.append(fields);
    container.append(pairBox);
  }
}

function setSelect(select, rows, selected, labelFor) {
  const values = rows || [];
  const current = String(selected || "");
  select.replaceChildren(...values.map(row => option(labelFor(row), row.resourceIdentity || row.id)));
  if (values.some(row => (row.resourceIdentity || row.id) === current)) select.value = current;
  else if (values[0]) select.value = values[0].resourceIdentity || values[0].id;
}

export function createResearchLabUi({ root, onAction }) {
  if (!root) throw new Error("Missing Research Lab root");
  root.innerHTML = `
    <div class="research-lab__backdrop" data-action="close" aria-hidden="true"></div>
    <section class="research-lab__dialog" role="dialog" aria-modal="true" aria-labelledby="research-lab-title">
      <header class="research-lab__header">
        <div><p class="research-lab__eyebrow" data-l10n="research.eyebrow"></p><h2 id="research-lab-title" data-l10n="research.title"></h2></div>
        <button type="button" class="research-lab__close" data-action="close" data-l10n="research.close"></button>
      </header>
      <div class="research-lab__status" data-role="status" role="status" aria-live="polite"></div>
      <div data-role="workshop-projection" hidden>
        <p id="research-lab-workshop-note" class="research-lab__muted" data-role="workshop-projection-note"></p>
        <button type="button" class="research-lab__primary" data-action="workshop-projection" aria-describedby="research-lab-workshop-note" hidden data-l10n="research.preview-playable"></button>
      </div>
      <div class="research-lab__catalog" data-role="catalog"></div>
      <p class="research-lab__muted" data-role="pad-input-guide" hidden data-l10n="research.pad-input-guide"></p>
      <nav class="research-lab__tabs" role="tablist" data-l10n-aria-label="research.views-label">
        ${RESEARCH_LAB_VIEWS.map(view => `<button type="button" role="tab" data-action="view" data-value="${view}" data-l10n="research.view.${view}"></button>`).join("")}
      </nav>
      <main class="research-lab__panels">
        <section class="research-lab__panel" data-panel="algorithm" role="tabpanel">
          <div class="research-lab__panel-heading"><div><h3 data-l10n="research.view.algorithm"></h3><p data-l10n="research.algorithm-description"></p></div><button type="button" class="research-lab__primary" data-action="run-algorithm" data-l10n="research.run-algorithm"></button></div>
          <div class="research-lab__context" data-role="context-algorithm"></div>
          <div class="research-lab__toolbar"><label><span data-l10n="research.search"></span><input data-role="algorithm-search" type="search" inputmode="search" autocomplete="off" data-l10n-placeholder="research.search-placeholder"></label><label><span data-l10n="research.family"></span><select data-role="algorithm-family"></select></label><label class="research-lab__check"><input data-role="algorithm-presets" type="checkbox"> <span data-l10n="research.include-presets"></span></label></div>
          <div class="research-lab__two-column"><div class="research-lab__list" data-role="algorithm-list" role="listbox" data-l10n-aria-label="research.resources-label"></div><div class="research-lab__detail" data-role="algorithm-detail"></div></div>
        </section>
        <section class="research-lab__panel" data-panel="comparison" role="tabpanel" hidden>
          <div class="research-lab__panel-heading"><div><h3 data-l10n="research.view.comparison"></h3><p data-l10n="research.comparison-description"></p></div><button type="button" class="research-lab__primary" data-action="compare-algorithms" data-l10n="research.compare-algorithms"></button></div>
          <div class="research-lab__context" data-role="context-comparison"></div>
          <div class="research-lab__selectors"><label>A<select data-role="comparison-left"></select></label><label>B<select data-role="comparison-right"></select></label></div>
          <div class="research-lab__detail" data-role="comparison-result"></div>
        </section>
        <section class="research-lab__panel" data-panel="pipeline" role="tabpanel" hidden>
          <div class="research-lab__panel-heading"><div><h3 data-l10n="research.view.pipeline"></h3><p data-l10n="research.pipeline-description"></p></div><div class="research-lab__actions"><button type="button" data-action="inspect-pipeline" data-l10n="research.inspect-pipeline"></button><button type="button" class="research-lab__primary" data-action="run-pipeline" data-l10n="research.run-pipeline"></button></div></div>
          <div class="research-lab__context" data-role="context-pipeline"></div>
          <label class="research-lab__wide-select"><span data-l10n="research.pipeline"></span><select data-role="pipeline-select"></select></label>
          <div class="research-lab__detail" data-role="pipeline-result"></div>
        </section>
        <section class="research-lab__panel" data-panel="geography" role="tabpanel" hidden>
          <div class="research-lab__panel-heading"><div><h3 data-l10n="research.view.geography"></h3><p data-l10n="research.geography-description"></p></div><div class="research-lab__actions"><button type="button" class="research-lab__primary" data-action="materialize-geography" data-l10n="research.materialize-geography"></button><button type="button" data-action="compare-geography" data-l10n="research.compare-geography"></button></div></div>
          <div class="research-lab__selectors"><label><span data-l10n="research.geography"></span><select data-role="geography-select"></select></label><label><span data-l10n="research.seed"></span><input data-role="geography-seed" type="number" min="0" max="4294967295" step="1"></label></div>
          <div class="research-lab__detail" data-role="geography-result"></div>
        </section>
      </main>
    </section>`;

  localizeElements(root);
  const refs = Object.fromEntries([...root.querySelectorAll("[data-role]")].map(node => [node.dataset.role, node]));
  const dispatch = (action, value = undefined) => onAction?.(action, value);
  root.addEventListener("click", event => {
    const actionNode = event.target.closest("[data-action]");
    if (!actionNode || !root.contains(actionNode)) return;
    const action = actionNode.dataset.action;
    if (["algorithm-item", "pipeline-item"].includes(action)) event.preventDefault();
    dispatch(action, actionNode.dataset.value || "");
  });
  root.addEventListener("input", event => {
    const role = event.target.dataset.role;
    if (role === "algorithm-search") dispatch("algorithm-search", event.target.value);
    if (role === "geography-seed") dispatch("geography-seed", event.target.value);
    if (["context-seed", "context-x", "context-y", "context-width", "context-height"].includes(role)) dispatch(role, event.target.value);
  });
  root.addEventListener("change", event => {
    const role = event.target.dataset.role;
    if (role === "algorithm-family") dispatch("algorithm-family", event.target.value);
    if (role === "algorithm-presets") dispatch("algorithm-presets", event.target.checked);
    if (role === "comparison-left") dispatch("comparison-left", event.target.value);
    if (role === "comparison-right") dispatch("comparison-right", event.target.value);
    if (role === "pipeline-select") dispatch("pipeline-select", event.target.value);
    if (role === "geography-select") dispatch("geography-select", event.target.value);
  });
  root.addEventListener("keydown", event => {
    if (event.code !== "Escape" || event.isComposing || event.keyCode === 229) return;
    event.preventDefault();
    event.stopPropagation();
    dispatch("close");
  });

  function createContextFields(container, prefix) {
    const label = element("span", "research-lab__context-title");
    label.dataset.l10n = "research.field.shared-context";
    container.append(label);
    const fields = [
      ["research.seed", "seed"], ["research.coordinate-x", "x"], ["research.coordinate-y", "y"], ["research.coordinate-width", "width"], ["research.coordinate-height", "height"]
    ];
    return fields.map(([fieldLabel, key]) => {
      const field = element("label", "research-lab__context-field");
      const name = element("span");
      name.dataset.l10n = fieldLabel;
      field.append(name);
      const input = element("input");
      input.type = "number";
      input.step = "1";
      input.dataset.role = `context-${key}`;
      input.dataset.contextPrefix = prefix;
      field.append(input);
      container.append(field);
      return { key, input };
    });
  }
  const contextFields = ["algorithm", "comparison", "pipeline"].flatMap(prefix =>
    createContextFields(refs[`context-${prefix}`], prefix));

  let currentModel;
  let renderedLocale;
  function render(model) {
    currentModel = model;
    root.hidden = !model.open;
    root.setAttribute("aria-hidden", model.open ? "false" : "true");
    if (!model.open) return;
    if (renderedLocale !== applicationLocalization.locale) {
      localizeElements(root);
      renderedLocale = applicationLocalization.locale;
    }
    const focused = document.activeElement;
    const focusedAction = root.contains(focused) && focused.dataset.action;
    refs["pad-input-guide"].hidden = !model.pad;
    refs.status.textContent = t(model.statusMessageKey ?? `research.status.${["loading", "ready", "busy", "error"].includes(model.status) ? model.status : "idle"}`);
    refs.status.title = model.error || "";
    refs.status.className = `research-lab__status is-${model.error ? "error" : model.status === "ready" ? "ready" : model.status === "busy" ? "busy" : "idle"}`;
    refs.catalog.textContent = model.catalog ? t("research.catalog", {
      total: model.catalog.totalAlgorithms, canonical: model.catalog.canonicalAlgorithms,
      presets: model.catalog.presetAlgorithms, pipelines: model.catalog.pipelineCount,
      geographies: model.catalog.geographyCount
    }) : t("research.catalog-not-loaded");
    for (const tab of root.querySelectorAll('[role="tab"]')) {
      const selected = tab.dataset.value === model.view;
      tab.classList.toggle("is-selected", selected);
      tab.setAttribute("aria-selected", selected ? "true" : "false");
    }
    for (const panel of root.querySelectorAll("[data-panel]")) panel.hidden = panel.dataset.panel !== model.view;
    const busy = model.status === "loading" || model.status === "busy";
    refs["workshop-projection"].hidden = !model.workshopProjectionNote;
    refs["workshop-projection-note"].textContent = model.workshopProjectionNote ?? "";
    root.querySelector('[data-action="workshop-projection"]').hidden = !model.workshopProjection;
    setButtonBusy(root.querySelector('[data-action="run-algorithm"]'), busy || !model.selectedAlgorithmId);
    setButtonBusy(root.querySelector('[data-action="compare-algorithms"]'), busy || !model.comparisonLeftId || !model.comparisonRightId);
    setButtonBusy(root.querySelector('[data-action="inspect-pipeline"]'), busy || !model.selectedPipelineId);
    setButtonBusy(root.querySelector('[data-action="run-pipeline"]'), busy || !model.selectedPipelineId);
    setButtonBusy(root.querySelector('[data-action="materialize-geography"]'), busy || !model.selectedGeographyId);
    setButtonBusy(root.querySelector('[data-action="compare-geography"]'), busy);

    refs["algorithm-presets"].checked = Boolean(model.includePresets);
    if (document.activeElement !== refs["algorithm-search"]) refs["algorithm-search"].value = model.search || "";
    setSelect(refs["algorithm-family"], [{ id: "all", name: t("research.all-families") }, ...(model.families || []).map(id => ({ id, name: id }))], model.family, row => row.name);
    setSelect(refs["comparison-left"], model.algorithms, model.comparisonLeftId, row => `${row.name}　(${row.outputTypes.join(", ")})`);
    setSelect(refs["comparison-right"], model.algorithms, model.comparisonRightId, row => `${row.name}　(${row.outputTypes.join(", ")})`);
    setSelect(refs["pipeline-select"], model.pipelines, model.selectedPipelineId, row => row.name || row.id);
    setSelect(refs["geography-select"], model.geographies, model.selectedGeographyId, row => `${row.name || row.id}　(${row.backend})`);
    if (document.activeElement !== refs["geography-seed"]) refs["geography-seed"].value = model.geographySeed ?? model.seed ?? "";
    for (const { key, input } of contextFields) {
      if (input === document.activeElement) continue;
      const value = key === "seed" ? model.seed : model.bounds?.[key];
      input.value = Number.isFinite(value) ? String(value) : "";
    }
    renderList(refs["algorithm-list"], model.visibleAlgorithms, "algorithm-item", model.selectedAlgorithmId, t("research.algorithm-no-match"));
    renderAlgorithmDetail(refs["algorithm-detail"], model.algorithms.find(row => (row.resourceIdentity || row.id) === model.selectedAlgorithmId), model.algorithmResult);
    renderComparison(refs["comparison-result"], model.comparisonResult);
    renderPipelineDetail(refs["pipeline-result"], model.pipelineInspection, model.pipelineResult);
    renderGeography(refs["geography-result"], model.geographyResult, model.geographyPairResult, model.selectedLayerId);
    if (focusedAction && !root.contains(document.activeElement)) {
      [...root.querySelectorAll("button[data-action]")].find(control => control.dataset.action === focusedAction
        && control.dataset.value === focused.dataset.value && !control.closest("[hidden]"))?.focus({ preventScroll: true });
    }
  }

  applicationLocalization.onChange(() => {
    renderedLocale = undefined;
    if (currentModel?.open) render(currentModel);
  });
  return Object.freeze({ render, root });
}
