import test from 'node:test';
import assert from 'node:assert/strict';
import { COMPOUND_RULES, FLEET_REGISTRY, MEL_CATALOG } from '../src/data/melDataset.js';
import {
  evaluateFleetAsset,
  extractContextFromIssue,
  sanitizeAssetId,
  sanitizeMelCode,
  sanitizeProjectKey
} from '../src/services/melEngine.js';

const DATASET = {
  melCatalog: MEL_CATALOG,
  compoundRules: COMPOUND_RULES,
  fleetRegistry: FLEET_REGISTRY
};

test('Single defect MEL-36-11-02 alone on N402AX returns CLEARED_TO_DISPATCH', () => {
  const ticket1 = {
    key: 'OPS-1',
    summary: '[N402AX] MEL-36-11-02 — APU Bleed Air Valve stuck closed',
    descriptionText: 'Cat C deferral',
    labels: ['asset-N402AX', 'MEL-36-11-02'],
    statusCategory: 'new',
    created: '2026-03-10T08:00:00.000Z'
  };

  const res = evaluateFleetAsset({
    assetId: 'N402AX',
    openIssues: [ticket1],
    activeIssueKey: 'OPS-1',
    dataset: DATASET,
    nowIso: '2026-03-10T12:00:00.000Z'
  });

  assert.equal(res.verdict, 'CLEARED_TO_DISPATCH');
  assert.equal(res.contextTwistDetected, false);
  assert.equal(res.estimatedAogBurnPerHourUsd, 0);
});

test('Compound MEL-36-11-02 + MEL-21-51-01 across 2 open Jira issues on N402AX triggers GROUNDED_AOG & $14,500/hr burn', () => {
  const ticket1 = {
    key: 'OPS-1',
    summary: '[N402AX] MEL-36-11-02 — APU Bleed Air Valve stuck closed',
    descriptionText: 'Cat C deferral',
    labels: ['asset-N402AX', 'MEL-36-11-02'],
    statusCategory: 'new',
    created: '2026-03-10T08:00:00.000Z'
  };
  const ticket2 = {
    key: 'OPS-2',
    summary: '[N402AX] MEL-21-51-01 — Air Conditioning Pack #2 Controller intermittent fault',
    descriptionText: 'Cat C deferral',
    labels: ['asset-N402AX', 'MEL-21-51-01'],
    statusCategory: 'indeterminate',
    created: '2026-03-10T10:00:00.000Z'
  };

  const res = evaluateFleetAsset({
    assetId: 'N402AX',
    openIssues: [ticket1, ticket2],
    activeIssueKey: 'OPS-2',
    dataset: DATASET,
    nowIso: '2026-03-10T12:00:00.000Z'
  });

  assert.equal(res.verdict, 'GROUNDED_AOG');
  assert.equal(res.singleTicketCheck, 'CLEARED_IF_ISOLATED');
  assert.equal(res.contextTwistDetected, true);
  assert.equal(res.matchedRules[0].ruleId, 'RULE-AOG-01');
  assert.equal(res.estimatedAogBurnPerHourUsd, 14500);
  assert.equal(res.projected4HrDelayCostUsd, 58000);
  assert.deepEqual(res.siblingConflictKeys, ['OPS-1']);
});

test('Closing Ticket 1 (statusCategory: done) flips N402AX back to CLEARED_TO_DISPATCH', () => {
  const closedTicket1 = {
    key: 'OPS-1',
    summary: '[N402AX] MEL-36-11-02 — APU Bleed Air Valve stuck closed',
    descriptionText: 'Resolved',
    labels: ['asset-N402AX', 'MEL-36-11-02'],
    statusCategory: 'done',
    created: '2026-03-10T08:00:00.000Z'
  };
  const openTicket2 = {
    key: 'OPS-2',
    summary: '[N402AX] MEL-21-51-01 — Air Conditioning Pack #2 Controller intermittent fault',
    descriptionText: 'Open',
    labels: ['asset-N402AX', 'MEL-21-51-01'],
    statusCategory: 'new',
    created: '2026-03-10T10:00:00.000Z'
  };

  const res = evaluateFleetAsset({
    assetId: 'N402AX',
    openIssues: [closedTicket1, openTicket2],
    activeIssueKey: 'OPS-2',
    dataset: DATASET,
    nowIso: '2026-03-10T12:00:00.000Z'
  });

  assert.equal(res.verdict, 'CLEARED_TO_DISPATCH');
  assert.equal(res.openTicketsEvaluated, 1);
  assert.equal(res.matchedRules.length, 0);
});

test('What-If simulation of MEL-24-22-01 on N718FX (with MEL-34-43-01) escalates to RESTRICTED_OPS (RULE-RST-02)', () => {
  const ticket3 = {
    key: 'OPS-3',
    summary: '[N718FX] MEL-34-43-01 — Weather Radar Transceiver gain fault',
    descriptionText: 'Cat C',
    labels: ['asset-N718FX', 'MEL-34-43-01'],
    statusCategory: 'new',
    created: '2026-03-10T09:00:00.000Z'
  };

  const sim = evaluateFleetAsset({
    assetId: 'N718FX',
    openIssues: [ticket3],
    candidateMelCode: 'MEL-24-22-01',
    dataset: DATASET,
    nowIso: '2026-03-10T12:00:00.000Z'
  });

  assert.equal(sim.verdict, 'RESTRICTED_OPS');
  assert.equal(sim.matchedRules[0].ruleId, 'RULE-RST-02');
  assert.equal(sim.matchedRules[0].triggeredBySimulation, true);
});

test('Expired Cat A (>24h old) deferral triggers GROUNDED_AOG even with zero compound conflicts', () => {
  const expiredCatA = {
    key: 'OPS-9',
    summary: '[DRN-904] MEL-90-18-04 — VTOL Dual-Band C2 Telemetry Link',
    descriptionText: 'Deferred 30 hours ago',
    labels: ['asset-DRN-904', 'MEL-90-18-04'],
    statusCategory: 'new',
    created: '2026-03-09T06:00:00.000Z' // 30h before nowIso
  };

  const res = evaluateFleetAsset({
    assetId: 'DRN-904',
    openIssues: [expiredCatA],
    dataset: DATASET,
    nowIso: '2026-03-10T12:00:00.000Z'
  });

  assert.equal(res.verdict, 'GROUNDED_AOG');
  assert.equal(res.expiredDeferrals.length, 1);
  assert.equal(res.estimatedAogBurnPerHourUsd, 1850);
});

test('extractContextFromIssue & sanitizers extract clean IDs and block JQL injection', () => {
  const ext = extractContextFromIssue(
    {
      summary: '[N402AX] MEL-36-11-02 fault',
      descriptionText: 'Also check MEL-21-51-01',
      labels: ['asset-N402AX']
    },
    FLEET_REGISTRY
  );
  assert.equal(ext.assetId, 'N402AX');
  assert.deepEqual(ext.melCodes, ['MEL-36-11-02', 'MEL-21-51-01']);

  assert.equal(sanitizeAssetId('N402AX" OR 1=1'), null);
  assert.equal(sanitizeMelCode('MEL-36-11-02'), 'MEL-36-11-02');
  assert.equal(sanitizeProjectKey('QA'), 'QA');
});
