import React, { useState } from 'react';
import {
  Box,
  Button,
  Heading,
  Inline,
  Label,
  Lozenge,
  SectionMessage,
  Select,
  Stack,
  Text,
  xcss
} from '@forge/react';

const simBoxStyle = xcss({
  backgroundColor: 'elevation.surface.sunken',
  borderRadius: 'border.radius',
  padding: 'space.200'
});

export const WhatIfSimulator = ({ assetId, melOptions = [], onSimulate, simLoading, simResult }) => {
  const [candidateMel, setCandidateMel] = useState('MEL-24-22-01');

  const options = (melOptions || []).map((m) => ({
    label: `${m.code} — ${m.title} (Cat ${m.category})`,
    value: m.code
  }));

  const simVerdict = simResult?.simulated?.verdict;
  const sectionApp =
    simVerdict === 'GROUNDED_AOG' ? 'error' : simVerdict === 'RESTRICTED_OPS' ? 'warning' : 'success';

  return (
    <Box xcss={simBoxStyle}>
      <Stack space="space.150">
        <Heading as="h3" size="small">
          Live What-If Deferral Simulator
        </Heading>
        <Text size="small" color="color.text.subtle">
          Preview whether deferring an additional fault on {assetId} triggers a compound restriction or AOG grounding
          before creating a Jira ticket.
        </Text>

        <Inline space="space.150" alignBlock="end" shouldWrap>
          <Stack space="space.050">
            <Label labelFor="dg-sim-mel">Candidate MEL Code</Label>
            <Select
              id="dg-sim-mel"
              options={options}
              value={options.find((o) => o.value === candidateMel) || options[0] || null}
              onChange={(opt) => setCandidateMel(opt ? opt.value : '')}
            />
          </Stack>
          <Button
            appearance="default"
            onClick={() => onSimulate(candidateMel)}
            isDisabled={simLoading || !candidateMel || !assetId}
          >
            {simLoading ? 'Simulating...' : 'Simulate'}
          </Button>
        </Inline>

        {simResult && (
          <SectionMessage
            appearance={sectionApp}
            title={
              simResult.escalated
                ? `What-If Escalation: ${simResult.beforeVerdict} -> ${simResult.afterVerdict}`
                : `What-If Result: ${simResult.afterVerdict}`
            }
          >
            <Stack space="space.050">
              <Text>{simResult.simulated?.dispatchBrief}</Text>
              <Inline space="space.100">
                <Lozenge appearance="default">{`Before: ${simResult.beforeVerdict}`}</Lozenge>
                <Lozenge
                  appearance={
                    simVerdict === 'GROUNDED_AOG'
                      ? 'removed'
                      : simVerdict === 'RESTRICTED_OPS'
                        ? 'moved'
                        : 'success'
                  }
                  isBold
                >
                  {`After: ${simResult.afterVerdict}`}
                </Lozenge>
              </Inline>
            </Stack>
          </SectionMessage>
        )}
      </Stack>
    </Box>
  );
};
