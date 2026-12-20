import React, { useCallback, useEffect, useState } from 'react';
import ForgeReconciler, {
  Box,
  Button,
  ButtonGroup,
  EmptyState,
  Heading,
  Inline,
  Label,
  Link,
  SectionMessage,
  Select,
  Spinner,
  Stack,
  Text,
  xcss
} from '@forge/react';
import { invoke } from '@forge/bridge';
import { ActiveDeferralsTable } from './components/ActiveDeferralsTable';
import { AirworthinessBanner } from './components/AirworthinessBanner';
import { CompoundConflictCard } from './components/CompoundConflictCard';
import { WhatIfSimulator } from './components/WhatIfSimulator';

const toolbarStyle = xcss({
  backgroundColor: 'elevation.surface.sunken',
  borderRadius: 'border.radius',
  padding: 'space.150'
});

const IssuePanelApp = () => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [state, setState] = useState(null);
  const [selectedAsset, setSelectedAsset] = useState(null);

  const [simLoading, setSimLoading] = useState(false);
  const [simResult, setSimResult] = useState(null);

  const [launchingAog, setLaunchingAog] = useState(false);
  const [aogResult, setAogResult] = useState(null);

  const [seeding, setSeeding] = useState(false);
  const [seededTickets, setSeededTickets] = useState([]);

  const loadState = useCallback(async (assetOverride) => {
    setLoading(true);
    setError(null);
    setSimResult(null);
    try {
      const res = await invoke('getIssuePanelState', assetOverride ? { assetId: assetOverride } : {});
      if (!res || !res.ok) {
        setError(res?.error || 'Failed to load DeferralGuard airworthiness state.');
      } else {
        setState(res);
        setSelectedAsset(res.activeAssetId || null);
      }
    } catch (err) {
      setError(err?.message || 'Unexpected bridge error loading DeferralGuard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadState();
  }, [loadState]);

  const handleSimulate = async (candidateMelCode) => {
    if (!selectedAsset || !candidateMelCode) return;
    setSimLoading(true);
    setError(null);
    try {
      const res = await invoke('runWhatIfSimulation', {
        assetId: selectedAsset,
        candidateMelCode,
        issueKey: state?.issue?.key,
        projectKey: state?.projectKey
      });
      if (!res || !res.ok) {
        setError(res?.error || 'What-If simulation failed.');
      } else {
        setSimResult(res);
      }
    } catch (err) {
      setError(err?.message || 'Unexpected error during What-If simulation.');
    } finally {
      setSimLoading(false);
    }
  };

  const handleLaunchAog = async () => {
    if (!state?.issue?.key || !selectedAsset) return;
    setLaunchingAog(true);
    setError(null);
    try {
      const res = await invoke('launchAogRecoveryBundle', {
        sourceIssueKey: state.issue.key,
        projectKey: state.projectKey,
        assetId: selectedAsset
      });
      if (!res || !res.ok) {
        setError(res?.error || 'Failed to launch AOG Recovery bundle.');
      } else {
        setAogResult(res);
        await loadState(selectedAsset);
      }
    } catch (err) {
      setError(err?.message || 'Unexpected error launching AOG Recovery bundle.');
    } finally {
      setLaunchingAog(false);
    }
  };

  const handleSeedDemo = async () => {
    setSeeding(true);
    setError(null);
    try {
      const res = await invoke('seedDemoFleet', {
        projectKey: state?.projectKey,
        reset: false,
        createTickets: true
      });
      if (!res || !res.ok) {
        setError(res?.error || 'Failed to seed fleet demo.');
      } else {
        setSeededTickets(res.allDemoTickets || []);
        await loadState('N402AX');
      }
    } catch (err) {
      setError(err?.message || 'Unexpected error seeding fleet demo.');
    } finally {
      setSeeding(false);
    }
  };

  if (loading && !state) {
    return (
      <Inline space="space.100" alignBlock="center">
        <Spinner size="medium" label="Evaluating airworthiness" />
        <Text>Querying live cross-ticket Jira JQL &amp; evaluating compound MEL rules...</Text>
      </Inline>
    );
  }

  const assetOptions = (state?.fleetOptions || []).map((a) => ({
    label: `${a.assetId} — ${a.model} (${a.hub})`,
    value: a.assetId
  }));

  const evaluation = state?.evaluation;
  const existingLock = aogResult || state?.existingAogLock;
  const isEscalated = evaluation?.verdict === 'GROUNDED_AOG' || evaluation?.verdict === 'RESTRICTED_OPS';

  return (
    <Stack space="space.200">
      <Inline spread="space-between" alignBlock="center" shouldWrap>
        <Stack space="space.025">
          <Heading as="h2" size="medium">
            DeferralGuard Airworthiness
          </Heading>
          <Text size="small" color="color.text.subtle">
            Live cross-ticket FAA/EASA compound MEL evaluation &amp; AOG recovery
          </Text>
        </Stack>
        <Button appearance="subtle" onClick={() => loadState(selectedAsset || undefined)} isDisabled={loading}>
          Refresh
        </Button>
      </Inline>

      {error && (
        <SectionMessage appearance="error" title="Action Required">
          <Text>{error}</Text>
        </SectionMessage>
      )}

      {(seededTickets || []).length > 0 && (
        <SectionMessage appearance="success" title="Fleet Demo Ready (3 Maintenance Tickets)">
          <Stack space="space.050">
            <Text>Open either N402AX ticket to see the live compound AOG conflict, or N718FX to test What-If:</Text>
            <Inline space="space.150" shouldWrap>
              {seededTickets.map((t) => (
                <Link key={t.key} href={`/browse/${t.key}`}>
                  {`${t.key} (${t.assetId})`}
                </Link>
              ))}
            </Inline>
          </Stack>
        </SectionMessage>
      )}

      <Box xcss={toolbarStyle}>
        <Inline space="space.150" alignBlock="end" shouldWrap>
          <Stack space="space.050">
            <Label labelFor="dg-asset-select">Inspect Fleet Asset</Label>
            <Select
              id="dg-asset-select"
              placeholder="Select N402AX, N718FX, or DRN-904..."
              options={assetOptions}
              value={assetOptions.find((o) => o.value === selectedAsset) || null}
              onChange={(opt) => {
                const next = opt ? opt.value : null;
                setSelectedAsset(next);
                if (next) loadState(next);
              }}
            />
          </Stack>
          <Button appearance="primary" onClick={handleSeedDemo} isDisabled={seeding}>
            {seeding ? 'Seeding...' : 'Seed Fleet Demo (3 Tickets)'}
          </Button>
        </Inline>
      </Box>

      {!evaluation ? (
        <EmptyState
          header="No fleet tail number detected in this issue"
          description="Click 'Seed Fleet Demo (3 Tickets)' to populate KVS and create 2 conflicting N402AX tickets + 1 clean N718FX ticket, or pick an asset above."
        />
      ) : (
        <Stack space="space.200">
          <AirworthinessBanner evaluation={evaluation} />
          <CompoundConflictCard matchedRules={evaluation.matchedRules || []} />

          {isEscalated && (
            <Box xcss={toolbarStyle}>
              <Stack space="space.100">
                <Heading as="h3" size="small">
                  1-Click AOG Recovery Bundle
                </Heading>
                <Text size="small" color="color.text.subtle">
                  Creates 3 linked Jira tasks in parallel ([AOG-Dispatch], [AOG-Parts], [AOG-Ops]), posts a structured
                  ADF regulatory audit comment on this issue, and logs an immutable audit record in Forge KVS.
                </Text>

                {existingLock ? (
                  <SectionMessage
                    appearance={existingLock.alreadyCreated ? 'warning' : 'success'}
                    title={
                      existingLock.alreadyCreated
                        ? 'AOG Recovery Bundle Already Exists (Duplicate Prevented)'
                        : '3 Linked AOG Recovery Tickets Launched & Audit Comment Posted'
                    }
                  >
                    <Inline space="space.150" shouldWrap>
                      {(existingLock.createdIssues || []).map((i) => (
                        <Link key={i.key} href={`/browse/${i.key}`}>
                          {`[${i.role}] ${i.key}`}
                        </Link>
                      ))}
                    </Inline>
                  </SectionMessage>
                ) : (
                  <ButtonGroup>
                    <Button
                      appearance={evaluation.verdict === 'GROUNDED_AOG' ? 'danger' : 'warning'}
                      onClick={handleLaunchAog}
                      isDisabled={launchingAog}
                    >
                      {launchingAog ? 'Launching 3 AOG Tickets...' : 'Launch 3 Linked AOG Recovery Tickets'}
                    </Button>
                  </ButtonGroup>
                )}
              </Stack>
            </Box>
          )}

          <ActiveDeferralsTable deferrals={evaluation.activeDeferrals || []} />

          <WhatIfSimulator
            assetId={selectedAsset}
            melOptions={state?.melOptions || []}
            onSimulate={handleSimulate}
            simLoading={simLoading}
            simResult={simResult}
          />
        </Stack>
      )}
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <IssuePanelApp />
  </React.StrictMode>
);
