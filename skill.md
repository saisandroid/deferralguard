---
name: deferralguard-mel-dispatch
description: >
  Operational protocol for AI agents (Rovo Studio, Claude Code, Cursor,
  Gemini CLI, Antigravity) connected to the DeferralGuard Forge rovo:mcp server.
  Runs live cross-ticket Jira JQL compound MEL airworthiness checks, What-If
  simulations, and human-confirmed AOG recovery ticket creation.
version: "1.0.0"
mcp_endpoint: "https://mcp.atlassian.com/forge/fede0883-623f-41f4-a094-a90cdd01df20"
---

# DeferralGuard MEL Dispatch & AOG Recovery Agent Skill

## Purpose
In aviation and autonomous fleet maintenance, an isolated Jira ticket often
appears **CLEARED_TO_DISPATCH**, while a second open MEL deferral on the same
tail number legally grounds the vehicle (**GROUNDED_AOG**). Never evaluate an
aircraft or drone from a single ticket alone—always invoke DeferralGuard's
live cross-ticket `rovo:mcp` tools.

## Remote Streamable HTTP MCP Endpoint
```text
https://mcp.atlassian.com/forge/fede0883-623f-41f4-a094-a90cdd01df20
```

## Available `rovo:mcp` Tools
1. `evaluate-asset-airworthiness` (`GET`) — Queries live open Jira maintenance tickets for `assetId` (e.g., `N402AX`, `N718FX`, `DRN-904`), checks compound MEL prohibition rules and expiry clocks, and returns `GROUNDED_AOG | RESTRICTED_OPS | CLEARED_TO_DISPATCH`, conflicting Jira keys, and hourly AOG cost burn.
2. `simulate-new-defect-impact` (`GET`) — Non-destructive What-If check combining live open Jira tickets on `assetId` with `candidateMelCode` (e.g., `MEL-24-22-01`) before creating a ticket.
3. `trigger-aog-recovery-bundle` (`CREATE`) — Creates 3 linked Jira recovery tickets (`[AOG-Dispatch]`, `[AOG-Parts]`, `[AOG-Ops]`), posts an ADF regulatory audit comment on `sourceIssueKey`, and logs to Forge KVS. **NEVER set `confirmCreate: true` without explicit human dispatcher approval.**
4. `seed-fleet-scenario` (`CREATE`) — Idempotently seeds Forge KVS and creates the 3 demo Jira tickets in `projectKey`.

## Mandatory Operational Protocol
1. **Inspect Live Cross-Ticket Context First:** Always call `evaluate-asset-airworthiness` for the tail number (`assetId`) and report verdict, `contextTwistDetected`, conflicting Jira issue keys, regulatory citation, and hourly AOG delay burn (`$/hr`).
2. **Simulate Before Logging a New Deferral:** When a dispatcher asks *"what if we defer MEL-XX-XX-XX on N718FX?"*, call `simulate-new-defect-impact` and report the before/after verdict diff.
3. **Require Explicit Human Approval Before AOG Mutations:** Before calling `trigger-aog-recovery-bundle` with `confirmCreate: true`, list the 3 tickets that will be created (`[AOG-Dispatch]`, `[AOG-Parts]`, `[AOG-Ops]`) and wait for explicit confirmation.

## Copy-Pasteable Judge Test Prompts
1. *"Evaluate live airworthiness for aircraft `N402AX` across all open Jira tickets and tell me the hourly AOG cost impact."*
2. *"Simulate adding `MEL-24-22-01` to aircraft `N718FX` — does it trigger any compound restriction?"*
3. *"Confirmed — trigger the 3 linked AOG recovery tickets for `N402AX` from the open Jira ticket."*
