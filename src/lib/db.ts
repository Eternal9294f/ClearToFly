import { Pool } from "pg";

const globalForPg = globalThis as unknown as {
  pgPool?: Pool;
  schemaInitialized?: boolean;
};

export function getPool(): Pool {
  if (!globalForPg.pgPool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error("DATABASE_URL environment variable is not set.");
    }
    globalForPg.pgPool = new Pool({
      connectionString,
      ssl:
        connectionString.includes("localhost") ||
        connectionString.includes("127.0.0.1")
          ? false
          : { rejectUnauthorized: false },
    });
  }
  return globalForPg.pgPool;
}

const SEED_BRIEFS = [
  {
    workspace_slug: "entrybrief-demo",
    title: "DEL → HND → NRT Executive Arrival & Rail Transfer",
    origin_city: "DEL (New Delhi)",
    destination_city: "NRT (Tokyo Narita)",
    transit_hub: "HND (Tokyo Haneda)",
    passport_note:
      "Indian passport: Valid Japan e-Visa or sticker visa required. Complete Visit Japan Web QR codes (immigration + customs) 24h prior.",
    buffer_minutes: 180,
    status: "verified",
    editor_source: "mcp_claude",
    change_summary: "Initial brief drafted via Claude MCP with Haneda-to-Narita rail buffer",
    body_md: `## Route & Transfer Overview
- **Outbound:** DEL → HND (Terminal 3)
- **Inter-Airport Transfer:** HND T3 → NRT T1 via Keikyu / Narita Skyaccess Express (95 min) or Airport Limousine Bus (75–90 min).
- **Recommended Buffer:** \`180m\` minimum to clear Visit Japan Web immigration, baggage claim, and inter-airport rail transfer.

## Entry & Visa Checklist
- [x] Japan Visa (e-Visa PDF saved offline + printed backup)
- [x] Visit Japan Web QR codes (Immigration + Customs)
- [x] Passport validity > 6 months beyond return date
- [ ] Suica / PASMO added to Apple Wallet for rail transfer

## Field Notes
- **Customs:** Declare any prescription medications exceeding 1-month supply; carry original prescription.
- **Connectivity:** Activate eSIM before landing at HND so QR codes load without airport Wi-Fi dependency.`,
  },
  {
    workspace_slug: "entrybrief-demo",
    title: "BOM → DXB Overnight Transit & Terminal Change Check",
    origin_city: "BOM (Mumbai)",
    destination_city: "DXB (Dubai)",
    transit_hub: "DXB T1 → T3",
    passport_note:
      "Indian passport with valid US/UK/Schengen visa eligible for 14-day UAE Visa on Arrival (AED 100 fee at Marhaba/immigration).",
    buffer_minutes: 150,
    status: "needs_review",
    editor_source: "mcp_claude",
    change_summary: "Flagged terminal transfer buffer and VoA eligibility for human review",
    body_md: `## Route & Transfer Overview
- **Arrival:** BOM → DXB Terminal 1
- **Onward / Exit:** Terminal 1 to Terminal 3 shuttle or Dubai Metro Red Line.
- **Recommended Buffer:** \`150m\` for Visa on Arrival counter + terminal transfer.

## Entry & Visa Checklist
- [x] Confirm US/UK/Schengen visa validity (> 6 months remaining)
- [ ] Keep AED 100 or international card ready for VoA counter
- [ ] Hotel booking confirmation printed for immigration check

## Field Notes
- **Peak Hours:** 01:00–04:00 GST sees heavy South Asia arrivals; VoA queues can add 35–45 minutes.`,
  },
  {
    workspace_slug: "entrybrief-demo",
    title: "BLR → LIS Multi-Leg Schengen Entry via Frankfurt",
    origin_city: "BLR (Bengaluru)",
    destination_city: "LIS (Lisbon)",
    transit_hub: "FRA (Frankfurt)",
    passport_note:
      "Indian passport: Valid Schengen Type C visa (issued by Portugal). First point of Schengen entry is FRA—expect passport control in Frankfurt.",
    buffer_minutes: 135,
    status: "draft",
    editor_source: "web_ui",
    change_summary: "Created initial draft for Bengaluru–Lisbon multi-leg buffer",
    body_md: `## Route & Transfer Overview
- **Leg 1:** BLR → FRA (Non-Schengen arrival, Terminal 1 Z-gates)
- **Leg 2:** FRA → LIS (Schengen departure, Terminal 1 A-gates)
- **Recommended Buffer:** \`135m\` for Schengen border control + Z-to-A tunnel transit.

## Entry & Visa Checklist
- [ ] Schengen Type C visa + travel insurance (€30,000 coverage)
- [ ] Return flight & Lisbon hotel confirmation in carry-on
- [ ] EES / ETIAS status check (not yet active for Type C visa holders)

## Field Notes
- **FRA Tip:** Follow signs to A-gates immediately; passport control lines at Z-gates peak between 06:30 and 08:30 CET.`,
  },
] as const;

export async function ensureSchemaAndSeed(): Promise<void> {
  if (globalForPg.schemaInitialized) return;
  const pool = getPool();

  await pool.query(`
    CREATE TABLE IF NOT EXISTS briefs (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      workspace_slug TEXT NOT NULL DEFAULT 'entrybrief-demo',
      title TEXT NOT NULL,
      origin_city TEXT NOT NULL,
      destination_city TEXT NOT NULL,
      transit_hub TEXT,
      passport_note TEXT NOT NULL,
      buffer_minutes INTEGER NOT NULL DEFAULT 120,
      status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'verified', 'needs_review')),
      body_md TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS brief_revisions (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      brief_id UUID NOT NULL REFERENCES briefs(id) ON DELETE CASCADE,
      editor_source TEXT NOT NULL CHECK (editor_source IN ('mcp_claude', 'web_ui')),
      change_summary TEXT NOT NULL,
      snapshot_md TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  const { rows } = await pool.query<{ count: string }>(
    `SELECT COUNT(*)::text AS count FROM briefs`
  );
  const count = parseInt(rows[0]?.count ?? "0", 10);

  if (count === 0) {
    for (const item of SEED_BRIEFS) {
      const inserted = await pool.query<{ id: string }>(
        `INSERT INTO briefs (
          workspace_slug, title, origin_city, destination_city, transit_hub,
          passport_note, buffer_minutes, status, body_md
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        RETURNING id`,
        [
          item.workspace_slug,
          item.title,
          item.origin_city,
          item.destination_city,
          item.transit_hub,
          item.passport_note,
          item.buffer_minutes,
          item.status,
          item.body_md,
        ]
      );

      const briefId = inserted.rows[0].id;
      await pool.query(
        `INSERT INTO brief_revisions (brief_id, editor_source, change_summary, snapshot_md)
         VALUES ($1, $2, $3, $4)`,
        [briefId, item.editor_source, item.change_summary, item.body_md]
      );
    }
  }

  globalForPg.schemaInitialized = true;
}
