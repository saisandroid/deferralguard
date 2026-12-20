import { kvs, WhereConditions } from '@forge/kvs';
import { COMPOUND_RULES, FLEET_REGISTRY, MEL_CATALOG } from '../data/melDataset.js';

export const KVS_KEYS = {
  DATASET: 'dg:dataset:v1',
  AUDIT_PREFIX: 'dg:audit:',
  CAPA_LOCK_PREFIX: 'dg:capa-lock:'
};

const DATASET_VERSION = '2026.2.0';

export function buildDefaultDataset() {
  return {
    version: DATASET_VERSION,
    seeded: true,
    melCatalog: MEL_CATALOG,
    compoundRules: COMPOUND_RULES,
    fleetRegistry: FLEET_REGISTRY
  };
}

export async function listByPrefix(prefix) {
  const items = [];
  let cursor;
  do {
    let q = kvs.query().where('key', WhereConditions.beginsWith(prefix)).limit(100);
    if (cursor) q = q.cursor(cursor);
    const page = await q.getMany();
    for (const entry of page.results || []) {
      items.push({ key: entry.key, value: entry.value });
    }
    cursor = page.nextCursor;
  } while (cursor);
  return items;
}

export async function getDataset() {
  const existing = await kvs.get(KVS_KEYS.DATASET);
  if (existing && existing.seeded && existing.version === DATASET_VERSION) {
    return existing;
  }
  const fresh = buildDefaultDataset();
  await saveDataset(fresh);
  return fresh;
}

export async function saveDataset(dataset) {
  const record = {
    ...dataset,
    version: DATASET_VERSION,
    seeded: true,
    updatedAt: new Date().toISOString()
  };
  await kvs.set(KVS_KEYS.DATASET, record);
  return record;
}

export async function addCustomCompoundRule(rule) {
  const dataset = await getDataset();
  const nextRules = [
    ...(dataset.compoundRules || []).filter((r) => r.ruleId !== rule.ruleId),
    rule
  ];
  return saveDataset({ ...dataset, compoundRules: nextRules });
}

export async function logAogEvent(entry) {
  const timestamp = entry.timestamp || new Date().toISOString();
  const sourceKey = String(entry.sourceIssueKey || 'SYSTEM').replace(/[^0-9A-Za-z-]/g, '');
  const safeTs = timestamp.replace(/[^0-9A-Za-z]/g, '');
  const key = `${KVS_KEYS.AUDIT_PREFIX}${safeTs}:${sourceKey}`;
  const record = {
    auditId: `${safeTs}-${sourceKey}`,
    timestamp,
    ...entry
  };
  await kvs.set(key, record);
  return record;
}

export async function listAogEvents() {
  const entries = await listByPrefix(KVS_KEYS.AUDIT_PREFIX);
  return entries
    .map((e) => e.value)
    .sort((a, b) => String(b.timestamp || '').localeCompare(String(a.timestamp || '')));
}

export async function getAogLock(sourceIssueKey, assetId) {
  return kvs.get(`${KVS_KEYS.CAPA_LOCK_PREFIX}${sourceIssueKey}:${assetId}`);
}

export async function setAogLock(sourceIssueKey, assetId, record) {
  await kvs.set(`${KVS_KEYS.CAPA_LOCK_PREFIX}${sourceIssueKey}:${assetId}`, record);
}

export async function clearAuditAndLocks() {
  const [audits, locks] = await Promise.all([
    listByPrefix(KVS_KEYS.AUDIT_PREFIX),
    listByPrefix(KVS_KEYS.CAPA_LOCK_PREFIX)
  ]);
  await Promise.all([...audits, ...locks].map((e) => kvs.delete(e.key)));
}
