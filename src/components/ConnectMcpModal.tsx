"use client";

import { useState } from "react";
import { Check, Copy, Terminal, X } from "lucide-react";

interface ConnectMcpModalProps {
  open: boolean;
  onClose: () => void;
}

const SAMPLE_PROMPTS = [
  {
    label: "Create a new pre-departure brief",
    prompt:
      "Use ClearToFly MCP create_brief to draft a pre-departure brief for BOM → SIN → SYD (origin: BOM (Mumbai), destination: SYD (Sydney), transit_hub: SIN (Singapore Changi), buffer_minutes: 150, status: needs_review) with Australian ETA/eVisitor notes and Changi terminal transfer checklist.",
  },
  {
    label: "List & publish a verified brief",
    prompt:
      "Use ClearToFly MCP list_briefs to find drafts, then call publish_brief on the most recent brief so it goes live as verified.",
  },
];

export function ConnectMcpModal({ open, onClose }: ConnectMcpModalProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  if (!open) return null;

  const origin =
    typeof window !== "undefined"
      ? window.location.origin
      : "https://your-app.vercel.app";
  const mcpUrl = `${origin}/api/mcp`;

  const configSnippet = JSON.stringify(
    {
      mcpServers: {
        cleartofly: {
          type: "http",
          url: mcpUrl,
          headers: {
            Authorization: "Bearer <YOUR_MCP_SHARED_TOKEN>",
          },
        },
      },
    },
    null,
    2
  );

  const copyText = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-primary/40 p-4">
      <div className="w-full max-w-2xl rounded-lg border border-hairline bg-surface p-6">
        <div className="flex items-start justify-between border-b border-hairline pb-4">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-accent-mcp text-white">
              <Terminal className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-ink-primary">
                Connect Claude via MCP
              </h2>
              <p className="text-xs text-ink-muted">
                Claude does the research &amp; drafting. ClearToFly stores,
                versions, and serves the live brief.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-md p-1.5 text-ink-muted hover:bg-canvas hover:text-ink-primary"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-4 text-sm">
          <div>
            <label className="boarding-mono block text-[11px] font-semibold text-ink-muted">
              1. MCP Endpoint URL
            </label>
            <div className="mt-1.5 flex items-center gap-2">
              <code className="flex-1 rounded-md border border-hairline bg-canvas px-3 py-2 font-mono text-xs text-ink-primary">
                {mcpUrl}
              </code>
              <button
                onClick={() => copyText("url", mcpUrl)}
                className="inline-flex items-center gap-1.5 rounded-md border border-hairline bg-surface px-3 py-2 text-xs font-medium text-ink-primary hover:bg-canvas"
              >
                {copiedKey === "url" ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-status-verified-fg" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy
                  </>
                )}
              </button>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label className="boarding-mono text-[11px] font-semibold text-ink-muted">
                2. Claude Desktop / MCP Client Config
              </label>
              <button
                onClick={() => copyText("config", configSnippet)}
                className="inline-flex items-center gap-1 text-xs font-medium text-accent-mcp hover:underline"
              >
                {copiedKey === "config" ? "Copied JSON" : "Copy JSON"}
              </button>
            </div>
            <pre className="mt-1.5 overflow-x-auto rounded-md border border-hairline bg-canvas p-3 font-mono text-xs text-ink-primary">
              {configSnippet}
            </pre>
            <p className="mt-1 text-xs text-ink-muted">
              Replace <code className="font-mono">&lt;YOUR_MCP_SHARED_TOKEN&gt;</code>{" "}
              with your <code className="font-mono">MCP_SHARED_TOKEN</code> env
              var. Requests without a matching Bearer token return{" "}
              <code className="font-mono">401 Unauthorized</code>.
            </p>
          </div>

          <div>
            <label className="boarding-mono block text-[11px] font-semibold text-ink-muted">
              3. Sample Prompts to Test in Claude
            </label>
            <div className="mt-2 space-y-2">
              {SAMPLE_PROMPTS.map((item, idx) => (
                <div
                  key={item.label}
                  className="rounded-md border border-hairline bg-canvas p-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-ink-primary">
                      {item.label}
                    </span>
                    <button
                      onClick={() => copyText(`prompt-${idx}`, item.prompt)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-accent-stamp hover:underline"
                    >
                      {copiedKey === `prompt-${idx}` ? (
                        <>
                          <Check className="h-3 w-3" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          Copy prompt
                        </>
                      )}
                    </button>
                  </div>
                  <p className="mt-1 font-mono text-xs text-ink-muted">
                    {item.prompt}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
