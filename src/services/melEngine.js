import { CATEGORY_WINDOWS_HOURS } from '../data/melDataset.js';

export const ASSET_ID_REGEX = /^[A-Z0-9-]{3,20}$/;
export const MEL_CODE_REGEX = /^MEL-\d{2}-\d{2}-\d{2}$/;
export const PROJECT_KEY_REGEX = /^[A-Z][A-Z0-9_]{1,15}$/;

const TEXT_MEL_REGEX = /\bMEL-\d{2}-\d{2}-\d{2}\b/gi;
const TEXT_ASSET_REGEX = /\b(?:N\d{3}[A-Z]{2}|DRN-\d{3})\b/gi;

export function sanitizeAssetId(value) {
  const clean = String(value || '').trim().toUpperCase();
  return ASSET_ID_REGEX.test(clean) ? clean : null;
}

export function sanitizeMelCode(value) {
  const clean = String(value || '').trim().toUpperCase();
  return MEL_CODE_REGEX.test(clean) ? clean : null;
}

export function sanitizeProjectKey(value) {
  const clean = String(value || '').trim().toUpperCase();
  return PROJECT_KEY_REGEX.test(clean) ? clean : null;
}

/**
 * Extracts assetId and melCodes from a Jira issue's summary, descriptionText, and labels.
 */
export function extractContextFromIssue(issue, knownRegistry = []) {
  const summary = issue?.summary || '';
  const descriptionText = issue?.descriptionText || '';
  const labels = issue?.labels || [];
  const combined = `${summary}\n${descriptionText}`;
  const upperCombined = combined.toUpperCase();

  const assetSet = new Set();
  const melSet = new Set();

  for (const rawLabel of labels) {
    const lbl = String(rawLabel || '').trim();
    if (lbl.toLowerCase().startsWith('asset-')) {
      const candidate = sanitizeAssetId(lbl.slice(6));
      if (candidate) assetSet.add(candidate);
    }
    const melFromLabel = sanitizeMelCode(lbl);
    if (melFromLabel) melSet.add(melFromLabel);
  }

  for (const entry of knownRegistry || []) {
    const id = sanitizeAssetId(typeof entry === 'string' ? entry : entry?.assetId);
    if (id && upperCombined.includes(id)) {
      assetSet.add(id);
    }
  }

  for (const m of combined.match(TEXT_ASSET_REGEX) || []) {
    const clean = sanitizeAssetId(m);
    if (clean) assetSet.add(clean);
  }
  for (const m of combined.match(TEXT_MEL_REGEX) || []) {
    const clean = sanitizeMelCode(m);
    if (clean) melSet.add(clean);
  }

  const assetIds = [...assetSet];
  const melCodes = [...melSet];
  return {
    assetId: assetIds[0] || null,
    assetIds,
    melCodes
  };
}

/**
 * Pure deterministic compound MEL evaluator for an aircraft or autonomous drone.
 */
export function evaluateFleetAsset({
  assetId,
  openIssues = [],
  candidateMelCode = null,
  activeIssueKey = null,
  dataset,
  nowIso = new Date().toISOString()
}) {
  const cleanAssetId = sanitizeAssetId(assetId);
  const cleanCandidateMel = candidateMelCode ? sanitizeMelCode(candidateMelCode) : null;
  const now = new Date(nowIso);
  const nowMs = Number.isNaN(now.getTime()) ? Date.now() : now.getTime();

  const melCatalog = dataset?.melCatalog || [];
  const compoundRules = dataset?.compoundRules || [];
  const fleetRegistry = dataset?.fleetRegistry || [];

  const melByCode = new Map();
  for (const m of melCatalog) {
    if (m?.code) melByCode.set(m.code.toUpperCase(), m);
  }

  const asset =
    fleetRegistry.find((a) => String(a.assetId).toUpperCase() === cleanAssetId) || {
      assetId: cleanAssetId || 'UNKNOWN',
      model: 'Tracked Fleet Asset',
      assetType: 'AIRCRAFT',
      hub: 'Operations Base',
      nextDeparture: 'Unscheduled',
      aogCostPerHourUsd: 10000
    };

  // Filter strictly to active (non-Done) issues and deduplicate by key
  const seenKeys = new Set();
  const activeDeferrals = [];
  const melToIssues = new Map();

  for (const issue of openIssues || []) {
    if (!issue || !issue.key || seenKeys.has(issue.key)) continue;
    if (String(issue.statusCategory || '').toLowerCase() === 'done') continue;
    if ((issue.labels || []).some((l) => String(l).toLowerCase() === 'aog-recovery')) continue;
    seenKeys.add(issue.key);

    const extracted = extractContextFromIssue(issue, fleetRegistry);
    for (const code of extracted.melCodes) {
      const def = melByCode.get(code) || {
        code,
        title: `MEL Deferral (${code})`,
        category: 'C',
        maxDeferralHours: 240,
        individualOpsNote: 'Refer to operator MEL manual.',
        regulatoryRef: 'FAR 121.628'
      };

      const windowHours = Number(def.maxDeferralHours) || CATEGORY_WINDOWS_HOURS[def.category] || 240;
      const createdMs = issue.created ? new Date(issue.created).getTime() : nowMs;
      const validCreatedMs = Number.isNaN(createdMs) ? nowMs : createdMs;
      const elapsedHours = Math.max(0, Math.round(((nowMs - validCreatedMs) / 3600000) * 10) / 10);
      const remainingHours = Math.round((windowHours - elapsedHours) * 10) / 10;
      const isExpired = remainingHours <= 0;

      activeDeferrals.push({
        issueKey: issue.key,
        summary: issue.summary || '',
        status: issue.status || 'Open',
        melCode: def.code,
        title: def.title,
        category: def.category,
        windowHours,
        elapsedHours,
        remainingHours,
        isExpired,
        individualOpsNote: def.individualOpsNote,
        regulatoryRef: def.regulatoryRef,
        isSimulated: false
      });

      if (!melToIssues.has(def.code)) melToIssues.set(def.code, []);
      melToIssues.get(def.code).push(issue.key);
    }
  }

  // Optional What-If candidate MEL code
  if (cleanCandidateMel) {
    const def = melByCode.get(cleanCandidateMel) || {
      code: cleanCandidateMel,
      title: `Candidate MEL (${cleanCandidateMel})`,
      category: 'C',
      maxDeferralHours: 240,
      individualOpsNote: 'Simulated deferral.',
      regulatoryRef: 'FAA/EASA MMEL'
    };
    const windowHours = Number(def.maxDeferralHours) || CATEGORY_WINDOWS_HOURS[def.category] || 240;
    activeDeferrals.push({
      issueKey: 'SIMULATED',
      summary: `[WHAT-IF] ${asset.assetId} — ${def.title} (${def.code})`,
      status: 'Simulated',
      melCode: def.code,
      title: def.title,
      category: def.category,
      windowHours,
      elapsedHours: 0,
      remainingHours: windowHours,
      isExpired: false,
      individualOpsNote: def.individualOpsNote,
      regulatoryRef: def.regulatoryRef,
      isSimulated: true
    });
    if (!melToIssues.has(def.code)) melToIssues.set(def.code, []);
    melToIssues.get(def.code).push('SIMULATED');
  }

  const activeMelSet = new Set(activeDeferrals.map((d) => d.melCode));
  const expiredDeferrals = activeDeferrals.filter((d) => d.isExpired);

  // Evaluate all compound rules
  const matchedRules = [];
  for (const rule of compoundRules) {
    const reqCodes = (rule.conflictingCodes || []).map((c) => String(c).toUpperCase());
    if (reqCodes.length >= 2 && reqCodes.every((c) => activeMelSet.has(c))) {
      const involvedIssues = [...new Set(reqCodes.flatMap((c) => melToIssues.get(c) || []))];
      matchedRules.push({
        ruleId: rule.ruleId,
        verdict: rule.verdict || 'GROUNDED_AOG',
        title: rule.title,
        citation: rule.citation,
        explanation: rule.explanation,
        conflictingCodes: reqCodes,
        involvedIssues,
        triggeredBySimulation: Boolean(cleanCandidateMel && reqCodes.includes(cleanCandidateMel))
      });
    }
  }

  const hasAogRule = matchedRules.some((r) => r.verdict === 'GROUNDED_AOG');
  const hasRestrictedRule = matchedRules.some((r) => r.verdict === 'RESTRICTED_OPS');

  let verdict = 'CLEARED_TO_DISPATCH';
  if (hasAogRule || expiredDeferrals.length > 0) {
    verdict = 'GROUNDED_AOG';
  } else if (hasRestrictedRule) {
    verdict = 'RESTRICTED_OPS';
  }

  // Single-ticket isolated check (what an engineer looking only at activeIssueKey or any single ticket sees)
  const focusedDeferrals = activeIssueKey
    ? activeDeferrals.filter((d) => d.issueKey === activeIssueKey)
    : activeDeferrals;
  const singleTicketCheck =
    focusedDeferrals.length > 0 && focusedDeferrals.every((d) => !d.isExpired)
      ? 'CLEARED_IF_ISOLATED'
      : expiredDeferrals.length > 0
        ? 'EXPIRED_IN_ISOLATION'
        : 'NO_DEFERRALS';

  const contextTwistDetected =
    singleTicketCheck === 'CLEARED_IF_ISOLATED' &&
    (verdict === 'GROUNDED_AOG' || verdict === 'RESTRICTED_OPS');

  const siblingConflictKeys = activeIssueKey
    ? [...new Set(matchedRules.flatMap((r) => r.involvedIssues).filter((k) => k !== activeIssueKey))]
    : [...new Set(matchedRules.flatMap((r) => r.involvedIssues))];

  const tightestRemainingHours =
    activeDeferrals.length > 0
      ? Math.min(...activeDeferrals.map((d) => d.remainingHours))
      : null;

  const estimatedAogBurnPerHourUsd = verdict === 'GROUNDED_AOG' ? Number(asset.aogCostPerHourUsd || 0) : 0;
  const projected4HrDelayCostUsd = estimatedAogBurnPerHourUsd * 4;

  let dispatchBrief = '';
  if (verdict === 'GROUNDED_AOG') {
    const primary = matchedRules.find((r) => r.verdict === 'GROUNDED_AOG');
    if (primary) {
      dispatchBrief =
        `GROUNDED (AOG) — ${asset.assetId} (${asset.model}): ${primary.ruleId} — ${primary.title} ` +
        `(${primary.conflictingCodes.join(' + ')}) across ${primary.involvedIssues.join(' & ')}. ` +
        `Estimated AOG burn: $${estimatedAogBurnPerHourUsd.toLocaleString('en-US')}/hr (${primary.citation}).`;
    } else {
      dispatchBrief =
        `GROUNDED (AOG) — ${asset.assetId}: ${expiredDeferrals.length} expired MEL deferral(s) require immediate rectification ($${estimatedAogBurnPerHourUsd.toLocaleString('en-US')}/hr burn).`;
    }
  } else if (verdict === 'RESTRICTED_OPS') {
    const primary = matchedRules[0];
    dispatchBrief =
      `RESTRICTED OPS — ${asset.assetId} (${asset.model}): ${primary.ruleId} — ${primary.title} ` +
      `(${primary.conflictingCodes.join(' + ')}). ${primary.explanation}`;
  } else if (activeDeferrals.length > 0) {
    dispatchBrief =
      `CLEARED TO DISPATCH — ${asset.assetId} (${asset.model}): ${activeDeferrals.length} active MEL deferral(s), ` +
      `0 compound conflicts, tightest clock: ${tightestRemainingHours}h remaining.`;
  } else {
    dispatchBrief = `CLEARED TO DISPATCH — ${asset.assetId} (${asset.model}): No open MEL deferrals in Jira.`;
  }

  return {
    assetId: asset.assetId,
    asset,
    verdict,
    singleTicketCheck,
    contextTwistDetected,
    siblingConflictKeys,
    openTicketsEvaluated: seenKeys.size,
    activeDeferrals,
    matchedRules,
    expiredDeferrals,
    tightestRemainingHours,
    estimatedAogBurnPerHourUsd,
    projected4HrDelayCostUsd,
    candidateMelCode: cleanCandidateMel,
    dispatchBrief
  };
}
