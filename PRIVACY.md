# DeferralGuard Privacy & Data Handling Policy

**Effective Date:** December 20, 2026  
**App Name:** DeferralGuard — Aviation & Autonomous Fleet Compound MEL Airworthiness for Jira + Rovo MCP  
**App ID:** `ari:cloud:ecosystem::app/fede0883-623f-41f4-a094-a90cdd01df20`  
**Contact:** `sai10216@gmail.com`

## 1. 100% Runs on Atlassian — Zero External Data Egress
DeferralGuard runs exclusively on **Atlassian Forge** (`nodejs22.x`) and is eligible for Atlassian's **Runs on Atlassian** program.
- **No external servers or databases:** All MEL catalogs, compound prohibition rules, fleet registries, idempotency locks, and AOG audit logs are stored solely in **Atlassian Forge Key-Value Storage (`@forge/kvs`)** inside your Atlassian site's Forge storage boundary.
- **No third-party analytics or external LLMs:** DeferralGuard never transmits Jira issue data, fleet metadata, or user details to any external domain or third-party AI API.

## 2. Scopes & Data Access
DeferralGuard requests only the minimum OAuth scopes required:
- `storage:app` — Persists MEL catalogs, custom compound rules, AOG audit records, and duplicate-prevention locks in Forge KVS.
- `read:jira-work` — Reads the active Jira issue and runs live cross-ticket `POST /rest/api/3/search/jql` queries for open maintenance deferrals on the same tail number.
- `write:jira-work` — Creates 3 linked AOG Recovery tickets (`[AOG-Dispatch]`, `[AOG-Parts]`, `[AOG-Ops]`), links them to the source ticket, and posts structured ADF regulatory audit comments when explicitly triggered.
- `read:jira-user` — Resolves user context for Jira Cloud API operations.

## 3. Rovo MCP Exposure
External MCP tool exposure is off by default and only enabled when a site administrator explicitly turns it on in Atlassian Administration (**Apps -> Sites -> Connected apps -> deferralguard -> TOOLS -> Enable tools**). All tool calls execute with OAuth 2.1 consent and the invoking user's Jira permissions.

## 4. Data Retention & Support
Uninstalling DeferralGuard immediately revokes all access, and clicking **Reset KVS Data** in DeferralGuard Fleet Hub clears audit logs and locks on demand. For questions, open an issue at https://github.com/saisandroid/deferralguard/issues or email `sai10216@gmail.com`.
