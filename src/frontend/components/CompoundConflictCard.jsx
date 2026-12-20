import React from 'react';
import { Box, Heading, Inline, Link, Lozenge, Stack, Tag, TagGroup, Text, xcss } from '@forge/react';

const aogCardStyle = xcss({
  backgroundColor: 'color.background.danger',
  borderColor: 'color.border.danger',
  borderStyle: 'solid',
  borderWidth: 'border.width',
  borderRadius: 'border.radius',
  padding: 'space.200'
});

const warnCardStyle = xcss({
  backgroundColor: 'color.background.warning',
  borderColor: 'color.border.warning',
  borderStyle: 'solid',
  borderWidth: 'border.width',
  borderRadius: 'border.radius',
  padding: 'space.200'
});

export const CompoundConflictCard = ({ matchedRules = [] }) => {
  const safeRules = matchedRules || [];
  if (safeRules.length === 0) return null;

  return (
    <Stack space="space.150">
      <Heading as="h3" size="small">
        Triggered Compound Prohibition Rules
      </Heading>
      {safeRules.map((r) => {
        const isAog = r.verdict === 'GROUNDED_AOG';
        return (
          <Box key={r.ruleId} xcss={isAog ? aogCardStyle : warnCardStyle}>
            <Stack space="space.100">
              <Inline spread="space-between" alignBlock="center" shouldWrap>
                <Heading as="h4" size="xsmall">
                  {`${r.ruleId}: ${r.title}`}
                </Heading>
                <Lozenge appearance={isAog ? 'removed' : 'moved'} isBold>
                  {r.verdict}
                </Lozenge>
              </Inline>

              <Text size="small">{r.explanation}</Text>

              <TagGroup>
                {(r.conflictingCodes || []).map((code) => (
                  <Tag key={`${r.ruleId}-${code}`} text={code} color={isAog ? 'redLight' : 'yellowLight'} />
                ))}
              </TagGroup>

              <Inline space="space.100" shouldWrap>
                <Text size="small" weight="bold">
                  Conflicting Jira Tickets:
                </Text>
                {(r.involvedIssues || []).map((key) =>
                  key === 'SIMULATED' ? (
                    <Lozenge key={key} appearance="inprogress">
                      SIMULATED
                    </Lozenge>
                  ) : (
                    <Link key={key} href={`/browse/${key}`}>
                      {key}
                    </Link>
                  )
                )}
              </Inline>

              <Text size="small" color="color.text.subtle">
                {`Regulatory Citation: ${r.citation}`}
              </Text>
            </Stack>
          </Box>
        );
      })}
    </Stack>
  );
};
