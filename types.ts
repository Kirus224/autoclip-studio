/* ─────────────────────────────────────────────
   AutoClip Studio — Type Definitions
   Fully-automated short-form video pipeline
   ───────────────────────────────────────────── */

export interface ApiError {
  code: string;
  message: string;
  details?: Record<string, unknown>;
}

export interface Pagination {
  page: number;
  page_size: number;
  total: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: Pagination;
}

/* ── Source: canal/stream monitorado ── */

export type SourcePlatform = 'youtube' | 'twitch' | 'kick' | 'other';

export interface Source {
  id: string;
  name: string;
  platform: SourcePlatform;
  platform_id: string;       // YouTube channel ID, Twitch username, etc.
  language: string;
  active: boolean;
  auto_ingest: boolean;      // Auto-detect new VODs and create ingests
  tags?: string[];
  notes?: string;
  last_checked_at?: string;
  created_at: string;
  updated_at: string;
}

export interface SourceCreate {
  name: string;
  platform: SourcePlatform;
  platform_id: string;
  language?: string;
  active?: boolean;
  auto_ingest?: boolean;
  tags?: string[];
  notes?: string;
}

export type SourceUpdate = Partial<SourceCreate>;

/* ── Ingest: video bruto baixado ── */

export type IngestStatus = 'queued' | 'downloading' | 'processing' | 'done' | 'failed';

export interface Ingest {
  id: string;
  source_id: string;
  status: IngestStatus;
  video_url: string;           // URL original (YouTube, Twitch VOD, etc.)
  video_title?: string;
  video_duration_sec?: number;
  local_path?: string;         // Caminho do video baixado no servidor
  thumbnail_url?: string;
  started_at?: string;
  ended_at?: string;
  clips_generated?: number;
  logs?: LogEntry[];
  created_at: string;
}

export interface IngestCreate {
  source_id: string;
  video_url: string;
  video_title?: string;
}

/* ── Clip: short gerado ── */

export type ClipStatus = 'candidate' | 'approved' | 'rejected' | 'rendering' | 'rendered' | 'publishing' | 'published' | 'failed';

export interface ScoreFactor {
  key: string;
  label: string;
  weight: number;
  value: number;
  contribution: number;
}

export interface ScoreBreakdown {
  total: number;
  factors: ScoreFactor[];
  trend_match?: string[];       // Matched trending topics
}

export interface Clip {
  id: string;
  source_id: string;
  ingest_id: string;
  status: ClipStatus;
  // Timing
  start_sec: number;
  end_sec: number;
  duration_sec: number;
  // Content
  title: string;
  description: string;
  hashtags: string[];
  language: string;
  // Scoring (0–1)
  score: number;
  score_breakdown?: ScoreBreakdown;
  viral_rank?: number;           // Position in viral ranking (1 = best)
  // Media
  video_url?: string;            // Rendered short video
  thumb_url?: string;
  transcript?: string;           // Full text transcript
  captions_srt?: string;         // SRT subtitles
  // Template
  template: ClipTemplate;
  created_at: string;
  updated_at: string;
}

export type ClipTemplate = 'vertical_crop' | 'facecam_game' | 'face_only' | 'gameplay_only' | 'podcast';

export interface ClipPatch {
  status?: ClipStatus;
  title?: string;
  description?: string;
  hashtags?: string[];
  template?: ClipTemplate;
}

/* ── Job: tarefa no pipeline ── */

export type JobType =
  | 'download'         // Download video from URL (yt-dlp)
  | 'detect_moments'   // Detect interesting moments
  | 'transcribe'       // Generate transcript + SRT (Whisper)
  | 'generate_clips'   // Cut clips from source video
  | 'render'           // Render final short (9:16, captions, template)
  | 'score'            // Score/rank clips by viral potential
  | 'publish'          // Upload to YouTube/TikTok
  | 'full_pipeline';   // Run everything end-to-end automatically

export type JobStatus = 'queued' | 'running' | 'done' | 'failed';

export interface Job {
  id: string;
  type: JobType;
  status: JobStatus;
  progress?: number;     // 0–100
  params?: Record<string, unknown>;
  result?: Record<string, unknown>;
  logs?: LogEntry[];
  created_at: string;
  updated_at: string;
}

export interface JobCreate {
  type: JobType;
  params?: Record<string, unknown>;
}

export interface LogEntry {
  ts: string;
  level: 'info' | 'warn' | 'error';
  message: string;
  meta?: unknown;
}

/* ── Publishing ── */

export type PublishPlatform = 'youtube_shorts' | 'tiktok';

export type AccountStatus = 'connected' | 'expired' | 'disconnected' | 'error';

export interface PublishingAccount {
  id: string;
  platform: PublishPlatform;
  display_name: string;
  username?: string;
  status: AccountStatus;
  // OAuth tokens (stored server-side, never sent to client)
  has_token: boolean;
  token_expires_at?: string;
  created_at: string;
  updated_at: string;
}

export interface PublishingAccountCreate {
  platform: PublishPlatform;
  display_name: string;
  username?: string;
}

export interface PublishRequest {
  clip_ids: string[];
  platforms: PublishPlatform[];
  account_ids: string[];
  schedule_mode: 'now' | 'optimal' | 'custom';
  scheduled_for?: string;       // ISO date for custom mode
  first_comment?: string;       // Auto-comment after posting
}

export interface Post {
  id: string;
  platform: PublishPlatform;
  account_id: string;
  clip_id: string;
  status: 'queued' | 'uploading' | 'published' | 'scheduled' | 'failed';
  external_url?: string;
  external_id?: string;
  title: string;
  description: string;
  hashtags: string[];
  first_comment?: string;
  scheduled_for?: string;
  published_at?: string;
  error?: string;
  created_at: string;
}

/* ── Trending ── */

export interface TrendingItem {
  rank: number;
  title: string;
  traffic: string | null;
  description: string | null;
  link: string | null;
  pub_date: string | null;
  news_title: string | null;
  news_url: string | null;
  thumbnail_url?: string | null;
}

export interface TrendingResponse {
  geo: string;
  updated_at: string;
  items: TrendingItem[];
}

/* ── Analytics ── */

export interface AnalyticsOverview {
  range: string;
  totals: {
    views: number;
    shares: number;
    likes: number;
    comments: number;
    clips_generated: number;
    clips_published: number;
  };
  timeseries: {
    date: string;
    views: number;
    retention: number;
  }[];
  top_clips: {
    clip_id: string;
    title: string;
    platform: PublishPlatform;
    views: number;
    engagement_rate: number;
  }[];
}

export interface ClipMetric {
  clip_id: string;
  platform: PublishPlatform;
  views_1h?: number;
  views_24h?: number;
  views_7d?: number;
  retention?: number;
  ctr?: number;
  likes?: number;
  shares?: number;
  comments?: number;
  published_at?: string;
}

/* ── Settings (server-side config) ── */

export interface PipelineSettings {
  // Auto-pipeline
  auto_pipeline_enabled: boolean;
  auto_approve_min_score: number;   // 0–1, clips above this are auto-approved
  auto_publish_enabled: boolean;
  // Clip generation
  target_duration_sec: number;       // Ideal short duration (30–60s)
  max_clips_per_ingest: number;
  min_clip_score: number;            // Minimum score to keep a clip
  // Captions
  captions_enabled: boolean;
  captions_style: {
    font_size: number;
    position: 'bottom' | 'middle' | 'top';
    box_highlight: boolean;
    shadow: boolean;
  };
  // Publishing
  publish_platforms: PublishPlatform[];
  optimal_hours: number[];           // UTC hours considered optimal for posting
  min_post_interval_min: number;     // Min minutes between posts on same platform
  max_posts_per_day: number;
  first_comment_template?: string;   // Template for auto first-comment
  // Source monitoring
  source_check_interval_min: number; // How often to check sources for new content
}

