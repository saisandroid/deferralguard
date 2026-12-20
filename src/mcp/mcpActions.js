import {
  createAogRecoveryBundle,
  findOpenMaintenanceIssuesForAsset,
  getIssueByKey
} from '../services/jiraService.js';
import { getAogLock, getDataset, logAogEvent, setAogLock } from '../services/kvsRepository.js';
import {
  evaluateFleetAsset,
  sanitizeAssetId,
  sanitizeMelCode,
  sanitizeProjectKey
} from '../services/melEngine.js';
import { seedFleetScenarioService } from '../services/seederService.js';

/**
 * rovo:mcp Action 1: evaluate-asset-airworthiness (GET)
 */
export async function evaluateAssetAirworthiness(payload = {}) {
  try {
    const assetId = sanitizeAssetId(payload.assetId);
    const projectKey = payload.projectKey ? sanitizeProjectKey(payload.projectKey) : null;
    if (!assetId) {
      return {
        ok: false,
        summary: 'Provide a valid assetId tail number (e.g., N402AX, N718FX, or DRN-904).',
        error: 'INVALID_ASSET_ID'
      };
    }

    const dataset = await getDataset();
    const openIssues = await findOpenMaintenanceIssuesForAsset({ assetId, projectKey });
    const evaluation = evaluateFleetAsset({ assetId, openIssues, dataset });

    return {
      ok: true,
      summary: evaluation.dispatchBrief,
      ...evaluation
    };
  } catch (err) {
    return {
      ok: false,
      summary: `Airworthiness evaluation failed: ${err.message}`,
      error: err.message
    };
  }
}

/**
 * rovo:mcp Action 2: simulate-new-defect-impact (GET)
 */
export async function simulateNewDefectImpact(payload = {}) {
  try {
    const assetId = sanitizeAssetId(payload.assetId);
    const candidateMelCode = sanitizeMelCode(payload.candidateMelCode);
    const projectKey = payload.projectKey ? sanitizeProjectKey(payload.projectKey) : null;

    if (!assetId) {
      return { ok: false, summary: 'Provide a valid assetId (e.g., N718FX or N402AX).', error: 'INVALID_ASSET_ID' };
    }
    if (!candidateMelCode) {
      return {
        ok: false,
        summary: 'Provide a valid candidateMelCode matching MEL-XX-XX-XX (e.g., MEL-24-22-01).',
        error: 'INVALID_MEL_CODE'
      };
    }

    const dataset = await getDataset();
    const openIssues = await findOpenMaintenanceIssuesForAsset({ assetId, projectKey });

    const before = evaluateFleetAsset({ assetId, openIssues, dataset });
    const after = evaluateFleetAsset({ assetId, openIssues, candidateMelCode, dataset });

    const escalated = before.verdict !== after.verdict;
    const summary = escalated
      ? `WHAT-IF ESCALATION: Adding ${candidateMelCode} to ${assetId} changes dispatch verdict from ${before.verdict} -> ${after.verdict}! ${after.dispatchBrief}`
      : `WHAT-IF RESULT: Adding ${candidateMelCode} to ${assetId} keeps verdict at ${after.verdict}. ${after.dispatchBrief}`;

    return {
      ok: true,
      summary,
      beforeVerdict: before.verdict,
      afterVerdict: after.verdict,
      escalated,
      ...after
    };
  } catch (err) {
    return {
      ok: false,
      summary: `What-If simulation failed: ${err.message}`,
      error: err.message
    };
  }
}

/**
 * rovo:mcp Action 3: trigger-aog-recovery-bundle (CREATE)
 */
export async function triggerAogRecoveryBundle(payload = {}) {
  try {
    const sourceIssueKey = String(payload.sourceIssueKey || '').trim().toUpperCase();
    const assetId = sanitizeAssetId(payload.assetId);

    if (!/^[A-Z][A-Z0-9_]+-\d+$/.test(sourceIssueKey)) {
      return { ok: false, summary: 'Provide a valid Jira sourceIssueKey (e.g., QA-4).', error: 'INVALID_ISSUE_KEY' };
    }
    if (!assetId) {
      return { ok: false, summary: 'Provide a valid assetId (e.g., N402AX).', error: 'INVALID_ASSET_ID' };
    }

    if (payload.confirmCreate !== true) {
      return {
        ok: false,
        confirmationRequired: true,
        summary:
          `Human confirmation required before creating 3 linked Jira AOG recovery tickets for ${assetId} from ${sourceIssueKey}: ` +
          `[AOG-Dispatch], [AOG-Parts], and [AOG-Ops]. Ask the dispatcher to confirm, then re-call with confirmCreate: true.`,
        error: 'CONFIRMATION_REQUIRED'
      };
    }

    const existingLock = await getAogLock(sourceIssueKey, assetId);
    if (existingLock) {
      const keys = (existingLock.createdIssues || []).map((i) => `${i.role}: ${i.key}`).join(', ');
      return {
        ok: true,
        alreadyCreated: true,
        summary: `AOG Recovery Bundle already exists for ${sourceIssueKey} / ${assetId}: ${keys}. Duplicate creation skipped.`,
        ...existingLock
      };
    }

    const dataset = await getDataset();
    const sourceIssue = await getIssueByKey(sourceIssueKey);
    const openIssues = await findOpenMaintenanceIssuesForAsset({
      assetId,
      projectKey: sourceIssue.projectKey,
      currentIssue: sourceIssue
    });
    const evaluation = evaluateFleetAsset({
      assetId,
      openIssues,
      activeIssueKey: sourceIssueKey,
      dataset
    });

    const jiraResult = await createAogRecoveryBundle({
      projectKey: sourceIssue.projectKey,
      sourceIssueKey,
      assetId,
      evaluation
    });

    const lockRecord = {
      sourceIssueKey,
      assetId,
      projectKey: jiraResult.projectKey,
      verdict: evaluation.verdict,
      matchedRuleIds: (evaluation.matchedRules || []).map((r) => r.ruleId),
      createdIssues: jiraResult.createdIssues,
      issueTypeUsed: jiraResult.issueTypeUsed,
      linkTypeUsed: jiraResult.linkTypeUsed,
      createdAt: new Date().toISOString()
    };

    await Promise.all([
      setAogLock(sourceIssueKey, assetId, lockRecord),
      logAogEvent({
        action: 'AOG_RECOVERY_LAUNCHED',
        actor: 'DeferralGuard Rovo MCP',
        sourceIssueKey,
        projectKey: jiraResult.projectKey,
        assetId,
        verdict: evaluation.verdict,
        ruleCitations: (evaluation.matchedRules || []).map((r) => `${r.ruleId} (${r.citation})`),
        createdIssues: jiraResult.createdIssues
      })
    ]);

    const keys = jiraResult.createdIssues.map((i) => `${i.role}: ${i.key}`).join(', ');
    return {
      ok: true,
      alreadyCreated: false,
      summary: `Created 3 linked AOG Recovery tickets for ${assetId} from ${sourceIssueKey}: ${keys}. Posted ADF audit comment and logged to Forge KVS.`,
      ...lockRecord
    };
  } catch (err) {
    return {
      ok: false,
      summary: `Failed to trigger AOG Recovery bundle: ${err.message}`,
      error: err.message
    };
  }
}

/**
 * rovo:mcp Action 4: seed-fleet-scenario (CREATE)
 */
export async function seedFleetScenario(payload = {}) {
  try {
    const projectKey = sanitizeProjectKey(payload.projectKey);
    if (!projectKey) {
      return { ok: false, summary: 'Provide a valid Jira projectKey (e.g., QA or OPS).', error: 'INVALID_PROJECT_KEY' };
    }

    const result = await seedFleetScenarioService({ projectKey, reset: false, createTickets: true });
    const list = (result.allDemoTickets || []).map((t) => `${t.key} (${t.assetId} / ${t.melCode})`).join(', ');
    return {
      ok: true,
      summary: `Seeded DeferralGuard fleet scenario in project ${projectKey}: ${list}.`,
      projectKey,
      createdTickets: result.createdTickets,
      skippedExisting: result.skippedExisting,
      allDemoTickets: result.allDemoTickets
    };
  } catch (err) {
    return {
      ok: false,
      summary: `Failed to seed fleet scenario: ${err.message}`,
      error: err.message
    };
  }
}
