import { stableStringify } from '../../src/mods3/hash.js';

// Deliberately a finite subset of draft 2020-12. A new keyword requires an
// implementation and tests before a Compiler schema may use it.
const KEYWORDS = new Set(['$schema', '$id', '$defs', 'title', 'description', '$ref', 'anyOf', 'allOf', 'if', 'then', 'else', 'not', 'dependentSchemas', 'type', 'const', 'enum',
  'minLength', 'maxLength', 'pattern', 'minimum', 'maximum', 'minItems', 'maxItems', 'uniqueItems', 'items',
  'required', 'properties', 'additionalProperties', 'propertyNames', 'minProperties', 'maxProperties']);
const TYPES = new Set(['null', 'object', 'array', 'string', 'boolean', 'integer', 'number']);
const APPLICATION_LIMIT = 1_000_000;
const DEPTH_LIMIT = 192;
const definitionError = message => Object.assign(new Error(message), { code: 'E_MME_SCHEMA_DEFINITION' });
const valueError = message => Object.assign(new Error(message), { code: 'E_MME_SCHEMA_VALUE' });
const branchFailure = error => { if (error?.code !== 'E_MME_SCHEMA_VALUE') throw error; };
const plain = value => !!value && typeof value === 'object' && !Array.isArray(value)
  && [Object.prototype, null].includes(Object.getPrototypeOf(value));

function resolvePointer(root, reference) {
  if (typeof reference !== 'string' || !reference.startsWith('#/')) throw definitionError(`未対応のschema referenceです: ${reference}`);
  let value = root;
  for (const part of reference.slice(2).split('/')) {
    if (/~(?![01])/.test(part)) throw definitionError(`不正なschema referenceです: ${reference}`);
    const key = part.replaceAll('~1', '/').replaceAll('~0', '~');
    if ((!plain(value) && !Array.isArray(value)) || !Object.hasOwn(value, key)) throw definitionError(`未解決のschema referenceです: ${reference}`);
    value = value[key];
  }
  if (typeof value !== 'boolean' && !plain(value)) throw definitionError(`schema reference先はschemaではありません: ${reference}`);
  return value;
}

export function validateSchemaDefinition(root) {
  const seen = new WeakSet();
  let definitions = 0;
  function visit(node, path = '$schema') {
    if (++definitions > 100_000) throw definitionError('schema定義の有限上限を超えています');
    if (typeof node === 'boolean') return;
    if (!plain(node)) throw definitionError(`${path}はschema objectが必要です`);
    if (seen.has(node)) return;
    seen.add(node);
    for (const key of Object.keys(node)) if (!KEYWORDS.has(key)) throw definitionError(`${path}: 未対応のschema keywordです: ${key}`);
    for (const key of ['$schema', '$id', 'title', 'description']) if (Object.hasOwn(node, key) && typeof node[key] !== 'string') throw definitionError(`${path}.${key}はstringが必要です`);
    if (path !== '$schema' && (Object.hasOwn(node, '$id') || Object.hasOwn(node, '$schema'))) throw definitionError(`${path}: nested schema scopeは未対応です`);
    if (node.$schema && node.$schema !== 'https://json-schema.org/draft/2020-12/schema') throw definitionError(`${path}: 未対応のschema dialectです`);
    if (Object.hasOwn(node, 'type')) {
      const types = Array.isArray(node.type) ? node.type : [node.type];
      if (!types.length || new Set(types).size !== types.length || !types.every(type => TYPES.has(type))) throw definitionError(`${path}: 未対応のschema typeです`);
    }
    if (Object.hasOwn(node, 'required') && (!Array.isArray(node.required) || node.required.some(key => typeof key !== 'string') || new Set(node.required).size !== node.required.length)) throw definitionError(`${path}.requiredは一意なstring arrayが必要です`);
    if (Object.hasOwn(node, 'enum') && (!Array.isArray(node.enum) || !node.enum.length || new Set(node.enum.map(value => stableStringify(value))).size !== node.enum.length)) throw definitionError(`${path}.enumは一意で空でないarrayが必要です`);
    for (const key of ['minLength', 'maxLength', 'minItems', 'maxItems', 'minProperties', 'maxProperties']) if (Object.hasOwn(node, key) && (!Number.isInteger(node[key]) || node[key] < 0)) throw definitionError(`${path}.${key}は0以上のintegerが必要です`);
    for (const key of ['minimum', 'maximum']) if (Object.hasOwn(node, key) && (typeof node[key] !== 'number' || !Number.isFinite(node[key]))) throw definitionError(`${path}.${key}は有限numberが必要です`);
    if (Object.hasOwn(node, 'uniqueItems') && typeof node.uniqueItems !== 'boolean') throw definitionError(`${path}.uniqueItemsはbooleanが必要です`);
    if (Object.hasOwn(node, '$ref')) resolvePointer(root, node.$ref);
    if (Object.hasOwn(node, 'pattern')) {
      if (typeof node.pattern !== 'string') throw definitionError(`${path}.patternはstringが必要です`);
      try { new RegExp(node.pattern, 'u'); } catch { throw definitionError(`${path}.patternは有効な正規表現が必要です`); }
    }
    for (const name of ['$defs', 'properties', 'dependentSchemas']) if (Object.hasOwn(node, name)) {
      if (!plain(node[name])) throw definitionError(`${path}.${name}はobjectが必要です`);
      for (const [key, child] of Object.entries(node[name])) visit(child, `${path}.${name}.${key}`);
    }
    for (const name of ['items', 'additionalProperties', 'propertyNames', 'if', 'then', 'else', 'not']) if (Object.hasOwn(node, name)) visit(node[name], `${path}.${name}`);
    for (const name of ['anyOf', 'allOf']) if (Object.hasOwn(node, name)) {
      if (!Array.isArray(node[name]) || !node[name].length) throw definitionError(`${path}.${name}は空でないarrayが必要です`);
      node[name].forEach((child, index) => visit(child, `${path}.${name}[${index}]`));
    }
  }
  visit(root);
  return root;
}

function matches(value, type) {
  if (type === 'null') return value === null;
  if (type === 'object') return plain(value);
  if (type === 'array') return Array.isArray(value);
  if (type === 'integer') return Number.isInteger(value);
  if (type === 'number') return typeof value === 'number' && Number.isFinite(value);
  return typeof value === type;
}

export function validateSchemaNode(value, node, root = node, pathValue = '$', state = { applications: 0 }, depth = 0) {
  if (++state.applications > APPLICATION_LIMIT || depth > DEPTH_LIMIT) throw Object.assign(new Error(`${pathValue}がschema検証の有限上限を超えています`), { code: 'E_MME_SCHEMA_LIMIT' });
  if (node === true) return;
  if (node === false) throw valueError(`${pathValue}はschemaで許可されていません`);
  if (!plain(node)) throw definitionError(`${pathValue}: 不正なschema nodeです`);
  const validate = (childValue, child, childPath = pathValue) => validateSchemaNode(childValue, child, root, childPath, state, depth + 1);
  // References and applicators are conjunctive with the other keywords in the
  // same node. A successful branch never returns from the enclosing node.
  if (Object.hasOwn(node, '$ref')) validate(value, resolvePointer(root, node.$ref));
  if (node.allOf) for (const candidate of node.allOf) validate(value, candidate);
  if (Object.hasOwn(node, 'if')) {
    let matched = true;
    try { validate(value, node.if); } catch (error) { branchFailure(error); matched = false; }
    if (matched && Object.hasOwn(node, 'then')) validate(value, node.then);
    if (!matched && Object.hasOwn(node, 'else')) validate(value, node.else);
  }
  if (Object.hasOwn(node, 'not')) {
    let matched = true;
    try { validate(value, node.not); } catch (error) { branchFailure(error); matched = false; }
    if (matched) throw valueError(`${pathValue}はschema notにより許可されていません`);
  }
  if (node.anyOf) {
    const failures = [];
    let matched = false;
    for (const candidate of node.anyOf) {
      try { validate(value, candidate); matched = true; break; }
      catch (error) { branchFailure(error); failures.push(error.message); }
    }
    if (!matched) throw valueError(`${pathValue}がschema anyOfを満たしません (${failures.join(' | ')})`);
  }
  if (node.type) {
    const types = Array.isArray(node.type) ? node.type : [node.type];
    if (!types.some(type => matches(value, type))) throw valueError(`${pathValue}の型が不正です (expected ${types.join('/')})`);
  }
  if (Object.hasOwn(node, 'const') && stableStringify(value) !== stableStringify(node.const)) throw valueError(`${pathValue}は固定値 ${String(node.const)} である必要があります`);
  if (node.enum && !node.enum.some(candidate => stableStringify(value) === stableStringify(candidate))) throw valueError(`${pathValue}の値が許可されていません`);
  if (typeof value === 'string') {
    const length = [...value].length;
    if (node.minLength !== undefined && length < node.minLength) throw valueError(`${pathValue}が短すぎます`);
    if (node.maxLength !== undefined && length > node.maxLength) throw valueError(`${pathValue}が長すぎます`);
    if (node.pattern && !new RegExp(node.pattern, 'u').test(value)) throw valueError(`${pathValue}の形式が不正です`);
  }
  if (typeof value === 'number') {
    if (node.minimum !== undefined && value < node.minimum) throw valueError(`${pathValue}が最小値を下回っています`);
    if (node.maximum !== undefined && value > node.maximum) throw valueError(`${pathValue}が最大値を超えています`);
  }
  if (Array.isArray(value)) {
    if (node.minItems !== undefined && value.length < node.minItems) throw valueError(`${pathValue}の要素数が不足しています`);
    if (node.maxItems !== undefined && value.length > node.maxItems) throw valueError(`${pathValue}の要素数が上限を超えています`);
    if (node.uniqueItems && new Set(value.map(item => stableStringify(item))).size !== value.length) throw valueError(`${pathValue}に重複項目があります`);
    if (Object.hasOwn(node, 'items')) value.forEach((item, index) => validate(item, node.items, `${pathValue}[${index}]`));
  }
  if (plain(value)) {
    for (const [key, dependent] of Object.entries(node.dependentSchemas || {})) if (Object.hasOwn(value, key)) validate(value, dependent);
    if (node.minProperties !== undefined && Object.keys(value).length < node.minProperties) throw valueError(`${pathValue}のfield数が不足しています`);
    if (node.maxProperties !== undefined && Object.keys(value).length > node.maxProperties) throw valueError(`${pathValue}のfield数が上限を超えています`);
    for (const key of node.required || []) if (!Object.hasOwn(value, key)) throw valueError(`${pathValue}.${key}が必要です`);
    if (Object.hasOwn(node, 'propertyNames')) for (const key of Object.keys(value)) validate(key, node.propertyNames, `${pathValue}のkey`);
    const properties = node.properties || {};
    for (const [key, child] of Object.entries(value)) {
      if (Object.hasOwn(properties, key)) validate(child, properties[key], `${pathValue}.${key}`);
      else if (node.additionalProperties === false) throw valueError(`${pathValue}.${key}は未知fieldです`);
      else if (plain(node.additionalProperties)) validate(child, node.additionalProperties, `${pathValue}.${key}`);
    }
  }
}
