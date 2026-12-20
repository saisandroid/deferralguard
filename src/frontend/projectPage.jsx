import React, { useCallback, useEffect, useState } from 'react';
import ForgeReconciler, {
  Box,
  Button,
  ButtonGroup,
  DynamicTable,
  Heading,
  Inline,
  Label,
  Link,
  Lozenge,
  SectionMessage,
  Select,
  Spinner,
  Stack,
  Tab,
  TabList,
  TabPanel,
  Tabs,
  Text,
  Textfield,
  xcss
} from '@forge/react';
import { invoke } from '@forge/bridge';
import { McpSetupCard } from './components/McpSetupCard';

const kpiStyle = xcss({
  backgroundColor: 'elevation.surface.raised',
  borderColor: 'color.border',
  borderStyle: 'solid',
  borderWidth: 'border.width',
  borderRadius: 'border.radius',
  padding: 'space.150'
});

const formBoxStyle = xcss({
  backgroundColor: 'elevation.surface.sunken',
  borderRadius: 'border.radius',
  padding: 'space.200'
});

function verdictAppearance(v) {
  if (v === 'GROUNDED_AOG') return 'removed';
  if (v === 'RESTRICTED_OPS') return 'moved';
  return 'success';
}

const FleetHubApp = () => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [hub, setHub] = useState(null);
  const [seeding, setSeeding] = useState(false);
  const [notice, setNotice] = useState(null);

  // Add Custom Compound Rule form state
  const [ruleCodeA, setRuleCodeA] = useState('MEL-36-11-02');
  const [ruleCodeB, setRuleCodeB] = useState('MEL-32-40-03');
  const [ruleVerdict, setRuleVerdict] = useState('GROUNDED_AOG');
  const [ruleTitle, setRuleTitle] = useState('');
  const [savingRule, setSavingRule] = useState(false);

  const loadHub = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await invoke('getFleetHubState');
      if (!res || !res.ok) {
        setError(res?.error || 'Failed to load DeferralGuard Fleet Hub.');
      } else {
        setHub(res);
      }
    } catch (err) {
      setError(err?.message || 'Unexpected error loading Fleet Hub.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHub();
  }, [loadHub]);

  const handleSeed = async () => {
    setSeeding(true);
    setError(null);
    setNotice(null);
    try {
      const res = await invoke('seedDemoFleet', {
        projectKey: hub?.projectKey,
        reset: false,
        createTickets: true
      });
      if (!res || !res.ok) {
        setError(res?.error || 'Failed to seed fleet demo.');
      } else {
        const list = (res.allDemoTickets || []).map((t) => `${t.key} (${t.assetId})`).join(', ');
        setNotice(`Seeded demo fleet: ${list}. Open any N402AX ticket to see the live compound AOG conflict!`);
        await loadHub();
      }
    } catch (err) {
      setError(err?.message || 'Unexpected seeding error.');
    } finally {
      setSeeding(false);
    }
  };

  const handleReset = async () => {
    setSeeding(true);
    setError(null);
    setNotice(null);
    try {
      const res = await invoke('resetDemoData');
      if (!res || !res.ok) {
        setError(res?.error || 'Failed to reset KVS data.');
      } else {
        setNotice('Forge KVS MEL catalog, compound rules, and audit locks reset to defaults.');
        await loadHub();
      }
    } catch (err) {
      setError(err?.message || 'Unexpected reset error.');
    } finally {
      setSeeding(false);
    }
  };

  const handleAddRule = async () => {
    setSavingRule(true);
    setError(null);
    setNotice(null);
    try {
      const res = await invoke('addCustomCompoundRule', {
        codeA: ruleCodeA,
        codeB: ruleCodeB,
        verdict: ruleVerdict,
        title: ruleTitle
      });
      if (!res || !res.ok) {
        setError(res?.error || 'Failed to save custom compound rule.');
      } else {
        setRuleTitle('');
        setNotice(`Saved custom rule ${res.rule.ruleId} (${ruleCodeA} + ${ruleCodeB} -> ${ruleVerdict}) in Forge KVS.`);
        await loadHub();
      }
    } catch (err) {
      setError(err?.message || 'Unexpected error saving custom rule.');
    } finally {
      setSavingRule(false);
    }
  };

  if (loading && !hub) {
    return (
      <Inline space="space.100" alignBlock="center">
        <Spinner size="medium" label="Loading DeferralGuard Fleet Hub" />
        <Text>Running live cross-project Jira JQL scan for fleet airworthiness...</Text>
      </Inline>
    );
  }

  const kpis = hub?.kpis || {};
  const fleetBoard = hub?.fleetBoard || [];
  const openIssues = hub?.openFleetIssues || [];
  const compoundRules = hub?.compoundRules || [];
  const melCatalog = hub?.melCatalog || [];
  const auditLogs = hub?.auditLogs || [];

  const melOptions = melCatalog.map((m) => ({ label: `${m.code} — ${m.title}`, value: m.code }));
  const verdictOptions = [
    { label: 'GROUNDED_AOG (Red)', value: 'GROUNDED_AOG' },
    { label: 'RESTRICTED_OPS (Amber)', value: 'RESTRICTED_OPS' }
  ];

  return (
    <Stack space="space.300">
      <Inline spread="space-between" alignBlock="center" shouldWrap>
        <Text color="color.text.subtle">
          Aviation, Cargo &amp; Autonomous Fleet Airworthiness Board, Compound MEL Matrix, and Rovo MCP Control Center
        </Text>
        <ButtonGroup>
          <Button appearance="primary" onClick={handleSeed} isDisabled={seeding}>
            {seeding ? 'Working...' : 'Seed Fleet Demo'}
          </Button>
          <Button appearance="default" onClick={loadHub} isDisabled={loading}>
            Refresh Live Fleet
          </Button>
          <Button appearance="subtle" onClick={handleReset} isDisabled={seeding}>
            Reset KVS Data
          </Button>
        </ButtonGroup>
      </Inline>

      {error && (
        <SectionMessage appearance="error" title="Error">
          <Text>{error}</Text>
        </SectionMessage>
      )}

      {notice && (
        <SectionMessage appearance="success" title="Updated">
          <Text>{notice}</Text>
        </SectionMessage>
      )}

      <Inline space="space.150" shouldWrap>
        <Box xcss={kpiStyle}>
          <Stack space="space.025">
            <Text size="small" color="color.text.subtle">
              Fleet Assets
            </Text>
            <Heading as="h3" size="medium">
              {String(kpis.totalAssets || 0)}
            </Heading>
          </Stack>
        </Box>
        <Box xcss={kpiStyle}>
          <Stack space="space.025">
            <Text size="small" color="color.text.subtle">
              GROUNDED (AOG)
            </Text>
            <Heading as="h3" size="medium">
              {String(kpis.groundedCount || 0)}
            </Heading>
          </Stack>
        </Box>
        <Box xcss={kpiStyle}>
          <Stack space="space.025">
            <Text size="small" color="color.text.subtle">
              RESTRICTED OPS
            </Text>
            <Heading as="h3" size="medium">
              {String(kpis.restrictedCount || 0)}
            </Heading>
          </Stack>
        </Box>
        <Box xcss={kpiStyle}>
          <Stack space="space.025">
            <Text size="small" color="color.text.subtle">
              CLEARED
            </Text>
            <Heading as="h3" size="medium">
              {String(kpis.clearedCount || 0)}
            </Heading>
          </Stack>
        </Box>
        <Box xcss={kpiStyle}>
          <Stack space="space.025">
            <Text size="small" color="color.text.subtle">
              Compound Rules
            </Text>
            <Heading as="h3" size="medium">
              {String(kpis.compoundRulesCount || 0)}
            </Heading>
          </Stack>
        </Box>
        <Box xcss={kpiStyle}>
          <Stack space="space.025">
            <Text size="small" color="color.text.subtle">
              AOG Audit Events
            </Text>
            <Heading as="h3" size="medium">
              {String(kpis.auditEventsCount || 0)}
            </Heading>
          </Stack>
        </Box>
      </Inline>

      <Tabs id="deferralguard-hub-tabs">
        <TabList>
          <Tab>Live Fleet Readiness</Tab>
          <Tab>MEL Compound Matrix</Tab>
          <Tab>AOG Audit Ledger</Tab>
          <Tab>MCP &amp; Agent Setup</Tab>
        </TabList>

        <TabPanel>
          <Box paddingBlockStart="space.200">
            <Stack space="space.300">
              <Stack space="space.100">
                <Heading as="h2" size="medium">
                  Live Fleet Readiness Board
                </Heading>
                <DynamicTable
                  head={{
                    cells: [
                      { key: 'tail', content: 'Asset ID', isSortable: true },
                      { key: 'model', content: 'Model & Hub' },
                      { key: 'verdict', content: 'Verdict', isSortable: true },
                      { key: 'defs', content: 'Active MELs' },
                      { key: 'conf', content: 'Conflicts' },
                      { key: 'next', content: 'Next Departure' },
                      { key: 'burn', content: 'AOG Burn ($/hr)' }
                    ]
                  }}
                  rows={fleetBoard.map((f) => ({
                    key: f.assetId,
                    cells: [
                      { key: `${f.assetId}-id`, content: <Text weight="bold">{f.assetId}</Text> },
                      { key: `${f.assetId}-m`, content: <Text>{`${f.model} (${f.hub})`}</Text> },
                      {
                        key: `${f.assetId}-v`,
                        content: (
                          <Lozenge appearance={verdictAppearance(f.verdict)} isBold={f.verdict === 'GROUNDED_AOG'}>
                            {f.verdict}
                          </Lozenge>
                        )
                      },
                      { key: `${f.assetId}-d`, content: <Text>{String(f.activeDeferralsCount)}</Text> },
                      { key: `${f.assetId}-c`, content: <Text>{String(f.conflictsCount)}</Text> },
                      { key: `${f.assetId}-n`, content: <Text size="small">{f.nextDeparture}</Text> },
                      {
                        key: `${f.assetId}-b`,
                        content: (
                          <Text weight="bold">
                            {`$${Number(f.estimatedAogBurnPerHourUsd || 0).toLocaleString('en-US')}/hr`}
                          </Text>
                        )
                      }
                    ]
                  }))}
                />
              </Stack>

              <Stack space="space.100">
                <Heading as="h3" size="small">
                  Open Maintenance Tickets in Project
                </Heading>
                <DynamicTable
                  head={{
                    cells: [
                      { key: 'key', content: 'Issue Key' },
                      { key: 'summary', content: 'Summary' },
                      { key: 'status', content: 'Status' }
                    ]
                  }}
                  rows={openIssues.map((i) => ({
                    key: i.key,
                    cells: [
                      { key: `${i.key}-k`, content: <Link href={`/browse/${i.key}`}>{i.key}</Link> },
                      { key: `${i.key}-s`, content: <Text>{i.summary}</Text> },
                      { key: `${i.key}-st`, content: <Lozenge>{i.status}</Lozenge> }
                    ]
                  }))}
                  emptyView={<Text color="color.text.subtle">Click Seed Fleet Demo above to generate demo tickets.</Text>}
                />
              </Stack>
            </Stack>
          </Box>
        </TabPanel>

        <TabPanel>
          <Box paddingBlockStart="space.200">
            <Stack space="space.300">
              <Box xcss={formBoxStyle}>
                <Stack space="space.150">
                  <Heading as="h3" size="small">
                    Add Custom Compound Rule (Persists to Forge KVS)
                  </Heading>
                  <Inline space="space.150" alignBlock="end" shouldWrap>
                    <Stack space="space.050">
                      <Label labelFor="rule-code-a">MEL Code A</Label>
                      <Select
                        id="rule-code-a"
                        options={melOptions}
                        value={melOptions.find((o) => o.value === ruleCodeA) || null}
                        onChange={(opt) => setRuleCodeA(opt ? opt.value : '')}
                      />
                    </Stack>
                    <Stack space="space.050">
                      <Label labelFor="rule-code-b">MEL Code B</Label>
                      <Select
                        id="rule-code-b"
                        options={melOptions}
                        value={melOptions.find((o) => o.value === ruleCodeB) || null}
                        onChange={(opt) => setRuleCodeB(opt ? opt.value : '')}
                      />
                    </Stack>
                    <Stack space="space.050">
                      <Label labelFor="rule-verdict">Verdict</Label>
                      <Select
                        id="rule-verdict"
                        options={verdictOptions}
                        value={verdictOptions.find((o) => o.value === ruleVerdict) || verdictOptions[0]}
                        onChange={(opt) => setRuleVerdict(opt ? opt.value : 'GROUNDED_AOG')}
                      />
                    </Stack>
                  </Inline>
                  <Label labelFor="rule-title">Rule Title</Label>
                  <Textfield
                    id="rule-title"
                    placeholder="e.g., Bleed & Anti-Skid Dual Redundancy Lock"
                    value={ruleTitle}
                    onChange={(e) => setRuleTitle(e.target.value)}
                  />
                  <ButtonGroup>
                    <Button
                      appearance="primary"
                      onClick={handleAddRule}
                      isDisabled={savingRule || !ruleTitle.trim()}
                    >
                      {savingRule ? 'Saving...' : 'Save Custom Rule to KVS'}
                    </Button>
                  </ButtonGroup>
                </Stack>
              </Box>

              <Stack space="space.100">
                <Heading as="h2" size="medium">
                  Active Compound Prohibition Matrix
                </Heading>
                <DynamicTable
                  head={{
                    cells: [
                      { key: 'id', content: 'Rule ID' },
                      { key: 'title', content: 'Title' },
                      { key: 'pair', content: 'Conflicting MEL Pair' },
                      { key: 'verdict', content: 'Verdict' },
                      { key: 'citation', content: 'Citation' }
                    ]
                  }}
                  rows={compoundRules.map((r) => ({
                    key: r.ruleId,
                    cells: [
                      { key: `${r.ruleId}-id`, content: <Text weight="bold">{r.ruleId}</Text> },
                      { key: `${r.ruleId}-t`, content: <Text>{r.title}</Text> },
                      {
                        key: `${r.ruleId}-p`,
                        content: <Lozenge appearance="removed">{(r.conflictingCodes || []).join(' + ')}</Lozenge>
                      },
                      {
                        key: `${r.ruleId}-v`,
                        content: <Lozenge appearance={verdictAppearance(r.verdict)}>{r.verdict}</Lozenge>
                      },
                      { key: `${r.ruleId}-c`, content: <Text size="small">{r.citation}</Text> }
                    ]
                  }))}
                />
              </Stack>

              <Stack space="space.100">
                <Heading as="h2" size="medium">
                  FAA / EASA MEL Catalog
                </Heading>
                <DynamicTable
                  head={{
                    cells: [
                      { key: 'code', content: 'MEL Code' },
                      { key: 'title', content: 'Item' },
                      { key: 'cat', content: 'Category / Window' },
                      { key: 'note', content: 'Individual Ops Note' }
                    ]
                  }}
                  rows={melCatalog.map((m) => ({
                    key: m.code,
                    cells: [
                      { key: `${m.code}-c`, content: <Text weight="bold">{m.code}</Text> },
                      { key: `${m.code}-t`, content: <Text>{m.title}</Text> },
                      { key: `${m.code}-w`, content: <Lozenge>{`Cat ${m.category} (${m.maxDeferralHours}h)`}</Lozenge> },
                      { key: `${m.code}-n`, content: <Text size="small">{m.individualOpsNote}</Text> }
                    ]
                  }))}
                />
              </Stack>
            </Stack>
          </Box>
        </TabPanel>

        <TabPanel>
          <Box paddingBlockStart="space.200">
            <Stack space="space.150">
              <Heading as="h2" size="medium">
                AOG Audit Ledger (Forge KVS)
              </Heading>
              <DynamicTable
                head={{
                  cells: [
                    { key: 'ts', content: 'Timestamp (UTC)' },
                    { key: 'action', content: 'Action' },
                    { key: 'asset', content: 'Asset' },
                    { key: 'verdict', content: 'Verdict' },
                    { key: 'issues', content: 'Linked Jira Issues' }
                  ]
                }}
                rows={auditLogs.map((a) => ({
                  key: a.auditId,
                  cells: [
                    { key: `${a.auditId}-t`, content: <Text size="small">{a.timestamp}</Text> },
                    { key: `${a.auditId}-a`, content: <Text weight="bold">{a.action}</Text> },
                    { key: `${a.auditId}-as`, content: <Text>{a.assetId || 'N/A'}</Text> },
                    {
                      key: `${a.auditId}-v`,
                      content: <Lozenge appearance={verdictAppearance(a.verdict)}>{a.verdict || 'INFO'}</Lozenge>
                    },
                    {
                      key: `${a.auditId}-i`,
                      content: (
                        <Inline space="space.100" shouldWrap>
                          {(a.createdIssues || []).map((i) => (
                            <Link key={i.key} href={`/browse/${i.key}`}>
                              {i.key}
                            </Link>
                          ))}
                        </Inline>
                      )
                    }
                  ]
                }))}
                emptyView={<Text color="color.text.subtle">No AOG recovery bundles launched yet.</Text>}
              />
            </Stack>
          </Box>
        </TabPanel>

        <TabPanel>
          <Box paddingBlockStart="space.200">
            <McpSetupCard />
          </Box>
        </TabPanel>
      </Tabs>
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <FleetHubApp />
  </React.StrictMode>
);
