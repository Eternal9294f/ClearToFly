<div align="center">

# ✈️ ClearToFly

**Pre-departure travel briefs & layover checklists powered by your own Claude via MCP — with zero AI inside.**

[![Live App](https://img.shields.io/badge/Live_App-Vercel-B43E24?style=for-the-badge&logo=vercel&logoColor=white)](https://clear-to-fly-m4de.vercel.app/)
[![MCP Endpoint](https://img.shields.io/badge/MCP_Server-/api/mcp-1D3557?style=for-the-badge)](https://clear-to-fly-m4de.vercel.app/api/mcp)
[![Demo Video](https://img.shields.io/badge/Demo_Video-Loom-625DF5?style=for-the-badge&logo=loom&logoColor=white)](https://www.loom.com/share/4980a6fc31d742b384235f77b6c25d7e)
[![Zero AI Inside](https://img.shields.io/badge/AI_Inside-Zero_Keys-2D6A4F?style=for-the-badge)](#zero-ai-key-verification)

</div>

---

## ✨ What Is ClearToFly?

**ClearToFly** is a pre-departure travel-briefing workspace for digital nomads, frequent flyers, and distributed remote teams.

Instead of paying for AI inference inside the app, **your own Claude plan** does the research and drafting via **Model Context Protocol (MCP)**. ClearToFly does everything Claude cannot do on its own: it persists structured briefs in PostgreSQL, lets a human review and edit transit buffers, tracks every revision, and serves a live shareable brief (`?mode=share`) that stays online after the chat ends.

---

## 🔄 How It Works

```mermaid
flowchart LR
    A["🧑 Traveler / Ops\nAsks Claude"] -->|"Claude's own plan\nwrites the brief"| B["🤖 Claude Desktop\n(MCP Client)"]
    B -->|"POST /api/mcp\nBearer Token Auth"| C["⚡ ClearToFly API\n(Next.js 15)"]
    C -->|"Saves brief &\nrevision log"| D[("🐘 Neon PostgreSQL\nbriefs + brief_revisions")]
    D -->|"Edit, Verify &\nShare (?mode=share)"| E["🌐 Live Web UI\n(Zero AI Inside)"]
```

1. **Claude drafts it:** Ask Claude to create a pre-departure brief (route, transit hub, layover buffer, visa/passport notes, checklist).
2. **MCP pushes it:** Claude calls `create_brief` on `/api/mcp`, logging an initial `mcp_claude` revision in PostgreSQL.
3. **Human reviews & shares:** Open the brief in ClearToFly, adjust the buffer or status (`Draft → Needs Review → Verified`), save a `web_ui` revision, and copy the `?mode=share` link for the traveler.

---

## 🛡️ Zero-AI-Key Verification

This repository contains **zero** internal AI SDKs or API keys:
- No `@anthropic-ai/sdk`, `openai`, `@google/genai`, or external LLM calls anywhere in `package.json` or `src/`.
- All AI work happens externally in the user's own Claude client connected to `/api/mcp`.

---

## 🔑 Reviewer Demo Access (No OAuth Blocker)

The dashboard opens directly into the pre-seeded `entrybrief-demo` workspace:
- **Live URL:** https://clear-to-fly-m4de.vercel.app/
- **Workspace:** `entrybrief-demo`
- **Email:** `reviewer@cleartofly.demo`
- **Password:** `clear-to-fly-demo`

---

## 🔌 Connect Claude via MCP (`/api/mcp`)

Add this to your Claude MCP config (`Settings → Connectors → Add custom connector` or `claude_desktop_config.json`):

```json
{
  "mcpServers": {
    "cleartofly": {
      "type": "http",
      "url": "https://clear-to-fly-m4de.vercel.app/api/mcp",
      "headers": {
        "Authorization": "Bearer <YOUR_MCP_SHARED_TOKEN>"
      }
    }
  }
}
```

### Supported MCP Tools
| Tool | Description |
| --- | --- |
| `list_briefs` | List briefs, optionally filtered by `status` or `destination` |
| `create_brief` | Create a new brief and log an `mcp_claude` revision |
| `update_brief` | Update route, buffer, status, or Markdown and log a revision |
| `publish_brief` | Mark a brief as `verified` and return the live `?mode=share` URL |

### Sample Prompts
1. `Use ClearToFly to create a pre-departure brief for San Francisco to Bangkok via Tokyo with a 120 minute buffer.`
2. `Use ClearToFly MCP list_briefs to find drafts, then call publish_brief on the most recent brief.`

---

## 🧱 Tech Stack

- **Framework:** Next.js 15 (App Router), TypeScript, Tailwind CSS
- **Database:** PostgreSQL (Neon) via `pg` (`briefs` & `brief_revisions`)
- **Protocol:** Model Context Protocol (MCP) over HTTP JSON-RPC (`/api/mcp`)
- **Hosting:** Vercel
