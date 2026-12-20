import { DEMO_TICKETS } from '../data/melDataset.js';
import { createDemoMaintenanceTicket, findExistingDemoTickets } from './jiraService.js';
import { buildDefaultDataset, clearAuditAndLocks, logAogEvent, saveDataset } from './kvsRepository.js';

export async function seedFleetScenarioService({ projectKey, reset = false, createTickets = true }) {
  if (reset) {
    await clearAuditAndLocks();
  }
  const dataset = await saveDataset(buildDefaultDataset());

  const createdTickets = [];
  const skippedExisting = [];

  if (createTickets && projectKey) {
    const existing = await findExistingDemoTickets(projectKey);
    const existingBySummary = new Map(existing.map((e) => [e.summary, e]));

    for (const demo of DEMO_TICKETS) {
      if (existingBySummary.has(demo.summary)) {
        const match = existingBySummary.get(demo.summary);
        skippedExisting.push({
          key: match.key,
          assetId: demo.assetId,
          melCode: demo.melCode,
          summary: match.summary,
          url: `/browse/${match.key}`
        });
        continue;
      }

      const created = await createDemoMaintenanceTicket({ projectKey, demoTicket: demo });
      createdTickets.push(created);
    }

    if (createdTickets.length > 0) {
      await logAogEvent({
        action: 'FLEET_DEMO_SEEDED',
        actor: 'DeferralGuard Seeder',
        sourceIssueKey: createdTickets[0].key,
        projectKey,
        assetId: 'N402AX / N718FX',
        verdict: 'SEEDED',
        createdIssues: createdTickets.map((t) => ({ key: t.key, role: t.assetId, url: t.url }))
      });
    }
  }

  return {
    dataset,
    createdTickets,
    skippedExisting,
    allDemoTickets: [...skippedExisting, ...createdTickets]
  };
}
