import React from 'react';
import {
  Badge,
  Box,
  Heading,
  Inline,
  Lozenge,
  SectionMessage,
  Stack,
  Text,
  xcss
} from '@forge/react';

const cardStyle = xcss({
  backgroundColor: 'elevation.surface.raised',
  borderColor: 'color.border',
  borderStyle: 'solid',
  borderWidth: 'border.width',
  borderRadius: 'border.radius',
  padding: 'space.200'
});

const metricStyle = xcss({
  backgroundColor: 'color.background.neutral',
  borderRadius: 'border.radius',
  padding: 'space.150'
});

function verdictMeta(verdict) {
  switch (verdict) {
    case 'GROUNDED_AOG':
      return {
        label: 'GROUNDED — AOG',
        lozenge: 'removed',
        section: 'error',
        title: 'GROUNDED — COMPOUND MEL CONFLICT (AOG)'
      };
    case 'RESTRICTED_OPS':
      return {
        label: 'RESTRICTED OPS',
        lozenge: 'moved',
        section: 'warning',
        title: 'RESTRICTED OPERATIONS — DAY VFR / REASSIGNMENT REQUIRED'
      };
    default:
      return {
        label: 'CLEARED TO DISPATCH',
        lozenge: 'success',
        section: 'success',
        title: 'CLEARED TO DISPATCH — NO COMPOUND MEL CONFLICTS'
      };
  }
}

export const AirworthinessBanner = ({ evaluation }) => {
  if (!evaluation) return null;

  const meta = verdictMeta(evaluation.verdict);
  const asset = evaluation.asset || {};
  const activeCount = (evaluation.activeDeferrals || []).length;
  const siblingKeys = (evaluation.siblingConflictKeys || []).join(', ');
  const tightest =
    evaluation.tightestRemainingHours === null || evaluation.tightestRemainingHours === undefined
      ? 'N/A'
      : evaluation.tightestRemainingHours <= 0
        ? 'EXPIRED'
        : `${evaluation.tightestRemainingHours}h left`;

  return (
    <Stack space="space.200">
      <SectionMessage appearance={meta.section} title={meta.title}>
        <Text>{evaluation.dispatchBrief}</Text>
      </SectionMessage>

      {evaluation.contextTwistDetected && (
        <SectionMessage appearance="warning" title="Context Plot-Twist Caught — Isolated Ticket vs. Live Fleet Context">
          <Stack space="space.050">
            <Text>
              {`Isolated Ticket View: Would appear CLEARED (valid MEL category). Live Cross-Ticket Context: ${meta.label} — conflicts with sibling ticket(s): ${siblingKeys || 'active fleet MEL'}.`}
            </Text>
            <Text size="small" color="color.text.subtle">
              Tip: Close one conflicting sibling ticket (move to Done) and click Refresh to watch this aircraft flip
              back to CLEARED TO DISPATCH in real time.
            </Text>
          </Stack>
        </SectionMessage>
      )}

      <Box xcss={cardStyle}>
        <Stack space="space.150">
          <Inline spread="space-between" alignBlock="center" shouldWrap>
            <Stack space="space.025">
              <Heading as="h3" size="small">
                {`${asset.assetId || evaluation.assetId} — ${asset.model || 'Fleet Asset'}`}
              </Heading>
              <Text size="small" color="color.text.subtle">
                {`Hub: ${asset.hub || 'N/A'} | Next Departure: ${asset.nextDeparture || 'Unscheduled'} | Base AOG Rate: $${Number(asset.aogCostPerHourUsd || 0).toLocaleString('en-US')}/hr`}
              </Text>
            </Stack>
            <Inline space="space.100" alignBlock="center">
              <Lozenge appearance={meta.lozenge} isBold>
                {meta.label}
              </Lozenge>
              <Badge appearance={evaluation.verdict === 'GROUNDED_AOG' ? 'important' : 'primary'}>
                {activeCount}
              </Badge>
            </Inline>
          </Inline>

          <Inline space="space.150" shouldWrap>
            <Box xcss={metricStyle}>
              <Stack space="space.025">
                <Text size="small" color="color.text.subtle">
                  Dispatch Status
                </Text>
                <Heading as="h4" size="small">
                  {meta.label}
                </Heading>
              </Stack>
            </Box>

            <Box xcss={metricStyle}>
              <Stack space="space.025">
                <Text size="small" color="color.text.subtle">
                  Open Deferrals on Asset
                </Text>
                <Heading as="h4" size="medium">
                  {String(activeCount)}
                </Heading>
              </Stack>
            </Box>

            <Box xcss={metricStyle}>
              <Stack space="space.025">
                <Text size="small" color="color.text.subtle">
                  Tightest MEL Clock
                </Text>
                <Heading as="h4" size="medium">
                  {tightest}
                </Heading>
              </Stack>
            </Box>

            <Box xcss={metricStyle}>
              <Stack space="space.025">
                <Text size="small" color="color.text.subtle">
                  AOG Delay Burn
                </Text>
                <Heading as="h4" size="medium">
                  {`$${Number(evaluation.estimatedAogBurnPerHourUsd || 0).toLocaleString('en-US')}/hr`}
                </Heading>
              </Stack>
            </Box>
          </Inline>
        </Stack>
      </Box>
    </Stack>
  );
};
