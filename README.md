# ClearToFly

**ClearToFly** is a pre-departure & transit-briefing workspace built in Next.js 15 (App Router), TypeScript, Tailwind CSS, and PostgreSQL, designed to run with **Claude via MCP (Model Context Protocol)** with **zero internal AI keys or SDKs**.

- **Claude does the thinking & drafting** (paid for by the user's own Claude plan).
- **ClearToFly does everything else**: persists structured briefs, tracks human vs. Claude revisions, lets travelers/ops teams edit and verify transit buffers, and serves live shareable briefs (`?mode=share`).

---

## Zero-AI-Key Verification

This repository contains **zero** internal AI SDKs or API keys:
- No `@anthropic-ai/sdk`, `openai`, `@google/genai`, or LLM inference calls anywhere in `package.json` or `src/`.
- All AI work happens externally in the user's own Claude client connected to `/api/mcp`.

---

## Reviewer Demo Access (No OAuth Blocker)

The dashboard opens directly into the pre-seeded `entrybrief-demo` workspace with 3 realistic briefs:
- **Workspace:** `entrybrief-demo`
- **Email:** `reviewer@cleartofly.demo`
- **Password:** `clear-to-fly-demo`

---

## Environment Variables

Copy `.env.example` to `.env.local` for local development, and add the same variables in Vercel:

| Variable | Description |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string (Neon or Supabase) |
| `MCP_SHARED_TOKEN` | Bearer token required on `Authorization: Bearer <token>` for `/api/mcp` |
| `NEXT_PUBLIC_APP_URL` | Public URL of your deployed app (e.g. `https://cleartofly.vercel.app`) |

---

## Deploy to Vercel

1. Push this repository to GitHub (`https://github.com/Eternal9294f/ClearToFly`).
2. Import the project in **Vercel**.
3. Add `DATABASE_URL`, `MCP_SHARED_TOKEN`, and `NEXT_PUBLIC_APP_URL` in **Project Settings → Environment Variables**.
4. Deploy. On first request, `ensureSchemaAndSeed()` automatically creates `briefs` and `brief_revisions` and seeds 3 demo briefs idempotently.

---

## Connect Claude via MCP (`/api/mcp`)

Add the following to your Claude MCP client configuration (replace `<YOUR_APP_URL>` and `<YOUR_MCP_SHARED_TOKEN>`):

```json
{
  "mcpServers": {
    "cleartofly": {
      "type": "http",
      "url": "https://<YOUR_APP_URL>/api/mcp",
      "headers": {
        "Authorization": "Bearer <YOUR_MCP_SHARED_TOKEN>"
      }
    }
  }
}
```

### 2 Test Prompts for Claude

1. **Create a new brief:**
   > Use ClearToFly MCP `create_brief` to draft a pre-departure brief for `BOM → SIN → SYD` (`origin_city`: `BOM (Mumbai)`, `destination_city`: `SYD (Sydney)`, `transit_hub`: `SIN (Singapore Changi)`, `buffer_minutes`: `150`, `status`: `needs_review`) with Australian ETA/eVisitor notes and a Changi terminal transfer checklist.

2. **List & publish a brief:**
   > Use ClearToFly MCP `list_briefs` to find drafts, then call `publish_brief` on the most recent brief so it goes live as `verified`.
