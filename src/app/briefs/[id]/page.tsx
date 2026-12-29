"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { marked } from "marked";
import {
  ArrowLeft,
  Check,
  Clock,
  Copy,
  Eye,
  History,
  Pencil,
  Plane,
  Save,
  Share2,
} from "lucide-react";
import type { Brief, BriefRevision, BriefStatus } from "@/lib/types";

const STATUS_OPTIONS: { value: BriefStatus; label: string }[] = [
  { value: "draft", label: "Draft" },
  { value: "needs_review", label: "Needs Review" },
  { value: "verified", label: "Verified" },
];

function formatTimestamp(iso: string): string {
  return new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export default function BriefWorkspacePage() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const isShareMode = searchParams.get("mode") === "share";

  const [brief, setBrief] = useState<Brief | null>(null);
  const [revisions, setRevisions] = useState<BriefRevision[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [previewMode, setPreviewMode] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [copiedShare, setCopiedShare] = useState(false);

  // Editable form state
  const [title, setTitle] = useState("");
  const [originCity, setOriginCity] = useState("");
  const [destinationCity, setDestinationCity] = useState("");
  const [transitHub, setTransitHub] = useState("");
  const [passportNote, setPassportNote] = useState("");
  const [bufferMinutes, setBufferMinutes] = useState(120);
  const [status, setStatus] = useState<BriefStatus>("draft");
  const [bodyMd, setBodyMd] = useState("");

  const loadBrief = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/briefs/${params.id}`);
      if (!res.ok) {
        setBrief(null);
        return;
      }
      const data = await res.json();
      const b: Brief = data.brief;
      setBrief(b);
      setRevisions(data.revisions || []);
      setTitle(b.title);
      setOriginCity(b.origin_city);
      setDestinationCity(b.destination_city);
      setTransitHub(b.transit_hub || "");
      setPassportNote(b.passport_note);
      setBufferMinutes(b.buffer_minutes);
      setStatus(b.status);
      setBodyMd(b.body_md);
    } finally {
      setLoading(false);
    }
  }, [params.id]);

  useEffect(() => {
    loadBrief();
  }, [loadBrief]);

  const hasUnsavedChanges = useMemo(() => {
    if (!brief) return false;
    return (
      title !== brief.title ||
      originCity !== brief.origin_city ||
      destinationCity !== brief.destination_city ||
      (transitHub || "") !== (brief.transit_hub || "") ||
      passportNote !== brief.passport_note ||
      bufferMinutes !== brief.buffer_minutes ||
      status !== brief.status ||
      bodyMd !== brief.body_md
    );
  }, [
    brief,
    title,
    originCity,
    destinationCity,
    transitHub,
    passportNote,
    bufferMinutes,
    status,
    bodyMd,
  ]);

  const renderedHtml = useMemo(() => {
    return marked.parse(bodyMd || "", { async: false }) as string;
  }, [bodyMd]);

  const handleSave = async () => {
    if (!brief) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/briefs/${brief.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          origin_city: originCity,
          destination_city: destinationCity,
          transit_hub: transitHub.trim() || null,
          passport_note: passportNote,
          buffer_minutes: Number(bufferMinutes) || 120,
          status,
          body_md: bodyMd,
          editor_source: "web_ui",
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setBrief(data.brief);
        setRevisions(data.revisions || []);
        const revNum = (data.revisions || []).length;
        setToast(`Saved · Revision #${revNum} logged`);
        setTimeout(() => setToast(null), 3000);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleCopyShare = async () => {
    const shareUrl = `${window.location.origin}/briefs/${params.id}?mode=share`;
    await navigator.clipboard.writeText(shareUrl);
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 1800);
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas text-sm text-ink-muted">
        Loading flight dossier...
      </div>
    );
  }

  if (!brief) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-canvas text-sm text-ink-primary">
        <p>Brief not found.</p>
        <Link href="/" className="text-accent-stamp hover:underline">
          ← Back to Dashboard
        </Link>
      </div>
    );
  }

  if (isShareMode) {
    return (
      <div className="min-h-screen bg-canvas px-4 py-8 text-ink-primary">
        <div className="mx-auto max-w-3xl rounded-lg border border-hairline bg-surface p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-4">
            <div className="flex items-center gap-2">
              <Plane className="h-4 w-4 text-accent-stamp" />
              <span className="boarding-mono text-xs font-bold text-ink-muted">
                CLEARTOFLY · LIVE PASSENGER BRIEF
              </span>
            </div>
            <span className="boarding-mono rounded bg-status-verified-bg px-2 py-0.5 text-xs font-semibold text-status-verified-fg">
              {brief.status.replace("_", " ")}
            </span>
          </div>

          <h1 className="mt-4 text-xl font-bold">{brief.title}</h1>
          <div className="mt-3 flex flex-wrap gap-3 text-xs">
            <span className="boarding-mono rounded border border-hairline bg-canvas px-2.5 py-1 font-semibold text-accent-mcp">
              {brief.origin_city} →{" "}
              {brief.transit_hub ? `${brief.transit_hub} → ` : ""}
              {brief.destination_city}
            </span>
            <span className="boarding-mono rounded border border-hairline bg-canvas px-2.5 py-1 font-semibold">
              BUFFER: {brief.buffer_minutes}M
            </span>
          </div>

          <div className="mt-4 rounded-md border border-hairline bg-canvas p-3.5 text-sm">
            <span className="boarding-mono block text-[10px] font-semibold text-ink-muted">
              PASSPORT &amp; ENTRY RULE
            </span>
            <p className="mt-1 text-ink-primary">{brief.passport_note}</p>
          </div>

          <div
            className="prose prose-sm mt-6 max-w-none text-ink-primary"
            dangerouslySetInnerHTML={{ __html: renderedHtml }}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-canvas text-ink-primary">
      {/* Top Bar */}
      <header className="border-b border-hairline bg-surface">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-md border border-hairline bg-canvas px-2.5 py-1.5 text-xs font-medium hover:bg-surface"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Dashboard
            </Link>
            <div className="flex items-center gap-2">
              <span className="boarding-mono text-xs font-semibold text-ink-muted">
                TRAVEL BRIEF
              </span>
              {hasUnsavedChanges && (
                <span className="boarding-mono rounded bg-status-review-bg px-2 py-0.5 text-[10px] font-semibold text-status-review-fg">
                  UNSAVED CHANGES
                </span>
              )}
              {toast && (
                <span className="boarding-mono rounded bg-status-verified-bg px-2 py-0.5 text-[10px] font-semibold text-status-verified-fg">
                  {toast}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleCopyShare}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-hairline bg-canvas px-3 py-1.5 text-xs font-medium hover:bg-surface"
            >
              {copiedShare ? (
                <>
                  <Check className="h-3.5 w-3.5 text-status-verified-fg" />
                  Share Link Copied
                </>
              ) : (
                <>
                  <Share2 className="h-3.5 w-3.5" />
                  Copy Share Link
                </>
              )}
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-accent-stamp px-3.5 py-1.5 text-xs font-medium text-white hover:opacity-95 disabled:opacity-60"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? "Saving..." : "Save Brief"}
            </button>
          </div>
        </div>
      </header>

      {/* Split Workspace: 70% Left / 30% Right */}
      <main className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-4 py-6 sm:px-6 lg:grid-cols-10">
        {/* Left Pane (70%) */}
        <section className="space-y-4 lg:col-span-7">
          <div className="rounded-lg border border-hairline bg-surface p-5 space-y-4">
            <div>
              <label className="boarding-mono block text-[11px] font-semibold text-ink-muted">
                Brief Title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="mt-1 w-full rounded-md border border-hairline bg-canvas px-3 py-2 text-sm font-semibold focus:border-accent-stamp focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="boarding-mono block text-[11px] font-semibold text-ink-muted">
                  Origin
                </label>
                <input
                  type="text"
                  value={originCity}
                  onChange={(e) => setOriginCity(e.target.value)}
                  className="mt-1 w-full rounded-md border border-hairline bg-canvas px-3 py-2 font-mono text-xs focus:border-accent-stamp focus:outline-none"
                />
              </div>
              <div>
                <label className="boarding-mono block text-[11px] font-semibold text-ink-muted">
                  Transit Hub (Optional)
                </label>
                <input
                  type="text"
                  value={transitHub}
                  onChange={(e) => setTransitHub(e.target.value)}
                  placeholder="e.g. HND (Tokyo Haneda)"
                  className="mt-1 w-full rounded-md border border-hairline bg-canvas px-3 py-2 font-mono text-xs focus:border-accent-stamp focus:outline-none"
                />
              </div>
              <div>
                <label className="boarding-mono block text-[11px] font-semibold text-ink-muted">
                  Destination
                </label>
                <input
                  type="text"
                  value={destinationCity}
                  onChange={(e) => setDestinationCity(e.target.value)}
                  className="mt-1 w-full rounded-md border border-hairline bg-canvas px-3 py-2 font-mono text-xs focus:border-accent-stamp focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="boarding-mono block text-[11px] font-semibold text-ink-muted">
                  Transit Buffer (Minutes)
                </label>
                <div className="relative mt-1">
                  <Clock className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-accent-stamp" />
                  <input
                    type="number"
                    min={0}
                    step={15}
                    value={bufferMinutes}
                    onChange={(e) => setBufferMinutes(Number(e.target.value))}
                    className="w-full rounded-md border border-hairline bg-canvas py-2 pl-9 pr-3 font-mono text-xs font-semibold focus:border-accent-stamp focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="boarding-mono block text-[11px] font-semibold text-ink-muted">
                  Verification Status
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as BriefStatus)}
                  className="mt-1 w-full rounded-md border border-hairline bg-canvas px-3 py-2 text-xs font-semibold focus:border-accent-stamp focus:outline-none"
                >
                  {STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="boarding-mono block text-[11px] font-semibold text-ink-muted">
                Passport &amp; Entry-Rule Note
              </label>
              <textarea
                rows={4}
                value={passportNote}
                onChange={(e) => setPassportNote(e.target.value)}
                className="mt-1 w-full rounded-md border border-hairline bg-canvas px-3 py-2 text-sm leading-relaxed focus:border-accent-stamp focus:outline-none"
              />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label className="boarding-mono text-[11px] font-semibold text-ink-muted">
                  Brief Body (Markdown)
                </label>
                <button
                  type="button"
                  onClick={() => setPreviewMode((v) => !v)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-hairline bg-canvas px-2.5 py-1 text-xs font-medium hover:bg-surface"
                >
                  {previewMode ? (
                    <>
                      <Pencil className="h-3 w-3" />
                      Edit Markdown
                    </>
                  ) : (
                    <>
                      <Eye className="h-3 w-3" />
                      Preview
                    </>
                  )}
                </button>
              </div>

              {previewMode ? (
                <div
                  className="prose prose-sm mt-2 min-h-[280px] max-w-none rounded-md border border-hairline bg-canvas p-4 text-ink-primary"
                  dangerouslySetInnerHTML={{ __html: renderedHtml }}
                />
              ) : (
                <textarea
                  rows={10}
                  value={bodyMd}
                  onChange={(e) => setBodyMd(e.target.value)}
                  className="mt-2 w-full rounded-md border border-hairline bg-canvas p-3 font-mono text-xs leading-relaxed focus:border-accent-stamp focus:outline-none"
                />
              )}
            </div>
          </div>
        </section>

        {/* Right Pane (30%): Chronological Revision Log */}
        <aside className="lg:col-span-3">
          <div className="rounded-lg border border-hairline bg-surface">
            <div className="flex items-center gap-2 border-b border-hairline bg-canvas/60 px-4 py-3">
              <History className="h-4 w-4 text-accent-mcp" />
              <h2 className="boarding-mono text-xs font-semibold text-ink-primary">
                Revision Log ({revisions.length})
              </h2>
            </div>
            <ul className="divide-y divide-hairline">
              {revisions.map((rev, index) => {
                const isMcp = rev.editor_source === "mcp_claude";
                return (
                  <li key={rev.id} className="space-y-1.5 px-4 py-3">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`boarding-mono rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                          isMcp
                            ? "bg-accent-mcp text-white"
                            : "border border-hairline bg-canvas text-ink-muted"
                        }`}
                      >
                        {isMcp ? "Claude via MCP" : "Web UI"}
                      </span>
                      <span className="boarding-mono text-[10px] text-ink-muted">
                        #{revisions.length - index} ·{" "}
                        {formatTimestamp(rev.created_at)}
                      </span>
                    </div>
                    <p className="text-xs text-ink-primary">
                      {rev.change_summary}
                    </p>
                  </li>
                );
              })}
            </ul>
          </div>
        </aside>
      </main>
    </div>
  );
}
