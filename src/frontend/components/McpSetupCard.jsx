import React from 'react';
import { Box, Code, CodeBlock, Heading, Lozenge, SectionMessage, Stack, Text, xcss } from '@forge/react';

const cardStyle = xcss({
  backgroundColor: 'elevation.surface.raised',
  borderColor: 'color.border',
  borderStyle: 'solid',
  borderWidth: 'border.width',
  borderRadius: 'border.radius',
  padding: 'space.200'
});

const MCP_URL = 'https://mcp.atlassian.com/forge/fede0883-623f-41f4-a094-a90cdd01df20';
const CLAUDE_CMD = `claude mcp add --transport http deferralguard ${MCP_URL}`;

const CLIENT_CONFIG = `{
  "mcpServers": {
    "deferralguard": {
      "url": "${MCP_URL}"
    }
  }
}`;

export const McpSetupCard = () => (
  <Stack space="space.200">
    <SectionMessage appearance="discovery" title="Atlassian rovo:mcp Server Enabled">
      <Text>
        DeferralGuard exposes 4 deterministic aviation &amp; autonomous fleet MEL tools to Rovo Studio agents and
        external MCP clients (Claude Code, Cursor, Gemini CLI, Antigravity) with zero external servers.
      </Text>
    </SectionMessage>

    <Box xcss={cardStyle}>
      <Stack space="space.150">
        <Heading as="h3" size="small">
          Remote Streamable HTTP MCP Endpoint
        </Heading>
        <Code>{MCP_URL}</Code>
        <Text size="small" color="color.text.subtle">
          Site Admins: Enable external MCP exposure in Atlassian Administration under Apps -&gt; Sites -&gt; [Your Site]
          -&gt; Connected apps -&gt; deferralguard -&gt; TOOLS -&gt; Enable tools.
        </Text>

        <Heading as="h4" size="xsmall">
          Exposed rovo:mcp Tools
        </Heading>
        <Stack space="space.075">
          <Text size="small">
            <Lozenge appearance="inprogress">GET</Lozenge> <Code>evaluate-asset-airworthiness</Code> — Live cross-ticket
            Jira JQL scan + compound MEL verdict &amp; hourly AOG cost impact.
          </Text>
          <Text size="small">
            <Lozenge appearance="inprogress">GET</Lozenge> <Code>simulate-new-defect-impact</Code> — Non-destructive
            What-If check before creating a maintenance ticket.
          </Text>
          <Text size="small">
            <Lozenge appearance="success">CREATE</Lozenge> <Code>trigger-aog-recovery-bundle</Code> — Creates 3 linked
            AOG recovery tickets ([AOG-Dispatch], [AOG-Parts], [AOG-Ops]) after confirmCreate: true.
          </Text>
          <Text size="small">
            <Lozenge appearance="success">CREATE</Lozenge> <Code>seed-fleet-scenario</Code> — Idempotently seeds KVS +
            3 demo Jira maintenance tickets.
          </Text>
        </Stack>

        <Heading as="h4" size="xsmall">
          Quick Connect (Claude Code CLI)
        </Heading>
        <CodeBlock language="bash" text={CLAUDE_CMD} />

        <Heading as="h4" size="xsmall">
          External MCP Client Config (Cursor / Gemini CLI / Antigravity)
        </Heading>
        <CodeBlock language="json" text={CLIENT_CONFIG} />
      </Stack>
    </Box>
  </Stack>
);
