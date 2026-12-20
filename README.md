![DeferralGuard — Compound MEL Airworthiness & AOG Recovery for Jira + Rovo MCP](./assets/deferralguard-banner.jpg)

# DeferralGuard — Aviation & Autonomous Fleet Compound MEL Airworthiness for Jira + Rovo MCP

> **1-Click Install on Jira (Production — Runs on Atlassian):**  
> [Install DeferralGuard on your Jira / JSM Site](https://developer.atlassian.com/console/install/fede0883-623f-41f4-a094-a90cdd01df20?signature=AYABeEbF0mwCYOFgDWt6ffWpi%2BUAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBwBpMqjdQTprSv9czNf7RmgAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDMYHcQq6IgJGd3x4qAIBEIA7An5hhNsV0Vml1kQJ09g1Boyn96K9FUNGLUrXcKkvyPHE1MsEa2AkIP5feovwa3kqHI0ovuIpqmKS1AQAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgEz2tgnViaNQ9p77KBk%2BsBNAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMDe90hy48Wa5dvYqtAgEQgDsp5nooMJBu8zPRUXi09swL7jBvZdEhR%2Bz0iSOKEmSjsM9bPRJ3vkMv1kmslP%2BT%2BvAEW%2FrICsBKB7TASAAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAQxnCkdwfR8EwTdGPy62vyYAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAzGE3YxQqznv%2BjTdl8CARCAO4Df3RChdg8KEIsR4aOKmlXAE5DQa44%2FTI1inXgiw4fnFe52lXUvVuzIqoHYXdNMr3g60Yk3Y9Qidv9NAgAAAAAMAAAQAAAAAAAAAAAAAAAAAB9sc%2FKSPrLxBBunGaW%2FW2z%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADKmhKE3TMDAvXUoo%2F6wTGwkakohEXPcaiFeLFJs1th55VOhPvUaz9PCfy98P47xs4SkRVxhK3Aht03H1j2v9a1ieJM%3D&product=jira)

Built for **Codegeist 2026**:
- **Main Category:** Apps for Specialized Industries (Aviation, Drone & Autonomous Fleet Maintenance)
- **Primary Bonus Track:** Best App with Atlassian MCP (`rovo:mcp` + open-source [skill.md](./skill.md))
- **Secondary Bonus Track:** Best Marketplace Published App (single-app free Jira Forge listing)

## The Context Plot Twist
- **Ticket 1 (`N402AX` — `MEL-36-11-02` APU Bleed Air Valve):** Legal solo (Cat C, 10 days).
- **Ticket 2 (`N402AX` — `MEL-21-51-01` Pack #2 Controller):** Legal solo (Cat C, 10 days).
- **Both open simultaneously on `N402AX`:** **GROUNDED_AOG** under `FAR 121.628 / MMEL ATA 21-51 + 36-11` (`RULE-AOG-01`, `$14,500/hr` AOG delay burn).

---

## 30-Second Judge Walkthrough
1. Install **DeferralGuard** onto any Jira / JSM Cloud site.
2. Open any Jira issue -> open the **DeferralGuard Airworthiness** panel -> click **Seed Fleet Demo (3 Tickets)**.
3. Open either seeded **`N402AX`** ticket -> see the live **GROUNDED — COMPOUND MEL CONFLICT (AOG)** banner, **Context Plot-Twist** callout, `$14,500/hr` AOG burn, and click **Launch 3 Linked AOG Recovery Tickets** (`[AOG-Dispatch]`, `[AOG-Parts]`, `[AOG-Ops]`).
4. **Live State Flip:** Close the sibling `N402AX` ticket (move to **Done**) and click **Refresh** on the remaining ticket — watch `N402AX` flip in real time from **GROUNDED_AOG (Red)** to **CLEARED_TO_DISPATCH (Green)**!
5. Open the seeded **`N718FX`** ticket (`CLEARED_TO_DISPATCH`) and run the **Live What-If Deferral Simulator** with **`MEL-24-22-01`** to watch it escalate live to **RESTRICTED_OPS** (`RULE-RST-02`).

---

## External MCP Setup (`rovo:mcp`)
1. As a Site Admin, open **`admin.atlassian.com` -> Apps -> Sites -> _[your site]_ -> Connected apps -> DeferralGuard -> Tools -> Enable tools** (toggle all 4 tools ON).
2. Connect Claude Code directly:
   ```bash
   claude mcp add --transport http deferralguard https://mcp.atlassian.com/forge/fede0883-623f-41f4-a094-a90cdd01df20
   ```
3. Load [skill.md](./skill.md) into Rovo Studio, Claude Code, Cursor, Gemini CLI, or Antigravity.

---

## Architecture
- **100% Runs on Atlassian (`nodejs22.x`):** Zero external servers, zero egress, `$0` runtime cost.
- **Enhanced JQL Search (`POST /rest/api/3/search/jql`):** Explicit `fields` array + active-issue merge for eventual-consistency safety.
- **Parallel Sandbox-Proof Jira Mutations:** Dynamic `issuetype` & `issueLinkType` discovery, `Promise.all()` for 3 AOG ticket creations, `Promise.all()` for 3 links + 1 ADF comment, and KVS idempotency locks.
