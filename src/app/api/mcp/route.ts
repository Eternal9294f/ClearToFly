import { NextRequest, NextResponse } from "next/server";
import { ensureSchemaAndSeed, getPool } from "@/lib/db";

function isAuthorized(req: NextRequest): boolean {
  const expected = process.env.MCP_SHARED_TOKEN;
  if (!expected) return false;
  const authHeader = req.headers.get("authorization") || "";
  const [scheme, token] = authHeader.split(" ");
  return scheme === "Bearer" && token === expected;
}

function getBaseUrl(req: NextRequest): string {
  if (process.env.NEXT_PUBLIC_APP_URL) {
    return process.env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, "");
  }
  const url = new URL(req.url);
  return `${url.protocol}//${url.host}`;
}

const MCP_TOOLS = [
  {
    name: "list_briefs",
    description:
      "List pre-departure briefs in ClearToFly, optionally filtered by status or destination city.",
    inputSchema: {
      type: "object",
      properties: {
        status: {
          type: "string",
          enum: ["draft", "needs_review", "verified"],
          description: "Optional status filter",
        },
        destination: {
          type: "string",
          description: "Optional destination city or airport code filter",
        },
      },
    },
  },
  {
    name: "create_brief",
    description:
      "Create a new pre-departure brief in ClearToFly and log an initial Claude MCP revision.",
    inputSchema: {
      type: "object",
      required: [
        "title",
        "origin_city",
        "destination_city",
        "passport_note",
        "body_md",
      ],
      properties: {
        title: { type: "string", description: "Brief title" },
        origin_city: {
          type: "string",
          description: "Origin airport/city, e.g. DEL (New Delhi)",
        },
        destination_city: {
          type: "string",
          description: "Destination airport/city, e.g. NRT (Tokyo Narita)",
        },
        transit_hub: {
          type: "string",
          description: "Optional transit hub, e.g. HND (Tokyo Haneda)",
        },
        passport_note: {
          type: "string",
          description: "Visa, passport validity, and entry-rule summary",
        },
        buffer_minutes: {
          type: "number",
          description: "Recommended transit buffer in minutes (default 120)",
        },
        status: {
          type: "string",
          enum: ["draft", "needs_review", "verified"],
          description: "Initial status (default draft)",
        },
        body_md: {
          type: "string",
          description: "Full Markdown brief with checklists and field notes",
        },
      },
    },
  },
  {
    name: "update_brief",
    description:
      "Update an existing pre-departure brief by ID and append a Claude MCP revision.",
    inputSchema: {
      type: "object",
      required: ["id"],
      properties: {
        id: { type: "string", description: "Brief UUID" },
        title: { type: "string" },
        origin_city: { type: "string" },
        destination_city: { type: "string" },
        transit_hub: { type: "string" },
        passport_note: { type: "string" },
        buffer_minutes: { type: "number" },
        status: {
          type: "string",
          enum: ["draft", "needs_review", "verified"],
        },
        body_md: { type: "string" },
        change_summary: { type: "string" },
      },
    },
  },
  {
    name: "publish_brief",
    description:
      "Mark a pre-departure brief as verified (live) and log a Claude MCP revision.",
    inputSchema: {
      type: "object",
      required: ["id"],
      properties: {
        id: { type: "string", description: "Brief UUID" },
        change_summary: {
          type: "string",
          description: "Optional revision note for publishing",
        },
      },
    },
  },
];

export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json({
    name: "cleartofly-mcp",
    version: "1.0.0",
    protocol: "mcp-http-jsonrpc",
    tools: MCP_TOOLS.map((t) => t.name),
  });
}

export async function POST(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    await ensureSchemaAndSeed();
    const body = await req.json();
    const { id: rpcId, method, params } = body;

    if (method === "initialize") {
      return NextResponse.json({
        jsonrpc: "2.0",
        id: rpcId ?? null,
        result: {
          protocolVersion: "2024-11-05",
          capabilities: { tools: {} },
          serverInfo: { name: "cleartofly-mcp", version: "1.0.0" },
        },
      });
    }

    if (method === "notifications/initialized") {
      return NextResponse.json({ jsonrpc: "2.0", id: rpcId ?? null, result: {} });
    }

    if (method === "tools/list") {
      return NextResponse.json({
        jsonrpc: "2.0",
        id: rpcId ?? null,
        result: { tools: MCP_TOOLS },
      });
    }

    if (method === "tools/call") {
      const toolName = params?.name as string;
      const args = (params?.arguments || {}) as Record<string, unknown>;
      const pool = getPool();
      const baseUrl = getBaseUrl(req);

      if (toolName === "list_briefs") {
        const conditions: string[] = ["workspace_slug = 'entrybrief-demo'"];
        const values: unknown[] = [];

        if (args.status && typeof args.status === "string") {
          values.push(args.status);
          conditions.push(`status = $${values.length}`);
        }
        if (args.destination && typeof args.destination === "string") {
          values.push(`%${args.destination}%`);
          conditions.push(`destination_city ILIKE $${values.length}`);
        }

        const { rows } = await pool.query(
          `SELECT id, title, origin_city, destination_city, transit_hub, buffer_minutes, status, updated_at
           FROM briefs
           WHERE ${conditions.join(" AND ")}
           ORDER BY updated_at DESC`,
          values
        );

        return NextResponse.json({
          jsonrpc: "2.0",
          id: rpcId ?? null,
          result: {
            content: [{ type: "text", text: JSON.stringify(rows, null, 2) }],
          },
        });
      }

      if (toolName === "create_brief") {
        const title = String(args.title || "");
        const origin_city = String(args.origin_city || "");
        const destination_city = String(args.destination_city || "");
        const transit_hub = args.transit_hub ? String(args.transit_hub) : null;
        const passport_note = String(args.passport_note || "");
        const buffer_minutes = Number(args.buffer_minutes ?? 120);
        const status =
          args.status &&
          ["draft", "needs_review", "verified"].includes(String(args.status))
            ? String(args.status)
            : "draft";
        const body_md = String(args.body_md || "");

        if (!title || !origin_city || !destination_city || !passport_note || !body_md) {
          return NextResponse.json({
            jsonrpc: "2.0",
            id: rpcId ?? null,
            error: {
              code: -32602,
              message:
                "Missing required fields: title, origin_city, destination_city, passport_note, body_md",
            },
          });
        }

        const inserted = await pool.query<{ id: string; status: string }>(
          `INSERT INTO briefs (
            workspace_slug, title, origin_city, destination_city, transit_hub,
            passport_note, buffer_minutes, status, body_md
          ) VALUES ('entrybrief-demo', $1, $2, $3, $4, $5, $6, $7, $8)
          RETURNING id, status`,
          [
            title,
            origin_city,
            destination_city,
            transit_hub,
            passport_note,
            buffer_minutes,
            status,
            body_md,
          ]
        );

        const created = inserted.rows[0];
        await pool.query(
          `INSERT INTO brief_revisions (brief_id, editor_source, change_summary, snapshot_md)
           VALUES ($1, 'mcp_claude', $2, $3)`,
          [created.id, "Created via Claude MCP", body_md]
        );

        const payload = {
          id: created.id,
          live_url: `${baseUrl}/briefs/${created.id}`,
          status: created.status,
        };

        return NextResponse.json({
          jsonrpc: "2.0",
          id: rpcId ?? null,
          result: {
            content: [{ type: "text", text: JSON.stringify(payload, null, 2) }],
          },
        });
      }

      if (toolName === "update_brief") {
        const briefId = String(args.id || "");
        const existingRes = await pool.query(`SELECT * FROM briefs WHERE id = $1`, [
          briefId,
        ]);
        if (existingRes.rows.length === 0) {
          return NextResponse.json({
            jsonrpc: "2.0",
            id: rpcId ?? null,
            error: { code: -32602, message: `Brief ${briefId} not found` },
          });
        }
        const existing = existingRes.rows[0];
        const nextTitle = args.title ? String(args.title) : existing.title;
        const nextOrigin = args.origin_city
          ? String(args.origin_city)
          : existing.origin_city;
        const nextDest = args.destination_city
          ? String(args.destination_city)
          : existing.destination_city;
        const nextTransit =
          args.transit_hub !== undefined
            ? args.transit_hub
              ? String(args.transit_hub)
              : null
            : existing.transit_hub;
        const nextPassport = args.passport_note
          ? String(args.passport_note)
          : existing.passport_note;
        const nextBuffer =
          args.buffer_minutes !== undefined
            ? Number(args.buffer_minutes)
            : existing.buffer_minutes;
        const nextStatus = args.status ? String(args.status) : existing.status;
        const nextBodyMd = args.body_md ? String(args.body_md) : existing.body_md;
        const summary = args.change_summary
          ? String(args.change_summary)
          : "Updated via Claude MCP";

        await pool.query(
          `UPDATE briefs SET
            title = $1, origin_city = $2, destination_city = $3, transit_hub = $4,
            passport_note = $5, buffer_minutes = $6, status = $7, body_md = $8,
            updated_at = NOW()
          WHERE id = $9`,
          [
            nextTitle,
            nextOrigin,
            nextDest,
            nextTransit,
            nextPassport,
            nextBuffer,
            nextStatus,
            nextBodyMd,
            briefId,
          ]
        );

        await pool.query(
          `INSERT INTO brief_revisions (brief_id, editor_source, change_summary, snapshot_md)
           VALUES ($1, 'mcp_claude', $2, $3)`,
          [briefId, summary, nextBodyMd]
        );

        const payload = {
          id: briefId,
          live_url: `${baseUrl}/briefs/${briefId}`,
          status: nextStatus,
        };

        return NextResponse.json({
          jsonrpc: "2.0",
          id: rpcId ?? null,
          result: {
            content: [{ type: "text", text: JSON.stringify(payload, null, 2) }],
          },
        });
      }

      if (toolName === "publish_brief") {
        const briefId = String(args.id || "");
        const existingRes = await pool.query(`SELECT * FROM briefs WHERE id = $1`, [
          briefId,
        ]);
        if (existingRes.rows.length === 0) {
          return NextResponse.json({
            jsonrpc: "2.0",
            id: rpcId ?? null,
            error: { code: -32602, message: `Brief ${briefId} not found` },
          });
        }
        const existing = existingRes.rows[0];
        const summary = args.change_summary
          ? String(args.change_summary)
          : "Published as verified via Claude MCP";

        await pool.query(
          `UPDATE briefs SET status = 'verified', updated_at = NOW() WHERE id = $1`,
          [briefId]
        );
        await pool.query(
          `INSERT INTO brief_revisions (brief_id, editor_source, change_summary, snapshot_md)
           VALUES ($1, 'mcp_claude', $2, $3)`,
          [briefId, summary, existing.body_md]
        );

        const payload = {
          id: briefId,
          live_url: `${baseUrl}/briefs/${briefId}?mode=share`,
          status: "verified",
        };

        return NextResponse.json({
          jsonrpc: "2.0",
          id: rpcId ?? null,
          result: {
            content: [{ type: "text", text: JSON.stringify(payload, null, 2) }],
          },
        });
      }

      return NextResponse.json({
        jsonrpc: "2.0",
        id: rpcId ?? null,
        error: { code: -32601, message: `Unknown tool: ${toolName}` },
      });
    }

    return NextResponse.json({
      jsonrpc: "2.0",
      id: rpcId ?? null,
      error: { code: -32601, message: `Method not found: ${method}` },
    });
  } catch (err) {
    console.error("POST /api/mcp error:", err);
    return NextResponse.json(
      {
        jsonrpc: "2.0",
        id: null,
        error: { code: -32603, message: "Internal MCP server error" },
      },
      { status: 500 }
    );
  }
}
