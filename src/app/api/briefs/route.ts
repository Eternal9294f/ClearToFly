import { NextRequest, NextResponse } from "next/server";
import { ensureSchemaAndSeed, getPool } from "@/lib/db";

export async function GET(req: NextRequest) {
  try {
    await ensureSchemaAndSeed();
    const pool = getPool();
    const { searchParams } = new URL(req.url);
    const workspace = searchParams.get("workspace") || "entrybrief-demo";
    const status = searchParams.get("status");
    const q = searchParams.get("q")?.trim();

    const conditions: string[] = ["b.workspace_slug = $1"];
    const params: unknown[] = [workspace];

    if (status && ["draft", "needs_review", "verified"].includes(status)) {
      params.push(status);
      conditions.push(`b.status = $${params.length}`);
    }

    if (q) {
      params.push(`%${q}%`);
      const idx = params.length;
      conditions.push(
        `(b.title ILIKE $${idx} OR b.origin_city ILIKE $${idx} OR b.destination_city ILIKE $${idx} OR COALESCE(b.transit_hub, '') ILIKE $${idx})`
      );
    }

    const sql = `
      SELECT
        b.*,
        (
          SELECT r.editor_source
          FROM brief_revisions r
          WHERE r.brief_id = b.id
          ORDER BY r.created_at DESC
          LIMIT 1
        ) AS last_editor_source,
        (
          SELECT COUNT(*)::int
          FROM brief_revisions r
          WHERE r.brief_id = b.id
        ) AS revision_count
      FROM briefs b
      WHERE ${conditions.join(" AND ")}
      ORDER BY b.updated_at DESC, b.created_at DESC
    `;

    const { rows } = await pool.query(sql, params);
    return NextResponse.json({ briefs: rows });
  } catch (err) {
    console.error("GET /api/briefs error:", err);
    return NextResponse.json(
      { error: "Failed to fetch briefs" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    await ensureSchemaAndSeed();
    const pool = getPool();
    const body = await req.json();

    const {
      workspace_slug = "entrybrief-demo",
      title,
      origin_city,
      destination_city,
      transit_hub = null,
      passport_note,
      buffer_minutes = 120,
      status = "draft",
      body_md,
      editor_source = "web_ui",
      change_summary = "Created pre-departure brief",
    } = body;

    if (!title || !origin_city || !destination_city || !passport_note || !body_md) {
      return NextResponse.json(
        { error: "Missing required brief fields" },
        { status: 400 }
      );
    }

    const inserted = await pool.query(
      `INSERT INTO briefs (
        workspace_slug, title, origin_city, destination_city, transit_hub,
        passport_note, buffer_minutes, status, body_md
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING *`,
      [
        workspace_slug,
        title,
        origin_city,
        destination_city,
        transit_hub,
        passport_note,
        Number(buffer_minutes) || 120,
        status,
        body_md,
      ]
    );

    const brief = inserted.rows[0];
    await pool.query(
      `INSERT INTO brief_revisions (brief_id, editor_source, change_summary, snapshot_md)
       VALUES ($1, $2, $3, $4)`,
      [brief.id, editor_source, change_summary, body_md]
    );

    return NextResponse.json({ brief }, { status: 201 });
  } catch (err) {
    console.error("POST /api/briefs error:", err);
    return NextResponse.json(
      { error: "Failed to create brief" },
      { status: 500 }
    );
  }
}
