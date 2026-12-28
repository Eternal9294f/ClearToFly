import { NextRequest, NextResponse } from "next/server";
import { ensureSchemaAndSeed, getPool } from "@/lib/db";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureSchemaAndSeed();
    const { id } = await context.params;
    const pool = getPool();

    const briefRes = await pool.query(`SELECT * FROM briefs WHERE id = $1`, [id]);
    if (briefRes.rows.length === 0) {
      return NextResponse.json({ error: "Brief not found" }, { status: 404 });
    }

    const revRes = await pool.query(
      `SELECT * FROM brief_revisions WHERE brief_id = $1 ORDER BY created_at DESC`,
      [id]
    );

    return NextResponse.json({
      brief: briefRes.rows[0],
      revisions: revRes.rows,
    });
  } catch (err) {
    console.error("GET /api/briefs/[id] error:", err);
    return NextResponse.json(
      { error: "Failed to fetch brief" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureSchemaAndSeed();
    const { id } = await context.params;
    const pool = getPool();

    const existingRes = await pool.query(`SELECT * FROM briefs WHERE id = $1`, [
      id,
    ]);
    if (existingRes.rows.length === 0) {
      return NextResponse.json({ error: "Brief not found" }, { status: 404 });
    }
    const existing = existingRes.rows[0];
    const body = await req.json();

    const nextTitle = body.title ?? existing.title;
    const nextOrigin = body.origin_city ?? existing.origin_city;
    const nextDest = body.destination_city ?? existing.destination_city;
    const nextTransit =
      body.transit_hub !== undefined ? body.transit_hub : existing.transit_hub;
    const nextPassport = body.passport_note ?? existing.passport_note;
    const nextBuffer =
      body.buffer_minutes !== undefined
        ? Number(body.buffer_minutes)
        : existing.buffer_minutes;
    const nextStatus = body.status ?? existing.status;
    const nextBodyMd = body.body_md ?? existing.body_md;
    const editorSource = body.editor_source ?? "web_ui";

    // Build concise field/buffer diff summary
    const diffs: string[] = [];
    if (nextTitle !== existing.title) diffs.push("title");
    if (nextOrigin !== existing.origin_city || nextDest !== existing.destination_city)
      diffs.push("route");
    if (nextTransit !== existing.transit_hub) diffs.push("transit hub");
    if (nextBuffer !== existing.buffer_minutes)
      diffs.push(`buffer ${existing.buffer_minutes}m → ${nextBuffer}m`);
    if (nextStatus !== existing.status)
      diffs.push(`status ${existing.status} → ${nextStatus}`);
    if (nextPassport !== existing.passport_note) diffs.push("passport note");
    if (nextBodyMd !== existing.body_md) diffs.push("brief markdown");

    const changeSummary =
      body.change_summary ||
      (diffs.length > 0 ? `Updated ${diffs.join(", ")}` : "Saved brief");

    const updatedRes = await pool.query(
      `UPDATE briefs SET
        title = $1,
        origin_city = $2,
        destination_city = $3,
        transit_hub = $4,
        passport_note = $5,
        buffer_minutes = $6,
        status = $7,
        body_md = $8,
        updated_at = NOW()
      WHERE id = $9
      RETURNING *`,
      [
        nextTitle,
        nextOrigin,
        nextDest,
        nextTransit,
        nextPassport,
        nextBuffer,
        nextStatus,
        nextBodyMd,
        id,
      ]
    );

    await pool.query(
      `INSERT INTO brief_revisions (brief_id, editor_source, change_summary, snapshot_md)
       VALUES ($1, $2, $3, $4)`,
      [id, editorSource, changeSummary, nextBodyMd]
    );

    const revRes = await pool.query(
      `SELECT * FROM brief_revisions WHERE brief_id = $1 ORDER BY created_at DESC`,
      [id]
    );

    return NextResponse.json({
      brief: updatedRes.rows[0],
      revisions: revRes.rows,
    });
  } catch (err) {
    console.error("PATCH /api/briefs/[id] error:", err);
    return NextResponse.json(
      { error: "Failed to update brief" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureSchemaAndSeed();
    const { id } = await context.params;
    const pool = getPool();
    const res = await pool.query(`DELETE FROM briefs WHERE id = $1 RETURNING id`, [
      id,
    ]);
    if (res.rows.length === 0) {
      return NextResponse.json({ error: "Brief not found" }, { status: 404 });
    }
    return NextResponse.json({ deleted: true, id });
  } catch (err) {
    console.error("DELETE /api/briefs/[id] error:", err);
    return NextResponse.json(
      { error: "Failed to delete brief" },
      { status: 500 }
    );
  }
}
