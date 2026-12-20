import Resolver from '@forge/resolver';
import {
  createAogRecoveryBundle,
  findAllOpenFleetIssues,
  findExistingDemoTickets,
  findOpenMaintenanceIssuesForAsset,
  getIssueByKey
} from '../services/jiraService.js';
import {
  addCustomCompoundRule,
  getAogLock,
  getDataset,
  listAogEvents,
  logAogEvent,
  setAogLock
} from '../services/kvsRepository.js';
import {
  evaluateFleetAsset,
  extractContextFromIssue,
  sanitizeAssetId,
  sanitizeMelCode
} from '../services/melEngine.js';
import { seedFleetScenarioService } from '../services/seederService.js';

const ResolverCtor = Resolver?.default || Resolver;
const resolver = new ResolverCtor();

const APP_UUID = 'fede0883-623f-41f4-a094-a90cdd01df20';

resolver.define('getIssuePanelState', async ({ payload, context }) => {
  try {
    const issueKey = payload?.issueKey || context?.extension?.issue?.key;
    const projectKey = payload?.projectKey || context?.extension?.project?.key;

    const dataset = await getDataset();
    const currentIssue = issueKey ? await getIssueByKey(issueKey) : null;
    const targetProject = currentIssue?.projectKey || projectKey;

    const extracted = currentIssue ? extractContextFromIssue(currentIssue, dataset.fleetRegistry) : { assetId: null, melCodes: [] };
    const activeAssetId = sanitizeAssetId(payload?.assetId) || extracted.assetId || null;

    let evaluation = null;
    let existingAogLock = null;

    if (activeAssetId) {
      const openIssues = await findOpenMaintenanceIssuesForAsset({
        assetId: activeAssetId,
        projectKey: targetProject,
        currentIssue
      });
      evaluation = evaluateFleetAsset({
        assetId: activeAssetId,
        openIssues,
        activeIssueKey: issueKey,
        dataset
      });
      if (issueKey) {
        existingAogLock = await getAogLock(issueKey, activeAssetId);
      }
    }

    const seededDemoTickets = targetProject ? await findExistingDemoTickets(targetProject) : [];

    return {
      ok: true,
      issue: currentIssue,
      projectKey: targetProject,
      activeAssetId,
      evaluation,
      existingAogLock,
      seededDemoTickets: seededDemoTickets.map((t) => ({
        key: t.key,
        summary: t.summary,
        url: `/browse/${t.key}`
      })),
      fleetOptions: (dataset.fleetRegistry || []).map((a) => ({
        assetId: a.assetId,
        model: a.model,
        hub: a.hub
      })),
      melOptions: (dataset.melCatalog || []).map((m) => ({
        code: m.code,
        title: m.title,
        category: m.category
      }))
    };
  } catch (err) {
    return { ok: false, error: err?.message || 'Failed to load DeferralGuard issue panel state.' };
  }
});

resolver.define('runWhatIfSimulation', async ({ payload, context }) => {
  try {
    const assetId = sanitizeAssetId(payload?.assetId);
    const candidateMelCode = sanitizeMelCode(payload?.candidateMelCode);
    const issueKey = payload?.issueKey || context?.extension?.issue?.key;
    const projectKey = payload?.projectKey || context?.extension?.project?.key;

    if (!assetId || !candidateMelCode) {
      return { ok: false, error: 'Select a valid fleet asset and MEL code to simulate.' };
    }

    const dataset = await getDataset();
    const currentIssue = issueKey ? await getIssueByKey(issueKey) : null;
    const openIssues = await findOpenMaintenanceIssuesForAsset({
      assetId,
      projectKey: currentIssue?.projectKey || projectKey,
      currentIssue
    });

    const before = evaluateFleetAsset({ assetId, openIssues, activeIssueKey: issueKey, dataset });
    const after = evaluateFleetAsset({
      assetId,
      openIssues,
      candidateMelCode,
      activeIssueKey: issueKey,
      dataset
    });

    return {
      ok: true,
      beforeVerdict: before.verdict,
      afterVerdict: after.verdict,
      escalated: before.verdict !== after.verdict,
      simulated: after
    };
  } catch (err) {
    return { ok: false, error: err?.message || 'What-If simulation failed.' };
  }
});

resolver.define('launchAogRecoveryBundle', async ({ payload, context }) => {
  try {
    const sourceIssueKey = payload?.sourceIssueKey || context?.extension?.issue?.key;
    const projectKey = payload?.projectKey || context?.extension?.project?.key;
    const assetId = sanitizeAssetId(payload?.assetId);

    if (!sourceIssueKey || !assetId) {
      return { ok: false, error: 'Missing source Jira issue key or fleet assetId.' };
    }

    const existingLock = await getAogLock(sourceIssueKey, assetId);
    if (existingLock) {
      return { ok: true, alreadyCreated: true, ...existingLock };
    }

    const dataset = await getDataset();
    const currentIssue = await getIssueByKey(sourceIssueKey);
    const targetProject = currentIssue.projectKey || projectKey;
    const openIssues = await findOpenMaintenanceIssuesForAsset({
      assetId,
      projectKey: targetProject,
      currentIssue
    });

    const evaluation = evaluateFleetAsset({
      assetId,
      openIssues,
      activeIssueKey: sourceIssueKey,
      dataset
    });

    const jiraResult = await createAogRecoveryBundle({
      projectKey: targetProject,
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
        actor: 'DeferralGuard Issue Panel',
        sourceIssueKey,
        projectKey: jiraResult.projectKey,
        assetId,
        verdict: evaluation.verdict,
        ruleCitations: (evaluation.matchedRules || []).map((r) => `${r.ruleId} (${r.citation})`),
        createdIssues: jiraResult.createdIssues
      })
    ]);

    return { ok: true, alreadyCreated: false, ...lockRecord };
  } catch (err) {
    return { ok: false, error: err?.message || 'Failed to launch AOG Recovery bundle.' };
  }
});

resolver.define('seedDemoFleet', async ({ payload, context }) => {
  try {
    const projectKey = payload?.projectKey || context?.extension?.project?.key;
    if (!projectKey) {
      return { ok: false, error: 'Missing active Jira project key for seeding.' };
    }
    const result = await seedFleetScenarioService({
      projectKey,
      reset: Boolean(payload?.reset),
      createTickets: payload?.createTickets !== false
    });
    return { ok: true, ...result };
  } catch (err) {
    return { ok: false, error: err?.message || 'Failed to seed demo fleet.' };
  }
});

resolver.define('resetDemoData', async ({ context }) => {
  try {
    const projectKey = context?.extension?.project?.key || null;
    const result = await seedFleetScenarioService({ projectKey, reset: true, createTickets: false });
    return { ok: true, dataset: result.dataset };
  } catch (err) {
    return { ok: false, error: err?.message || 'Failed to reset KVS data.' };
  }
});

resolver.define('getFleetHubState', async ({ context }) => {
  try {
    const projectKey = context?.extension?.project?.key || null;
    const dataset = await getDataset();
    const [openProjectIssues, auditLogs] = await Promise.all([
      projectKey ? findAllOpenFleetIssues(projectKey) : Promise.resolve([]),
      listAogEvents()
    ]);

    const fleetBoard = (dataset.fleetRegistry || []).map((asset) => {
      const assetIssues = openProjectIssues.filter((iss) => {
        const ext = extractContextFromIssue(iss, dataset.fleetRegistry);
        return ext.assetIds.includes(asset.assetId);
      });
      const evaluation = evaluateFleetAsset({
        assetId: asset.assetId,
        openIssues: assetIssues,
        dataset
      });
      return {
        ...asset,
        verdict: evaluation.verdict,
        activeDeferralsCount: evaluation.activeDeferrals.length,
        conflictsCount: evaluation.matchedRules.length,
        estimatedAogBurnPerHourUsd: evaluation.estimatedAogBurnPerHourUsd,
        dispatchBrief: evaluation.dispatchBrief
      };
    });

    return {
      ok: true,
      projectKey,
      mcpUrl: `https://mcp.atlassian.com/forge/${APP_UUID}`,
      kpis: {
        totalAssets: fleetBoard.length,
        groundedCount: fleetBoard.filter((f) => f.verdict === 'GROUNDED_AOG').length,
        restrictedCount: fleetBoard.filter((f) => f.verdict === 'RESTRICTED_OPS').length,
        clearedCount: fleetBoard.filter((f) => f.verdict === 'CLEARED_TO_DISPATCH').length,
        compoundRulesCount: (dataset.compoundRules || []).length,
        auditEventsCount: auditLogs.length
      },
      fleetBoard,
      openFleetIssues: openProjectIssues.slice(0, 15).map((i) => ({
        key: i.key,
        summary: i.summary,
        status: i.status,
        url: `/browse/${i.key}`
      })),
      melCatalog: dataset.melCatalog || [],
      compoundRules: dataset.compoundRules || [],
      auditLogs: auditLogs.slice(0, 20)
    };
  } catch (err) {
    return { ok: false, error: err?.message || 'Failed to load DeferralGuard Fleet Hub state.' };
  }
});

resolver.define('addCustomCompoundRule', async ({ payload }) => {
  try {
    const codeA = sanitizeMelCode(payload?.codeA);
    const codeB = sanitizeMelCode(payload?.codeB);
    const title = String(payload?.title || '').trim();
    const verdict = payload?.verdict === 'RESTRICTED_OPS' ? 'RESTRICTED_OPS' : 'GROUNDED_AOG';
    const citation = String(payload?.citation || 'Operator Custom MEL Rule').trim();
    const explanation = String(
      payload?.explanation || `Simultaneous deferral of ${codeA} and ${codeB} is prohibited by operator MEL policy.`
    ).trim();

    if (!codeA || !codeB || codeA === codeB) {
      return { ok: false, error: 'Select two distinct valid MEL codes (e.g., MEL-36-11-02 and MEL-32-40-03).' };
    }
    if (!title) {
      return { ok: false, error: 'Provide a short rule title.' };
    }

    const ruleId = `RULE-CUSTOM-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const newRule = {
      ruleId,
      conflictingCodes: [codeA, codeB],
      verdict,
      title,
      citation,
      explanation
    };

    const updated = await addCustomCompoundRule(newRule);
    return { ok: true, rule: newRule, totalRules: (updated.compoundRules || []).length };
  } catch (err) {
    return { ok: false, error: err?.message || 'Failed to save custom compound rule.' };
  }
});

export const appResolverHandler = resolver.getDefinitions();
