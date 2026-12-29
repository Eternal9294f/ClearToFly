"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Clock,
  KeyRound,
  Plane,
  Plus,
  Search,
  Terminal,
  UserCheck,
} from "lucide-react";
import type { Brief, BriefStatus } from "@/lib/types";
import { ConnectMcpModal } from "@/components/ConnectMcpModal";

const STATUS_META: Record<
  BriefStatus,
  { label: string; badgeClass: string }
> = {
  draft: {
    label: "Draft",
    badgeClass: "bg-status-draft-bg text-status-draft-fg",
  },
  needs_review: {
    label: "Needs Review",
    badgeClass: "bg-status-review-bg text-status-review-fg",
  },
  verified: {
    label: "Verified",
    badgeClass: "bg-status-verified-bg text-status-verified-fg",
  },
};

function formatTimestamp(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString("en-US", {
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

function extractCode(city: string): string {
  const match = city.match(/^([A-Z]{3})\b/);
  return match ? match[1] : city.slice(0, 3).toUpperCase();
}

export default function DashboardPage() {
  const [briefs, setBriefs] = useState<Brief[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<BriefStatus | "all">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [mcpOpen, setMcpOpen] = useState(false);
  const [demoOpen, setDemoOpen] = useState(true);

  const fetchBriefs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/briefs?workspace=entrybrief-demo");
      const data = await res.json();
      setBriefs(data.briefs || []);
    } catch (err) {
      console.error("Failed to load briefs:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBriefs();
  }, [fetchBriefs]);

  const counts = useMemo(() => {
    return {
      all: briefs.length,
      draft: briefs.filter((b) => b.status === "draft").length,
      needs_review: briefs.filter((b) => b.status === "needs_review").length,
      verified: briefs.filter((b) => b.status === "verified").length,
    };
  }, [briefs]);

  const filteredBriefs = useMemo(() => {
    return briefs.filter((b) => {
      if (statusFilter !== "all" && b.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hay = `${b.title} ${b.origin_city} ${b.destination_city} ${
          b.transit_hub || ""
        }`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [briefs, statusFilter, searchQuery]);

  const handleQuickCreate = async () => {
    const res = await fetch("/api/briefs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "New Pre-Departure Brief",
        origin_city: "DEL (New Delhi)",
        destination_city: "LHR (London Heathrow)",
        transit_hub: null,
        passport_note: "Add passport validity & visa/ETA requirements here.",
        buffer_minutes: 120,
        status: "draft",
        body_md:
          "## Route & Transfer Overview\n- **Outbound:** DEL → LHR\n\n## Entry & Visa Checklist\n- [ ] Verify UK ETA / visa\n",
      }),
    });
    if (res.ok) {
      const data = await res.json();
      window.location.href = `/briefs/${data.brief.id}`;
    }
  };

  return (
    <div className="min-h-screen bg-canvas text-ink-primary">
      {/* Top Bar */}
      <header className="border-b border-hairline bg-surface">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-3.5 sm:flex-row sm:px-6">
          <div className="flex items-center gap-3 text-center sm:text-left">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-hairline bg-accent-stamp text-white">
              <Plane className="h-4 w-4" />
            </div>
            <div>
              <div className="flex items-center justify-center gap-2 sm:justify-start">
                <span className="text-base font-bold tracking-tight">
                  ClearToFly
                </span>
                <span className="boarding-mono rounded border border-hairline bg-canvas px-1.5 py-0.5 text-[10px] font-semibold text-ink-muted">
                  entrybrief-demo
                </span>
              </div>
              <p className="text-xs text-ink-muted">
                Turn any flight route into a clear visa, layover, and pre-departure checklist.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setDemoOpen((v) => !v)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-hairline bg-canvas px-3 py-1.5 text-xs font-medium text-ink-primary hover:bg-surface"
            >
              <KeyRound className="h-3.5 w-3.5 text-accent-stamp" />
              Demo Access
            </button>
            <button
              onClick={() => setMcpOpen(true)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-accent-mcp bg-accent-mcp px-3 py-1.5 text-xs font-medium text-white hover:opacity-95"
            >
              <Terminal className="h-3.5 w-3.5" />
              Connect Claude (MCP)
            </button>
            <button
              onClick={handleQuickCreate}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-accent-stamp px-3 py-1.5 text-xs font-medium text-white hover:opacity-95"
            >
              <Plus className="h-3.5 w-3.5" />
              New Brief
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        {/* Reviewer Demo Credentials & Access Card */}
        {demoOpen && (
          <section className="rounded-lg border border-hairline bg-surface p-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <UserCheck className="h-4 w-4 text-accent-stamp" />
                  <h2 className="text-sm font-semibold">
                    Reviewer Demo Credentials &amp; Access
                  </h2>
                  <span className="boarding-mono rounded bg-status-verified-bg px-1.5 py-0.5 text-[10px] font-semibold text-status-verified-fg">
                    NO OAUTH BLOCKER
                  </span>
                </div>
                <p className="text-xs text-ink-muted">
                  Pre-seeded workspace is unlocked for immediate evaluation.
                  Zero internal AI keys—connect your own Claude via{" "}
                  <code className="font-mono">/api/mcp</code>.
                </p>
              </div>
              <div className="flex flex-wrap gap-3 text-xs">
                <div className="rounded-md border border-hairline bg-canvas px-3 py-1.5">
                  <span className="text-ink-muted">Workspace: </span>
                  <code className="font-mono font-semibold">
                    entrybrief-demo
                  </code>
                </div>
                <div className="rounded-md border border-hairline bg-canvas px-3 py-1.5">
                  <span className="text-ink-muted">Email: </span>
                  <code className="font-mono font-semibold">
                    reviewer@cleartofly.demo
                  </code>
                </div>
                <div className="rounded-md border border-hairline bg-canvas px-3 py-1.5">
                  <span className="text-ink-muted">Password: </span>
                  <code className="font-mono font-semibold">
                    clear-to-fly-demo
                  </code>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Filter Cards */}
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {(
            [
              { key: "all", label: "All Briefs", count: counts.all },
              { key: "draft", label: "Draft", count: counts.draft },
              {
                key: "needs_review",
                label: "Needs Review",
                count: counts.needs_review,
              },
              { key: "verified", label: "Verified", count: counts.verified },
            ] as const
          ).map((card) => {
            const active = statusFilter === card.key;
            return (
              <button
                key={card.key}
                onClick={() => setStatusFilter(card.key)}
                className={`cursor-pointer rounded-lg border p-3.5 text-left transition-colors ${
                  active
                    ? "border-accent-stamp bg-surface"
                    : "border-hairline bg-surface/70 hover:bg-surface"
                }`}
              >
                <div className="boarding-mono text-[11px] font-semibold text-ink-muted">
                  {card.label}
                </div>
                <div className="mt-1 font-mono text-2xl font-bold text-ink-primary">
                  {card.count}
                </div>
              </button>
            );
          })}
        </section>

        {/* Search Bar */}
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by airport code, city, or brief title (e.g. DEL, HND, Lisbon)..."
            className="w-full rounded-md border border-hairline bg-surface py-2.5 pl-9 pr-4 text-sm text-ink-primary placeholder:text-ink-muted focus:border-accent-stamp focus:outline-none"
          />
        </div>

        {/* Briefs List */}
        <section className="overflow-hidden rounded-lg border border-hairline bg-surface">
          <div className="border-b border-hairline bg-canvas/60 px-4 py-2.5">
            <span className="boarding-mono text-[11px] font-semibold text-ink-muted">
              Active Travel Briefs ({filteredBriefs.length})
            </span>
          </div>

          {loading ? (
            <div className="p-8 text-center text-sm text-ink-muted">
              Loading pre-departure briefs...
            </div>
          ) : filteredBriefs.length === 0 ? (
            <div className="p-8 text-center text-sm text-ink-muted">
              No briefs match your current filter.
            </div>
          ) : (
            <ul className="divide-y divide-hairline">
              {filteredBriefs.map((brief) => {
                const originCode = extractCode(brief.origin_city);
                const destCode = extractCode(brief.destination_city);
                const transitCode = brief.transit_hub
                  ? extractCode(brief.transit_hub)
                  : null;
                const routeString = transitCode
                  ? `${originCode} → ${transitCode} → ${destCode}`
                  : `${originCode} → ${destCode}`;
                const meta = STATUS_META[brief.status];
                const isMcp = brief.last_editor_source === "mcp_claude";

                return (
                  <li key={brief.id}>
                    <Link
                      href={`/briefs/${brief.id}`}
                      className="flex flex-col gap-3 px-4 py-4 transition-colors hover:bg-canvas/50 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="boarding-mono rounded bg-accent-mcp/10 px-2 py-0.5 text-xs font-bold text-accent-mcp">
                            {routeString}
                          </span>
                          <span
                            className={`boarding-mono rounded px-2 py-0.5 text-[10px] font-semibold ${meta.badgeClass}`}
                          >
                            {meta.label}
                          </span>
                          <span
                            className={`boarding-mono rounded px-2 py-0.5 text-[10px] font-semibold ${
                              isMcp
                                ? "bg-accent-mcp text-white"
                                : "border border-hairline bg-canvas text-ink-muted"
                            }`}
                          >
                            {isMcp ? "Claude via MCP" : "Web UI"}
                          </span>
                        </div>
                        <h3 className="truncate text-sm font-semibold text-ink-primary">
                          {brief.title}
                        </h3>
                        <p className="truncate text-xs text-ink-muted">
                          {brief.passport_note}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-4">
                        <div className="flex items-center gap-1 rounded border border-hairline bg-canvas px-2 py-1">
                          <Clock className="h-3 w-3 text-accent-stamp" />
                          <span className="boarding-mono text-xs font-semibold text-ink-primary">
                            {brief.buffer_minutes}m
                          </span>
                        </div>
                        <span className="boarding-mono text-[11px] text-ink-muted">
                          {formatTimestamp(brief.updated_at)}
                        </span>
                        <ArrowRight className="h-4 w-4 text-ink-muted" />
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </main>

      <ConnectMcpModal open={mcpOpen} onClose={() => setMcpOpen(false)} />
    </div>
  );
}
