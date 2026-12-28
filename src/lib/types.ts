export type BriefStatus = "draft" | "needs_review" | "verified";
export type EditorSource = "mcp_claude" | "web_ui";

export interface Brief {
  id: string;
  workspace_slug: string;
  title: string;
  origin_city: string;
  destination_city: string;
  transit_hub: string | null;
  passport_note: string;
  buffer_minutes: number;
  status: BriefStatus;
  body_md: string;
  created_at: string;
  updated_at: string;
  last_editor_source?: EditorSource;
  revision_count?: number;
}

export interface BriefRevision {
  id: string;
  brief_id: string;
  editor_source: EditorSource;
  change_summary: string;
  snapshot_md: string;
  created_at: string;
}
