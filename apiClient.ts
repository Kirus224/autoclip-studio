/* ─────────────────────────────────────────────
   AutoClip Studio — API Client
   ───────────────────────────────────────────── */
import axios, { AxiosError } from 'axios';
import type {
  AnalyticsOverview,
  ApiError,
  Clip,
  ClipMetric,
  ClipPatch,
  Ingest,
  IngestCreate,
  Job,
  JobCreate,
  PaginatedResponse,
  PipelineSettings,
  Post,
  PublishPlatform,
  PublishRequest,
  PublishingAccount,
  PublishingAccountCreate,
  Source,
  SourceCreate,
  SourcePlatform,
  SourceUpdate,
  TrendingResponse,
} from './types';

export type SortDir = 'asc' | 'desc';
export type SortParam = `${string}:${SortDir}` | string;

export interface PaginationParams {
  page?: number;
  page_size?: number;
  sort?: SortParam;
}

export interface ListSourcesParams extends PaginationParams {
  active?: boolean;
  platform?: SourcePlatform;
  q?: string;
}

export interface ListIngestsParams extends PaginationParams {
  source_id?: string;
  status?: Ingest['status'];
}

export interface ListClipsParams extends PaginationParams {
  source_id?: string;
  ingest_id?: string;
  status?: Clip['status'];
  min_score?: number;
  max_score?: number;
  min_duration_sec?: number;
  max_duration_sec?: number;
  q?: string;
}

export interface ListJobsParams extends PaginationParams {
  status?: Job['status'];
  type?: Job['type'];
}

export interface ListPostsParams extends PaginationParams {
  platform?: PublishPlatform;
  status?: Post['status'];
}

export interface AnalyticsOverviewParams {
  range?: '7d' | '30d' | '90d';
}

export interface AnalyticsClipsParams extends PaginationParams {
  platform?: PublishPlatform;
}

export const getApiError = (err: unknown): ApiError | null => {
  const axiosErr = err as AxiosError;
  const data = axiosErr?.response?.data as any;
  if (data && typeof data === 'object' && typeof data.code === 'string' && typeof data.message === 'string') {
    return data as ApiError;
  }
  return null;
};

export const isNetworkError = (err: unknown): boolean => {
  const axiosErr = err as AxiosError;
  return axiosErr?.code === 'ERR_NETWORK' || (!axiosErr?.response && !!axiosErr?.message);
};

const env = (import.meta as any).env || {};
const BASE_URL = env.VITE_API_BASE_URL || 'http://localhost:8080';

/** Convert a relative media path (e.g. /media/clips/xxx.mp4) to an absolute URL */
export const mediaUrl = (relativePath?: string | null): string | undefined => {
  if (!relativePath) return undefined;
  if (relativePath.startsWith('http')) return relativePath;
  return BASE_URL + relativePath;
};

export const apiClient = axios.create({
  baseURL: BASE_URL,
  headers: { 'Content-Type': 'application/json' },
});

// ─── API ───
export const api = {
  health: {
    check: async (): Promise<{ ok: boolean; tools: Record<string, boolean> }> =>
      (await apiClient.get('/health')).data,
  },

  trending: {
    get: async (geo = 'BR'): Promise<TrendingResponse> =>
      (await apiClient.get('/trending', { params: { geo } })).data,
    youtube: async (geo = 'BR'): Promise<any> =>
      (await apiClient.get('/trending/youtube', { params: { geo } })).data,
    topics: async (): Promise<any> =>
      (await apiClient.get('/trending/topics')).data,
    all: async (geo = 'BR'): Promise<any> =>
      (await apiClient.get('/trending/all', { params: { geo } })).data,
    streamerClips: async (username: string): Promise<{ username: string; clips: any[] }> =>
      (await apiClient.get(`/trending/streamer/${encodeURIComponent(username)}/clips`)).data,
  },

  sources: {
    list: async (params: ListSourcesParams): Promise<PaginatedResponse<Source>> =>
      (await apiClient.get('/sources', { params })).data,
    create: async (data: SourceCreate): Promise<Source> =>
      (await apiClient.post('/sources', data)).data,
    get: async (id: string): Promise<Source> =>
      (await apiClient.get(`/sources/${id}`)).data,
    update: async (id: string, data: SourceUpdate): Promise<Source> =>
      (await apiClient.put(`/sources/${id}`, data)).data,
    delete: async (id: string): Promise<void> => {
      await apiClient.delete(`/sources/${id}`);
    },
  },

  ingests: {
    list: async (params: ListIngestsParams): Promise<PaginatedResponse<Ingest>> =>
      (await apiClient.get('/ingests', { params })).data,
    get: async (id: string): Promise<Ingest> =>
      (await apiClient.get(`/ingests/${id}`)).data,
    create: async (data: IngestCreate): Promise<Ingest> =>
      (await apiClient.post('/ingests', data)).data,
  },

  clips: {
    list: async (params: ListClipsParams): Promise<PaginatedResponse<Clip>> =>
      (await apiClient.get('/clips', { params })).data,
    get: async (id: string): Promise<Clip> =>
      (await apiClient.get(`/clips/${id}`)).data,
    patch: async (id: string, data: ClipPatch): Promise<Clip> =>
      (await apiClient.patch(`/clips/${id}`, data)).data,
    rerender: async (id: string): Promise<Job> =>
      (await apiClient.post(`/clips/${id}/actions/rerender`)).data,
    recaptions: async (id: string): Promise<Job> =>
      (await apiClient.post(`/clips/${id}/actions/recaptions`)).data,
  },

  jobs: {
    list: async (params: ListJobsParams): Promise<PaginatedResponse<Job>> =>
      (await apiClient.get('/jobs', { params })).data,
    get: async (id: string): Promise<Job> =>
      (await apiClient.get(`/jobs/${id}`)).data,
    create: async (data: JobCreate): Promise<Job> =>
      (await apiClient.post('/jobs', data)).data,
  },

  publishing: {
    accounts: async (): Promise<PublishingAccount[]> =>
      (await apiClient.get('/publishing/accounts')).data,
    createAccount: async (data: PublishingAccountCreate): Promise<PublishingAccount> =>
      (await apiClient.post('/publishing/accounts', data)).data,
    deleteAccount: async (id: string): Promise<void> => {
      await apiClient.delete(`/publishing/accounts/${id}`);
    },
    publish: async (data: PublishRequest): Promise<Job> =>
      (await apiClient.post('/publishing/publish', data)).data,
    posts: async (params: ListPostsParams): Promise<PaginatedResponse<Post>> =>
      (await apiClient.get('/posts', { params })).data,
  },

  analytics: {
    overview: async (params: AnalyticsOverviewParams): Promise<AnalyticsOverview> =>
      (await apiClient.get('/analytics/overview', { params })).data,
    clips: async (params: AnalyticsClipsParams): Promise<PaginatedResponse<ClipMetric>> =>
      (await apiClient.get('/analytics/clips', { params })).data,
  },

  settings: {
    get: async (): Promise<PipelineSettings> =>
      (await apiClient.get('/settings')).data,
    update: async (data: Partial<PipelineSettings>): Promise<PipelineSettings> =>
      (await apiClient.put('/settings', data)).data,
  },

  pipeline: {
    /** Trigger the full automatic pipeline for a source */
    runFull: async (sourceId: string): Promise<Job> =>
      (await apiClient.post('/pipeline/run', { source_id: sourceId })).data,
    /** Trigger the pipeline from a specific platform clip URL (ex: a Twitch clip) */
    runClip: async (payload: {
      streamer_username: string;
      streamer_displayName?: string;
      clip_url: string;
      clip_title?: string;
      clip_id?: string;
      game?: string;
    }): Promise<{ source: Source; ingest: Ingest; job: Job }> =>
      (await apiClient.post('/pipeline/clip', payload)).data,
    /** Get pipeline status overview */
    status: async (): Promise<{
      active_jobs: number;
      queued_jobs: number;
      tools: Record<string, boolean>;
      auto_pipeline: boolean;
    }> => (await apiClient.get('/pipeline/status')).data,
  },
};
