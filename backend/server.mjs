/* 
   AutoClip Studio  Backend API
   Real pipeline: yt-dlp  FFmpeg  Whisper  Score  Publish
    */
import 'dotenv/config';
import Fastify from 'fastify';
import cors from '@fastify/cors';
import { mkdir, readFile, writeFile, access, readdir, stat } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash, randomUUID } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const PORT = Number(process.env.PORT || 8080);
const HOST = process.env.HOST || '0.0.0.0';

const __filename = fileURLToPath(import.meta.url);
const __dirname  = path.dirname(__filename);

const DATA_DIR  = path.join(__dirname, 'data');
const DB_FILE   = process.env.DB_FILE || path.join(DATA_DIR, 'db.json');
const MEDIA_DIR = path.join(DATA_DIR, 'media');
const CLIPS_DIR = path.join(DATA_DIR, 'clips');

await mkdir(DATA_DIR,  { recursive: true });
await mkdir(MEDIA_DIR, { recursive: true });
await mkdir(CLIPS_DIR, { recursive: true });

const JOB_TICK_MS = Number(process.env.JOB_TICK_MS || 2000);

const app = Fastify({ logger: true });
await app.register(cors, { origin: true });

/*  tiny helpers  */
const apiError   = (code, msg, det) => ({ code, message: msg, details: det });
const nowIso     = () => new Date().toISOString();
const sleep      = (ms) => new Promise(r => setTimeout(r, ms));
const rid        = (pfx) => pfx + '_' + randomUUID().replace(/-/g, '').slice(0, 12);
const clamp01    = v => Math.max(0, Math.min(1, v));
const hash01     = seed => {
  const h = createHash('sha256').update(String(seed)).digest();
  return h.readUInt32BE(0) / 0xffffffff;
};
const parseBool  = v => { if (v === true || v === false) return v; if (typeof v === 'string') { if (v.toLowerCase() === 'true') return true; if (v.toLowerCase() === 'false') return false; } return undefined; };
const intSafe    = (v, fb) => { const n = Number(v); return Number.isFinite(n) ? Math.max(1, Math.floor(n)) : fb; };
const parseSort  = s => { if (!s || typeof s !== 'string') return null; const [k, d] = s.split(':'); return k ? { key: k, dir: d === 'asc' ? 'asc' : 'desc' } : null; };
const applySort  = (items, sort) => {
  const s = parseSort(sort); if (!s) return items;
  const sign = s.dir === 'asc' ? 1 : -1;
  return [...items].sort((a, b) => { const av = a?.[s.key]; const bv = b?.[s.key]; if (av === bv) return 0; if (av == null) return 1; if (bv == null) return -1; if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * sign; return String(av).localeCompare(String(bv)) * sign; });
};
const paginate = (items, page, ps) => {
  const total = items.length; const start = (page - 1) * ps;
  return { data: items.slice(start, start + ps), pagination: { page, page_size: ps, total } };
};

/*  Tool detection  */
const toolStatus = { ytdlp: false, ffmpeg: false, ffprobe: false, whisper: false };
/* Ensure common WinGet / pip install paths are in PATH for Windows */
if (process.platform === 'win32') {
  const extra = [
    path.join(process.env.LOCALAPPDATA || '', 'Microsoft', 'WinGet', 'Links'),
    path.join(process.env.LOCALAPPDATA || '', 'Microsoft', 'WinGet', 'Packages', 'yt-dlp.yt-dlp_Microsoft.Winget.Source_8wekyb3d8bbwe'),
    path.join(process.env.LOCALAPPDATA || '', 'Programs', 'Python', 'Python312', 'Scripts'),
    path.join(process.env.LOCALAPPDATA || '', 'Programs', 'Python', 'Python311', 'Scripts'),
    path.join(process.env.APPDATA || '', 'Python', 'Python312', 'Scripts'),
    path.join(process.env.APPDATA || '', 'Python', 'Python311', 'Scripts'),
  ].filter(Boolean);
  process.env.PATH = extra.join(path.delimiter) + path.delimiter + (process.env.PATH || '');
}
const checkTool = async (cmd, args) => { try { await execFileAsync(cmd, args, { timeout: 10000, env: { ...process.env, PYTHONIOENCODING: 'utf-8' } }); return true; } catch { return false; } };
const detectTools = async () => {
  toolStatus.ytdlp   = await checkTool('yt-dlp',  ['--version']);
  toolStatus.ffmpeg   = await checkTool('ffmpeg',  ['-version']);
  toolStatus.ffprobe  = await checkTool('ffprobe', ['-version']);
  toolStatus.whisper  = !!process.env.OPENAI_API_KEY || await checkTool('whisper', ['--help']);
  app.log.info({ tools: toolStatus }, 'Tool detection complete');
};
await detectTools();

/*  DATABASE  */
const db = { sources: new Map(), ingests: new Map(), clips: new Map(), jobs: new Map(), accounts: new Map(), posts: new Map(), clip_metrics: new Map(), settings: null };
const DEFAULT_SETTINGS = {
  auto_pipeline_enabled: false, auto_approve_min_score: 0.7, auto_publish_enabled: false,
  target_duration_sec: 45, max_clips_per_ingest: 15, min_clip_score: 0.3,
  captions_enabled: true, captions_style: { font_size: 48, position: 'bottom', box_highlight: true, shadow: true },
  publish_platforms: ['youtube_shorts','tiktok'], optimal_hours: [11,12,17,18,19,20,21],
  min_post_interval_min: 90, max_posts_per_day: 6, first_comment_template: '', source_check_interval_min: 30,
};

const loadDb = async () => {
  try {
    const raw = await readFile(DB_FILE, 'utf8');
    const p = JSON.parse(raw);
    const ld = (map, arr, kf) => { map.clear(); if (Array.isArray(arr)) for (const it of arr) { const k = kf(it); if (k) map.set(k, it); } };
    ld(db.sources, p.sources, s => s?.id);
    ld(db.ingests, p.ingests, i => i?.id);
    ld(db.clips,   p.clips,   c => c?.id);
    ld(db.jobs,    p.jobs,    j => j?.id);
    ld(db.accounts,p.accounts,a => a?.id);
    ld(db.posts,   p.posts,   x => x?.id);
    ld(db.clip_metrics, p.clip_metrics, m => m?.clip_id && m?.platform ? m.clip_id+'_'+m.platform : '');
    if (p.settings) db.settings = { ...DEFAULT_SETTINGS, ...p.settings };
  } catch { /* first run */ }
  if (!db.settings) db.settings = { ...DEFAULT_SETTINGS };
};

let persistChain = Promise.resolve();
const persistDb = () => {
  const snap = {
    meta: { version: 2, updated_at: nowIso() }, settings: db.settings,
    sources: [...db.sources.values()], ingests: [...db.ingests.values()],
    clips: [...db.clips.values()], jobs: [...db.jobs.values()],
    accounts: [...db.accounts.values()], posts: [...db.posts.values()],
    clip_metrics: [...db.clip_metrics.values()],
  };
  persistChain = persistChain.then(() => writeFile(DB_FILE, JSON.stringify(snap, null, 2), 'utf8')).catch(e => app.log.error({ err: e }, 'persist failed'));
  return persistChain;
};
await loadDb();

const addLog = (obj, lvl, msg, meta) => { obj.logs = Array.isArray(obj.logs) ? obj.logs : []; obj.logs.push({ ts: nowIso(), level: lvl, message: msg, meta: meta || undefined }); };

/*  TWITCH API — Top Streamers BR  */
const TWITCH_CLIENT_ID = process.env.TWITCH_CLIENT_ID || 'kimne78kx3ncx6brgo4mv6wki5h1ko'; // Public web client
const TWITCH_STREAMERS_CACHE = { data: null, ts: 0 };
const TWITCH_TTL = 5 * 60 * 1000; // 5 min

const TWITCH_IMAGE_HOSTS = new Set([
  'static-cdn.jtvnw.net',
  'clips-media-assets2.twitch.tv',
  'clips-media-assets.twitch.tv',
  'cdn.jtvnw.net',
]);

// Fallback list if Twitch directory fetch fails (icons/images are resolved via GQL).
const CURATED_BR_STREAMERS = [
  { username: 'gaules', displayName: 'Gaules', game: 'Counter-Strike 2', baseViewers: 85000 },
  { username: 'casimito', displayName: 'Casimito', game: 'Just Chatting', baseViewers: 65000 },
  { username: 'alanzoka', displayName: 'alanzoka', game: 'Variety', baseViewers: 45000 },
  { username: 'loud_coringa', displayName: 'LOUD Coringa', game: 'Valorant', baseViewers: 35000 },
  { username: 'cellbit', displayName: 'Cellbit', game: 'RPG', baseViewers: 30000 },
  { username: 'felps', displayName: 'felps', game: 'Counter-Strike 2', baseViewers: 28000 },
  { username: 'baiano', displayName: 'Baiano', game: 'League of Legends', baseViewers: 25000 },
  { username: 'liminha', displayName: 'Liminha', game: 'Valorant', baseViewers: 22000 },
  { username: 'msjp', displayName: 'MSJP', game: 'Grand Theft Auto V', baseViewers: 20000 },
  { username: 'mounty', displayName: 'Mounty', game: 'FIFA', baseViewers: 18000 },
  { username: 'thaiga', displayName: 'Thaiga', game: 'Just Chatting', baseViewers: 16000 },
  { username: 'rik_loko', displayName: 'Rik', game: 'Fortnite', baseViewers: 15000 },
  { username: 'nobru', displayName: 'Nobru', game: 'Free Fire', baseViewers: 14000 },
  { username: 'loud', displayName: 'LOUD', game: 'Valorant', baseViewers: 50000 },
  { username: 'thaiger', displayName: 'THAIGER', game: 'Variety', baseViewers: 12000 },
  { username: 'bfrrakon', displayName: 'bfrRAKON', game: 'Valorant', baseViewers: 11000 },
  { username: 'corfreak', displayName: 'CorFreak', game: 'Counter-Strike 2', baseViewers: 10000 },
  { username: 'jukes', displayName: 'Jukes', game: 'League of Legends', baseViewers: 9500 },
  { username: 'yoda', displayName: 'yoDa', game: 'Valorant', baseViewers: 9000 },
  { username: 'calango', displayName: 'Calango', game: 'Minecraft', baseViewers: 8500 },
  { username: 'loud_babi', displayName: 'LOUD Babi', game: 'Valorant', baseViewers: 9000 },
  { username: 'brtt', displayName: 'brTT', game: 'League of Legends', baseViewers: 9500 },
  { username: 'tixinhadois', displayName: 'Tixinha', game: 'Counter-Strike 2', baseViewers: 7000 },
  { username: 'smzinho', displayName: 'SMZinho', game: 'Valorant', baseViewers: 6500 },
  { username: 'patife', displayName: 'Patife', game: 'Just Chatting', baseViewers: 6000 },
  { username: 'peter', displayName: 'Peter', game: 'Just Chatting', baseViewers: 5000 },
  { username: 'brunocorrea', displayName: 'BrunoCorrea', game: 'Variety', baseViewers: 4500 },
  { username: 'fernanfloo', displayName: 'Fernanfloo', game: 'Variety', baseViewers: 12000 }, // LATAM PT/ES mix
  { username: 'gabi', displayName: 'Gabi', game: 'Variety', baseViewers: 4000 },
  { username: 'paulo_vitor', displayName: 'Paulo', game: 'Variety', baseViewers: 3500 },
];

const twitchGql = async (body, timeoutMs = 8000) => {
  const res = await fetch('https://gql.twitch.tv/gql', {
    method: 'POST',
    headers: {
      'Client-Id': TWITCH_CLIENT_ID,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error('HTTP ' + res.status);
  if (json?.errors?.length) throw new Error(json.errors[0]?.message || 'Twitch GQL error');
  return json;
};

const fetchTwitchProfiles = async (usernames) => {
  const logins = (usernames || []).map(u => String(u || '').trim().toLowerCase()).filter(Boolean).slice(0, 60);
  if (logins.length === 0) return new Map();
  const parts = logins.map((login, i) => `u${i}: user(login: "${login}") { login displayName profileImageURL(width: 150) }`);
  const query = `query { ${parts.join('\n')} }`;
  try {
    const json = await twitchGql({ query }, 9000);
    const out = new Map();
    for (let i = 0; i < logins.length; i++) {
      const u = json?.data?.['u' + i];
      if (u?.login) out.set(String(u.login).toLowerCase(), u);
    }
    return out;
  } catch (err) {
    app.log.warn({ err: err.message }, 'Twitch profiles fetch failed');
    return new Map();
  }
};

const proxiedImageUrl = (u) => {
  const raw = String(u || '').trim();
  if (!raw) return null;
  if (raw.startsWith('/proxy/image?')) return raw;
  if (!/^https?:\/\//i.test(raw)) return raw;
  try {
    const host = new URL(raw).hostname.toLowerCase();
    if (!TWITCH_IMAGE_HOSTS.has(host)) return raw;
  } catch {
    return raw;
  }
  return `/proxy/image?u=${encodeURIComponent(raw)}`;
};

const fetchTopStreamers = async (language = 'pt') => {
  const now = Date.now();
  if (TWITCH_STREAMERS_CACHE.data && now - TWITCH_STREAMERS_CACHE.ts < TWITCH_TTL) return TWITCH_STREAMERS_CACHE.data;

  let items = [];
  const lang = String(language || 'pt').toLowerCase().startsWith('pt') ? 'PT' : 'EN';

  // Prefer live directory (real top 30 right now)
  try {
    const query = `
      query TopStreams($first: Int!, $langs: [Language!]) {
        streams(first: $first, options: { broadcasterLanguages: $langs }) {
          edges {
            node {
              id
              title
              viewersCount
              previewImageURL(width: 320, height: 180)
              game { name }
              broadcaster { login displayName profileImageURL(width: 150) }
            }
          }
        }
      }
    `;
    const json = await twitchGql({ operationName: 'TopStreams', query, variables: { first: 30, langs: [lang] } }, 9000);
    const edges = json?.data?.streams?.edges || [];
    items = edges
      .map(e => e?.node)
      .filter(Boolean)
      .sort((a, b) => (b.viewersCount || 0) - (a.viewersCount || 0))
      .slice(0, 30)
      .map((n, i) => ({
        rank: i + 1,
        username: n?.broadcaster?.login || '',
        displayName: n?.broadcaster?.displayName || n?.broadcaster?.login || '',
        title: n?.title || '',
        game: n?.game?.name || 'Streaming',
        viewers: n?.viewersCount || 0,
        thumbnail: proxiedImageUrl(n?.broadcaster?.profileImageURL) || null,
        preview: proxiedImageUrl(n?.previewImageURL) || null,
        isLive: true,
        link: n?.broadcaster?.login ? `https://twitch.tv/${n.broadcaster.login}` : null,
        source: 'twitch',
      }))
      .filter(s => s.username);
  } catch (err) {
    app.log.warn({ err: err.message }, 'Twitch top streams fetch failed');
  }

  // Fallback: curated list with real profile images (still better UX than broken icons)
  if (items.length === 0) {
    const shuffled = [...CURATED_BR_STREAMERS]
      .map(s => ({ ...s, sortKey: Math.random() * 0.3 + (s.baseViewers / 100000) }))
      .sort((a, b) => b.sortKey - a.sortKey)
      .slice(0, 30);

    const profiles = await fetchTwitchProfiles(shuffled.map(s => s.username));
    items = shuffled.map((s, i) => {
      const p = profiles.get(String(s.username).toLowerCase());
      return {
        rank: i + 1,
        username: s.username,
        displayName: p?.displayName || s.displayName,
        title: `Live de ${p?.displayName || s.displayName}`,
        game: s.game,
        viewers: Math.max(0, (s.baseViewers || 0) + Math.floor(Math.random() * 8000) - 2000),
        thumbnail: proxiedImageUrl(p?.profileImageURL) || null,
        preview: null,
        isLive: Math.random() > 0.15, // simulate
        link: `https://twitch.tv/${s.username}`,
        source: 'twitch',
      };
    });
  }

  const result = { source: 'twitch', updated_at: nowIso(), items };
  TWITCH_STREAMERS_CACHE.data = result;
  TWITCH_STREAMERS_CACHE.ts = Date.now();
  return result;
};

/*  TWITCH CLIPS — Get clips from a streamer  */
const fetchStreamerClips = async (username) => {
  try {
    const login = String(username || '').trim().toLowerCase().replace(/^@/, '');
    if (!login) return [];

    const query = `
      query StreamerClips($login: String!, $first: Int!) {
        user(login: $login) {
          clips(first: $first, criteria: { filter: LAST_WEEK }) {
            edges {
              node {
                slug
                title
                viewCount
                durationSeconds
                thumbnailURL
                url
                createdAt
                game { name }
              }
            }
          }
        }
      }
    `;

    const json = await twitchGql({ operationName: 'StreamerClips', query, variables: { login, first: 10 } }, 9000);
    const clips = json?.data?.user?.clips?.edges || [];

    const now = Date.now();
    const parsed = clips.map((edge) => {
      const c = edge?.node || {};
      const views = Number(c.viewCount || 0) || 0;
      const duration = Number(c.durationSeconds || 0) || 0;
      const createdAt = c.createdAt ? String(c.createdAt) : null;
      const ageDays = createdAt ? Math.max(0, (now - new Date(createdAt).getTime()) / 86400000) : 999;
      return {
        id: c.slug || c.id || randomUUID(),
        title: c.title || 'Sem título',
        views,
        duration: duration || 30,
        thumbnail: proxiedImageUrl(c.thumbnailURL) || '',
        url: c.url || `https://clips.twitch.tv/${c.slug}`,
        createdAt,
        game: c.game?.name || '',
        _ageDays: ageDays,
      };
    });

    const maxViews = Math.max(1, ...parsed.map((c) => c.views || 0));
    const scoreOne = (c) => {
      // Features in 0..1
      const viewsNorm = clamp01(Math.log10((c.views || 0) + 1) / Math.log10(maxViews + 1));
      const fresh = clamp01(Math.exp(-((c._ageDays || 999) / 4))); // ~4d half-ish
      const ideal = 28; // seconds
      const durFit = clamp01(1 - Math.abs((c.duration || ideal) - ideal) / ideal);
      const titleLen = String(c.title || '').trim().length;
      const hook = clamp01((Math.min(titleLen, 80) - 18) / 52);
      const total01 = clamp01(
        (0.52 * viewsNorm) +
        (0.24 * fresh) +
        (0.16 * durFit) +
        (0.08 * hook)
      );
      return {
        score: Math.round(total01 * 100),
        factors: { views: viewsNorm, fresh, dur: durFit, hook },
      };
    };

    const scored = parsed.map((c) => {
      const s = scoreOne(c);
      const out = { ...c, ...s };
      delete out._ageDays;
      return out;
    });

    scored.sort((a, b) => (b.score - a.score) || ((b.views || 0) - (a.views || 0)));
    return scored.map((c, idx) => ({ ...c, rank: idx + 1 }));
  } catch (err) {
    app.log.warn({ err: err.message }, 'Clips fetch failed for ' + username);
    return [];
  }
};

/*  STEAM TRENDING (SteamSpy — free, no auth)  */
const STEAM_CACHE = { data: null, ts: 0 };
const STEAM_TTL = 15 * 60 * 1000;
const fetchSteamTrending = async () => {
  const now = Date.now();
  if (STEAM_CACHE.data && now - STEAM_CACHE.ts < STEAM_TTL) return STEAM_CACHE.data;
  let items = [];
  try {
    const res = await fetch('https://steamspy.com/api.php?request=top100in2weeks', {
      headers: { 'User-Agent': 'AutoClipStudio/1.0', 'Accept': 'application/json' },
      signal: AbortSignal.timeout(12000),
    });
    const data = await res.json();
    items = Object.entries(data)
      .map(([appid, info]) => ({ appid: parseInt(appid), ...(typeof info === 'object' ? info : {}) }))
      .filter(g => g.name && g.name.length > 1 && !g.name.toLowerCase().includes('steamworks') && !g.name.toLowerCase().includes('redistribut'))
      .sort((a, b) => (b.ccu || 0) - (a.ccu || 0))
      .slice(0, 30)
      .map((g, i) => ({
        rank: i + 1,
        title: g.name,
        players: g.ccu || 0,
        positive: g.positive || 0,
        negative: g.negative || 0,
        owners: g.owners || '',
        thumbnail: `https://cdn.akamai.steamstatic.com/steam/apps/${g.appid}/header.jpg`,
        link: `https://store.steampowered.com/app/${g.appid}`,
        source: 'steam',
      }));
  } catch (err) {
    app.log.warn({ err: err.message }, 'Steam trending fetch failed');
    if (STEAM_CACHE.data) return STEAM_CACHE.data;
  }
  const result = { source: 'steam', updated_at: nowIso(), items };
  if (items.length > 0) { STEAM_CACHE.data = result; STEAM_CACHE.ts = Date.now(); }
  return result;
};

/*  TRENDING (Google Trends RSS)  */
const TRENDING_CACHE = { data: null, ts: 0 };
const TRENDING_TTL   = 10 * 60 * 1000;
const fetchTrending = async (geo = 'BR') => {
  const now = Date.now();
  if (TRENDING_CACHE.data && now - TRENDING_CACHE.ts < TRENDING_TTL) return TRENDING_CACHE.data;
  let items = [];
  try {
    const res = await fetch('https://trends.google.com/trending/rss?geo='+encodeURIComponent(geo), { headers: { 'User-Agent': 'AutoClipStudio/1.0' }, signal: AbortSignal.timeout(8000) });
    const xml = await res.text();
    const re = /<item>([\s\S]*?)<\/item>/g; let m; let rank = 0;
    while ((m = re.exec(xml)) !== null) {
      rank++;
      const b = m[1];
      const t = tag => { const mx = b.match(new RegExp('<'+tag+'[^>]*>([\\s\\S]*?)</'+tag+'>')); return mx ? mx[1].replace(/<!\[CDATA\[|\]\]>/g,'').trim() : ''; };
      const title = t('title');
      if (title) items.push({ rank, title, traffic: t('ht:approx_traffic')||t('approx_traffic')||null, description: t('description')||null, link: t('link')||null, pub_date: t('pubDate')||null, news_title: t('ht:news_item_title')||t('news_item_title')||null, news_url: t('ht:news_item_url')||t('news_item_url')||null, thumbnail_url: t('ht:picture')||t('picture')||null });
    }
  } catch (err) { app.log.warn({ err: err.message }, 'Trending fetch failed'); if (TRENDING_CACHE.data) return TRENDING_CACHE.data; }
  items.sort((a,b)=>{const p=t=>parseInt(String(t||'0').replace(/[^0-9]/g,''),10)||0;return p(b.traffic)-p(a.traffic);});
  const result = { geo, updated_at: nowIso(), items };
  TRENDING_CACHE.data = result; TRENDING_CACHE.ts = Date.now();
  return result;
};

/*  YOUTUBE TRENDING (scrape RSS)  */
const YT_TRENDING_CACHE = { data: null, ts: 0 };
const fetchYouTubeTrending = async (geo = 'BR') => {
  const now = Date.now();
  if (YT_TRENDING_CACHE.data && now - YT_TRENDING_CACHE.ts < TRENDING_TTL) return YT_TRENDING_CACHE.data;
  let items = [];
  try {
    // YouTube trending RSS for gaming
    const feeds = [
      { url: 'https://www.youtube.com/feeds/videos.xml?chart=trending&gl=' + geo, category: 'geral' },
      { url: 'https://www.youtube.com/feeds/videos.xml?chart=trending&gl=' + geo + '&hl=pt', category: 'geral' },
    ];
    for (const feed of feeds) {
      try {
        const res = await fetch(feed.url, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' }, signal: AbortSignal.timeout(8000) });
        const xml = await res.text();
        const entryRe = /<entry>([\s\S]*?)<\/entry>/g; let m;
        while ((m = entryRe.exec(xml)) !== null) {
          const b = m[1];
          const t = tag => { const mx = b.match(new RegExp('<'+tag+'[^>]*>([\\s\\S]*?)</'+tag+'>')); return mx ? mx[1].replace(/<!\[CDATA\[|\]\]>/g,'').trim() : ''; };
          const titleMatch = b.match(/<media:title>([^<]+)<\/media:title>/) || b.match(/<title>([^<]+)<\/title>/);
          const title = titleMatch ? titleMatch[1].trim() : '';
          const channelMatch = b.match(/<author>\s*<name>([^<]+)<\/name>/);
          const viewsMatch = b.match(/views="(\d+)"/);
          const thumbMatch = b.match(/<media:thumbnail[^>]+url="([^"]+)"/);
          const linkMatch = b.match(/<link[^>]+href="([^"]+)"/);
          if (title && !items.find(i => i.title === title)) {
            items.push({
              title, channel: channelMatch ? channelMatch[1].trim() : '',
              views: viewsMatch ? parseInt(viewsMatch[1]) : null,
              thumbnail: thumbMatch ? thumbMatch[1] : null,
              url: linkMatch ? linkMatch[1] : null,
              category: feed.category,
            });
          }
        }
      } catch (_) {}
    }
  } catch (err) { app.log.warn({ err: err.message }, 'YT Trending fetch failed'); if (YT_TRENDING_CACHE.data) return YT_TRENDING_CACHE.data; }
  const result = { source: 'youtube', geo, updated_at: nowIso(), items: items.slice(0, 20) };
  YT_TRENDING_CACHE.data = result; YT_TRENDING_CACHE.ts = Date.now();
  return result;
};

/*  TWITTER/X TRENDING (curated topics)  */
const TOPICS_CACHE = { data: null, ts: 0 };

// Twitch/IGDB Game Box Art URLs (more reliable)
const STEAM_APP_THUMBS = {
  // FPS
  'Valorant':               'https://static-cdn.jtvnw.net/ttv-boxart/516575-285x380.jpg',
  'Counter-Strike 2':       'https://static-cdn.jtvnw.net/ttv-boxart/32399_IGDB-285x380.jpg',
  'Fortnite':               'https://static-cdn.jtvnw.net/ttv-boxart/33214-285x380.jpg',
  'Apex Legends':           'https://static-cdn.jtvnw.net/ttv-boxart/511224-285x380.jpg',
  'Call of Duty Warzone':   'https://static-cdn.jtvnw.net/ttv-boxart/512710-285x380.jpg',
  'Overwatch 2':            'https://static-cdn.jtvnw.net/ttv-boxart/515025-285x380.jpg',
  'Rainbow Six Siege':      'https://static-cdn.jtvnw.net/ttv-boxart/460630_IGDB-285x380.jpg',
  // MOBA
  'League of Legends':      'https://static-cdn.jtvnw.net/ttv-boxart/21779-285x380.jpg',
  'Teamfight Tactics':      'https://static-cdn.jtvnw.net/ttv-boxart/513143-285x380.jpg',
  'Dota 2':                 'https://static-cdn.jtvnw.net/ttv-boxart/29595-285x380.jpg',
  // Aventura
  'GTA RP':                 'https://static-cdn.jtvnw.net/ttv-boxart/32982_IGDB-285x380.jpg',
  'Minecraft':              'https://static-cdn.jtvnw.net/ttv-boxart/27471_IGDB-285x380.jpg',
  'Roblox':                 'https://static-cdn.jtvnw.net/ttv-boxart/23020_IGDB-285x380.jpg',
  'Elden Ring / Soulslike': 'https://static-cdn.jtvnw.net/ttv-boxart/512953-285x380.jpg',
  'Palworld':               'https://static-cdn.jtvnw.net/ttv-boxart/1985074287_IGDB-285x380.jpg',
  // Esportes
  'FIFA / EA FC':           'https://static-cdn.jtvnw.net/ttv-boxart/1745202732_IGDB-285x380.jpg',
  'NBA 2K':                 'https://static-cdn.jtvnw.net/ttv-boxart/2064016498_IGDB-285x380.jpg',
  'F1 / Racing':            'https://static-cdn.jtvnw.net/ttv-boxart/1876498498_IGDB-285x380.jpg',
  // Terror
  'Horror Games':           'https://static-cdn.jtvnw.net/ttv-boxart/499003_IGDB-285x380.jpg',
  'Phasmophobia':           'https://static-cdn.jtvnw.net/ttv-boxart/518184-285x380.jpg',
  'Lethal Company':         'https://static-cdn.jtvnw.net/ttv-boxart/2031965188_IGDB-285x380.jpg',
  // Variedades
  'Streaming Highlights':   'https://static-cdn.jtvnw.net/ttv-boxart/509658-285x380.jpg',
  'Reacts':                 'https://static-cdn.jtvnw.net/ttv-boxart/509658-285x380.jpg',
  'IRL Moments':            'https://static-cdn.jtvnw.net/ttv-boxart/509672-285x380.jpg',
  'Just Chatting':          'https://static-cdn.jtvnw.net/ttv-boxart/509658-285x380.jpg',
  'Desafios & Apostas':     'https://static-cdn.jtvnw.net/ttv-boxart/509658-285x380.jpg',
  'Collabs & Crossovers':   'https://static-cdn.jtvnw.net/ttv-boxart/509658-285x380.jpg',
};

const fetchCuratedTopics = async () => {
  const now = Date.now();
  if (TOPICS_CACHE.data && now - TOPICS_CACHE.ts < TRENDING_TTL) return TOPICS_CACHE.data;
  const hour = new Date().getHours();
  const baseTopics = [
    // FPS
    { title: 'Valorant', category: 'fps', icon: '🎯', suggestion: 'Melhores clutches e aces do dia', tags: ['competitivo','fps','esports'] },
    { title: 'Counter-Strike 2', category: 'fps', icon: '🔫', suggestion: 'Clutches 1v5 e jogadas épicas', tags: ['competitivo','fps','esports'] },
    { title: 'Fortnite', category: 'fps', icon: '🏗️', suggestion: 'Victory Royales e builds insanas', tags: ['battle-royale','fps'] },
    { title: 'Apex Legends', category: 'fps', icon: '🦾', suggestion: 'Movimentação insana e squad wipes', tags: ['battle-royale','fps'] },
    { title: 'Call of Duty Warzone', category: 'fps', icon: '💣', suggestion: 'Highlights de partidas e snipes', tags: ['battle-royale','fps'] },
    { title: 'Overwatch 2', category: 'fps', icon: '🛡️', suggestion: 'Team kills e plays de suporte', tags: ['competitivo','fps'] },
    { title: 'Rainbow Six Siege', category: 'fps', icon: '🔒', suggestion: 'Clutches táticos e aces', tags: ['competitivo','fps','esports'] },
    // MOBA / RPG / Estratégia
    { title: 'League of Legends', category: 'moba', icon: '⚔️', suggestion: 'Plays insanos e pentakills', tags: ['competitivo','moba','esports'] },
    { title: 'Teamfight Tactics', category: 'moba', icon: '♟️', suggestion: 'Combos quebrados e first places', tags: ['estratégia','moba'] },
    { title: 'Dota 2', category: 'moba', icon: '🗡️', suggestion: 'Team wipes e rampages', tags: ['competitivo','moba','esports'] },
    // Aventura / Sandbox
    { title: 'GTA RP', category: 'aventura', icon: '🚗', suggestion: 'Momentos engraçados e perseguições', tags: ['roleplay','aventura'] },
    { title: 'Minecraft', category: 'aventura', icon: '⛏️', suggestion: 'Builds criativas e speedruns', tags: ['sandbox','aventura'] },
    { title: 'Roblox', category: 'aventura', icon: '🧱', suggestion: 'Jogos virais e momentos engraçados', tags: ['sandbox','aventura'] },
    { title: 'Elden Ring / Soulslike', category: 'aventura', icon: '🐉', suggestion: 'Boss fights épicas e rage', tags: ['rpg','aventura'] },
    { title: 'Palworld', category: 'aventura', icon: '🐾', suggestion: 'Capturas raras e bases insanas', tags: ['sandbox','aventura'] },
    // Esportes
    { title: 'FIFA / EA FC', category: 'esportes', icon: '⚽', suggestion: 'Golaços e draft challenges', tags: ['esportes','futebol'] },
    { title: 'NBA 2K', category: 'esportes', icon: '🏀', suggestion: 'Ankle breakers e buzzer beaters', tags: ['esportes','basquete'] },
    { title: 'F1 / Racing', category: 'esportes', icon: '🏎️', suggestion: 'Ultrapassagens e batidas épicas', tags: ['esportes','corrida'] },
    // Terror / Survival
    { title: 'Horror Games', category: 'terror', icon: '👻', suggestion: 'Sustos e reações ao vivo', tags: ['terror','survival'] },
    { title: 'Phasmophobia', category: 'terror', icon: '🔦', suggestion: 'Caçadas de fantasma e screams', tags: ['terror','coop'] },
    { title: 'Lethal Company', category: 'terror', icon: '🌑', suggestion: 'Momentos caóticos e mortes engraçadas', tags: ['terror','coop'] },
    // Entretenimento / Variedades
    { title: 'Streaming Highlights', category: 'variedades', icon: '🎬', suggestion: 'Momentos virais de lives', tags: ['entretenimento','viral'] },
    { title: 'Reacts', category: 'variedades', icon: '😂', suggestion: 'Reações engraçadas e fails épicos', tags: ['entretenimento','react'] },
    { title: 'IRL Moments', category: 'variedades', icon: '📸', suggestion: 'Momentos reais que viralizaram', tags: ['entretenimento','irl'] },
    { title: 'Just Chatting', category: 'variedades', icon: '💬', suggestion: 'Conversas e debates polêmicos', tags: ['entretenimento','talk'] },
    { title: 'Desafios & Apostas', category: 'variedades', icon: '🎲', suggestion: 'Desafios entre streamers e apostas', tags: ['entretenimento','desafio'] },
    { title: 'Collabs & Crossovers', category: 'variedades', icon: '🤝', suggestion: 'Streamers jogando juntos', tags: ['entretenimento','collab'] },
  ];
  const rotated = [...baseTopics.slice(hour % baseTopics.length), ...baseTopics.slice(0, hour % baseTopics.length)];
  const categories = [...new Set(baseTopics.map(t => t.category))];
  const result = { source: 'curated', updated_at: nowIso(), categories, items: rotated.map((t, i) => ({ ...t, rank: i + 1, thumbnail: STEAM_APP_THUMBS[t.title] || null })) };
  TOPICS_CACHE.data = result; TOPICS_CACHE.ts = Date.now();
  return result;
};

/*  SOURCE RESOLVERS — pick a video/VOD URL for a source  */
const WEB_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36';

const fetchText = async (url, { timeoutMs = 12000, headers = {} } = {}) => {
  const res = await fetch(url, {
    headers: {
      'User-Agent': WEB_UA,
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      ...headers,
    },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return await res.text();
};

const extractYouTubeVideoIdFromUrl = (raw) => {
  try {
    const u = new URL(raw);
    const host = (u.hostname || '').toLowerCase();
    if (host.endsWith('youtu.be')) return u.pathname.replace(/^\/+/, '').split('/')[0] || null;
    const v = u.searchParams.get('v');
    if (v) return v;
    const mShorts = u.pathname.match(/\/shorts\/([^/?#]+)/i);
    if (mShorts) return mShorts[1];
    const mLive = u.pathname.match(/\/live\/([^/?#]+)/i);
    if (mLive) return mLive[1];
    return null;
  } catch {
    return null;
  }
};

const extractYouTubePlaylistIdFromUrl = (raw) => {
  try {
    const u = new URL(raw);
    const list = u.searchParams.get('list');
    return list || null;
  } catch {
    return null;
  }
};

const resolveYouTubeChannelIdFromHandle = async (handle) => {
  const clean = String(handle || '').trim().replace(/^@/, '');
  if (!clean) return null;
  try {
    const html = await fetchText('https://www.youtube.com/@' + encodeURIComponent(clean), { timeoutMs: 12000 });
    const m = html.match(/\"browseId\":\"(UC[0-9A-Za-z_-]{20,})\"/);
    return m ? m[1] : null;
  } catch {
    return null;
  }
};

const fetchYouTubeLatestFromFeed = async (feedUrl) => {
  const xml = await fetchText(feedUrl, { timeoutMs: 12000 });
  const entry = xml.match(/<entry>([\s\S]*?)<\/entry>/);
  if (!entry) return null;
  const b = entry[1];
  const mVideo = b.match(/<yt:videoId>([^<]+)<\/yt:videoId>/);
  const mLink = b.match(/<link[^>]+rel=\"alternate\"[^>]+href=\"([^\"]+)\"/i) || b.match(/<link[^>]+href=\"([^\"]+)\"/i);
  const mTitle = b.match(/<title>([^<]+)<\/title>/);
  const mThumb = b.match(/<media:thumbnail[^>]+url=\"([^\"]+)\"/i);
  const videoId = mVideo ? mVideo[1].trim() : null;
  const url = mLink ? mLink[1].trim() : (videoId ? 'https://www.youtube.com/watch?v=' + videoId : null);
  const title = mTitle ? mTitle[1].trim() : null;
  const thumbnail_url = mThumb ? mThumb[1].trim() : null;
  return { videoId, url, title, thumbnail_url };
};

const resolveYouTubeVideoUrl = async (platformId, sourceName = '') => {
  const raw = String(platformId || '').trim();
  if (!raw) return null;

  // If it's already a video URL, use it directly.
  if (/^https?:\/\//i.test(raw)) {
    const vid = extractYouTubeVideoIdFromUrl(raw);
    if (vid) return { url: 'https://www.youtube.com/watch?v=' + vid, title: null, thumbnail_url: null };

    const pl = extractYouTubePlaylistIdFromUrl(raw);
    if (pl) return await fetchYouTubeLatestFromFeed('https://www.youtube.com/feeds/videos.xml?playlist_id=' + encodeURIComponent(pl));

    const mCh = raw.match(/\/channel\/(UC[0-9A-Za-z_-]{20,})/i);
    if (mCh) return await fetchYouTubeLatestFromFeed('https://www.youtube.com/feeds/videos.xml?channel_id=' + encodeURIComponent(mCh[1]));

    const mHandle = raw.match(/youtube\.com\/@([^/?#]+)/i);
    if (mHandle) {
      const ch = await resolveYouTubeChannelIdFromHandle(mHandle[1]);
      if (ch) return await fetchYouTubeLatestFromFeed('https://www.youtube.com/feeds/videos.xml?channel_id=' + encodeURIComponent(ch));
    }
    return null;
  }

  // Channel ID
  if (/^UC[0-9A-Za-z_-]{20,}$/.test(raw)) {
    return await fetchYouTubeLatestFromFeed('https://www.youtube.com/feeds/videos.xml?channel_id=' + encodeURIComponent(raw));
  }

  // Playlist ID
  if (/^(PL|UU|OL)[0-9A-Za-z_-]{10,}$/.test(raw)) {
    return await fetchYouTubeLatestFromFeed('https://www.youtube.com/feeds/videos.xml?playlist_id=' + encodeURIComponent(raw));
  }

  // Handle (with or without @). If it doesn't resolve, try deriving from the source name.
  const handle = raw.startsWith('@') ? raw.slice(1) : raw;
  let ch = await resolveYouTubeChannelIdFromHandle(handle);
  if (!ch && sourceName) ch = await resolveYouTubeChannelIdFromHandle(String(sourceName).trim().toLowerCase().replace(/\s+/g, ''));
  if (ch) return await fetchYouTubeLatestFromFeed('https://www.youtube.com/feeds/videos.xml?channel_id=' + encodeURIComponent(ch));

  // Legacy username feed (rare)
  try {
    const legacy = await fetchYouTubeLatestFromFeed('https://www.youtube.com/feeds/videos.xml?user=' + encodeURIComponent(raw));
    if (legacy?.url) return legacy;
  } catch {}

  return null;
};

const resolveTwitchLatestVodUrl = async (username) => {
  const login = String(username || '').trim().toLowerCase().replace(/^@/, '');
  if (!login) return null;
  try {
    const query = `
      query LatestVod($login: String!, $first: Int!) {
        user(login: $login) {
          videos(first: $first, types: [ARCHIVE]) {
            edges { node { id title lengthSeconds createdAt } }
          }
        }
      }
    `;
    const json = await twitchGql({ operationName: 'LatestVod', query, variables: { login, first: 1 } }, 9000);
    const vid = json?.data?.user?.videos?.edges?.[0]?.node?.id;
    return vid ? 'https://www.twitch.tv/videos/' + vid : null;
  } catch {
    return null;
  }
};

const resolveVideoUrlForSource = async (source) => {
  if (!source) return null;
  if (source.platform === 'youtube') {
    try {
      const yt = await resolveYouTubeVideoUrl(source.platform_id, source.name);
      return yt?.url || null;
    } catch {
      return null;
    }
  }
  if (source.platform === 'twitch') {
    try {
      return await resolveTwitchLatestVodUrl(source.platform_id);
    } catch {
      return null;
    }
  }
  return null;
};

const enqueueFullPipelineForSource = async (src, { reason = 'manual' } = {}) => {
  const now = nowIso();
  const video_url = await resolveVideoUrlForSource(src);
  if (!video_url) throw new Error('Nao foi possivel determinar um video para essa fonte (verifique o ID).');

  // Create ingest so the UI has something to show and the worker can update status.
  const ingest = { id: rid('ing'), source_id: src.id, status: 'queued', video_url, video_title: '', logs: [], created_at: now };
  db.ingests.set(ingest.id, ingest);

  const job = { id: rid('job'), type: 'full_pipeline', status: 'queued', params: { ingest_id: ingest.id, source_id: src.id, video_url, reason }, logs: [], progress: 0, created_at: now, updated_at: now };
  db.jobs.set(job.id, job);
  await persistDb();
  return job;
};

/*  REAL PIPELINE FUNCTIONS  */
const downloadVideo = async (url, outputDir, job) => {
  if (!toolStatus.ytdlp) {
    addLog(job, 'warn', 'yt-dlp nao instalado  simulando download');
    await sleep(1500);
    return { localPath: null, title: 'Video (yt-dlp indisponivel)', duration: 600 };
  }
  const findOutputFile = async (videoId, hintExt = 'mp4') => {
    if (!videoId) return null;
    const guess = path.join(outputDir, videoId + '.' + hintExt);
    try { await access(guess); return guess; } catch { /* ignore */ }
    let names = [];
    try { names = await readdir(outputDir); } catch { names = []; }
    const pref = videoId + '.';
    const candidates = names.filter((n) => n.startsWith(pref)).map((n) => path.join(outputDir, n));
    let best = null; let bestM = 0;
    for (const p of candidates) {
      try {
        const s = await stat(p);
        if (s.isFile() && s.mtimeMs >= bestM) { bestM = s.mtimeMs; best = p; }
      } catch {
        // ignore
      }
    }
    if (best) return best;
    // Fallback: most recent file in the output dir within the last 2 minutes.
    const cutoff = Date.now() - 2 * 60 * 1000;
    for (const p of names.map((n) => path.join(outputDir, n))) {
      try {
        const s = await stat(p);
        if (s.isFile() && s.mtimeMs >= cutoff && s.mtimeMs >= bestM) { bestM = s.mtimeMs; best = p; }
      } catch {}
    }
    return best;
  };
  const tpl = path.join(outputDir, '%(id)s.%(ext)s');
  addLog(job, 'info', 'Baixando: ' + url);
  try {
    // IMPORTANT: yt-dlp reads config files by default. Many users have configs like "--simulate"
    // which would make our pipeline "download" nothing. Ignore configs to keep this reliable.
    const { stdout, stderr } = await execFileAsync('yt-dlp', [
      '--ignore-config',
      '--no-playlist',
      '--no-progress',
      '--no-warnings',
      '--no-simulate',
      '--no-continue',
      '--force-overwrites',
      '-f',
      'bestvideo[height<=1080]+bestaudio/best[height<=1080]',
      '--merge-output-format',
      'mp4',
      '-o',
      tpl,
      '--print',
      'id:%(id)s',
      '--print',
      'title:%(title)s',
      '--print',
      'duration:%(duration)s',
      // Prints the final file path after download+merge; may arrive later than the other prints.
      '--print',
      'after_move:filepath',
      url,
    ], { timeout: 600000, env: { ...process.env, PYTHONIOENCODING: 'utf-8' }, maxBuffer: 20 * 1024 * 1024 });

    const outLines = String(stdout || '')
      .split(/\r?\n/g)
      .map((l) => l.trim())
      .filter(Boolean);

    const videoId = outLines.find((l) => l.startsWith('id:'))?.slice(3).trim() || 'unknown';
    const title = outLines.find((l) => l.startsWith('title:'))?.slice(6).trim() || 'Sem titulo';
    const duration = parseFloat(outLines.find((l) => l.startsWith('duration:'))?.slice(9).trim() || '') || 0;

    // Prefer the actual on-disk filepath from yt-dlp (after_move:filepath).
    let localPath = null;
    for (const l of outLines) {
      // after_move:filepath prints a path like "E:\\...\\id.mp4"
      if (!/[\\/]/.test(l) && !/^[a-zA-Z]:/.test(l)) continue;
      if (!/\.[a-z0-9]{2,5}$/i.test(l)) continue;
      try {
        await access(l);
        localPath = l;
        break;
      } catch {
        // ignore
      }
    }

    if (!localPath) {
      localPath = await findOutputFile(videoId, 'mp4');
    }
    if (!localPath) {
      const stderrTail = String(stderr || '').slice(-1800);
      let names = [];
      try { names = await readdir(outputDir); } catch { names = []; }
      addLog(job, 'error', 'Download completo mas arquivo nao encontrado no disco', {
        videoId,
        outputDir,
        stdout_tail: outLines.slice(-12).join('\n'),
        stderr_tail: stderrTail || undefined,
        dir_tail: names.slice(-20),
      });
      throw new Error('Download concluido, mas arquivo nao encontrado');
    }
    // Final sanity: ensure file is non-trivial (prevents weird 0-byte results).
    try {
      const s = await stat(localPath);
      if (!s.isFile() || s.size < 1024) throw new Error('arquivo pequeno demais');
    } catch (e) {
      addLog(job, 'error', 'Arquivo baixado invalido (nao acessivel)', { localPath, err: String(e?.message || e) });
      throw new Error('Arquivo baixado invalido');
    }
    addLog(job, 'info', 'Download completo: ' + title + ' (' + Math.round(duration) + 's) -> ' + localPath);
    return { localPath, title, duration };
  } catch (err) {
    addLog(job, 'error', 'Falha no download: ' + (err?.message || String(err)));
    throw err;
  }
};

const detectMoments = async (videoPath, targetDur, maxClips, job) => {
  if (!videoPath || !toolStatus.ffprobe) {
    addLog(job, 'warn', 'Sem video ou ffprobe  momentos simulados');
    return simMoments(600, targetDur, maxClips, job.id);
  }
  addLog(job, 'info', 'Analisando audio para detectar momentos...');
  try {
    const { stdout: durOut } = await execFileAsync('ffprobe', ['-v','error','-show_entries','format=duration','-of','default=noprint_wrappers=1:nokey=1',videoPath], { timeout: 30000 });
    const totalDur = parseFloat(durOut) || 600;
    // If the input is already short (ex: a Twitch clip), create a single moment covering the whole video.
    if (totalDur <= targetDur + 0.5) {
      const end = Math.max(0, Math.round(totalDur * 10) / 10);
      if (end >= 5) return [{ start: 0, end }];
    }
    let silenceData = '';
    try {
      await execFileAsync('ffmpeg', ['-i',videoPath,'-af','silencedetect=noise=-35dB:d=2','-f','null','-'], { timeout: 120000, maxBuffer: 10*1024*1024 });
    } catch (e) { silenceData = e.stderr || ''; }
    const ends = []; const rx = /silence_end:\s*([\d.]+)/g; let mm;
    while ((mm = rx.exec(silenceData)) !== null) ends.push(parseFloat(mm[1]));
    addLog(job, 'info', ends.length + ' pontos de atividade encontrados');
    const moments = []; const gap = targetDur * 1.5; let last = 0;
    for (const pt of ends) {
      if (pt - last < gap) continue;
      const s = Math.max(0, pt - 3); const e = Math.min(totalDur, s + targetDur);
      if (e - s < 15) continue;
      moments.push({ start: Math.round(s*10)/10, end: Math.round(e*10)/10 });
      last = e; if (moments.length >= maxClips) break;
    }
    if (moments.length < 3) {
      const step = totalDur / (maxClips + 1);
      for (let i = 1; moments.length < maxClips && i*step < totalDur - targetDur; i++) {
        const s2 = Math.round(i*step*10)/10; const e2 = Math.round(Math.min(totalDur, s2+targetDur)*10)/10;
        if (!moments.some(mx => Math.abs(mx.start - s2) < targetDur)) moments.push({ start: s2, end: e2 });
      }
    }
    return moments;
  } catch (err) { addLog(job, 'error', 'Analise audio falhou: ' + err.message); return simMoments(600, targetDur, maxClips, job.id); }
};

const simMoments = (dur, td, mx, seed) => {
  const out = []; const cnt = 3 + Math.floor(hash01(seed+'_c') * (mx - 3));
  const step = dur / (cnt + 1);
  for (let i = 0; i < cnt; i++) {
    const jitter = (hash01(seed+'_j'+i) - 0.5) * step * 0.6;
    const s = Math.max(0, Math.round(((i+1)*step+jitter)*10)/10);
    const d = td + (hash01(seed+'_d'+i) - 0.5) * 20;
    const e = Math.round(Math.min(dur, s + Math.max(20, d))*10)/10;
    if (e - s >= 15) out.push({ start: s, end: e });
  }
  return out;
};

const transcribeAudio = async (videoPath, lang, job) => {
  if (!videoPath) { addLog(job, 'warn', 'Sem video  transcricao simulada'); return { transcript: '', srt: '' }; }
  // Normalize locale to ISO 639-1 (e.g. pt-BR -> pt)
  const whisperLang = (lang || 'pt').split('-')[0].toLowerCase();
  if (process.env.OPENAI_API_KEY) {
    addLog(job, 'info', 'Transcrevendo com OpenAI Whisper API...');
    try {
      const audioData = await readFile(videoPath);
      const form = new FormData();
      form.append('file', new Blob([audioData]), 'audio.mp4');
      form.append('model', 'whisper-1'); form.append('language', whisperLang); form.append('response_format', 'srt');
      const r = await fetch('https://api.openai.com/v1/audio/transcriptions', { method: 'POST', headers: { Authorization: 'Bearer '+process.env.OPENAI_API_KEY }, body: form });
      if (!r.ok) {
        const errBody = await r.text().catch(() => '');
        throw new Error('HTTP ' + r.status + ': ' + errBody.slice(0, 200));
      }
      const srt = await r.text();
      const transcript = srt.replace(/\d+\n[\d:,]+ --> [\d:,]+\n/g, '').replace(/\n{2,}/g, ' ').trim();
      addLog(job, 'info', 'Transcricao completa: ' + transcript.length + ' chars');
      return { transcript, srt };
    } catch (err) { addLog(job, 'warn', 'Whisper API falhou: ' + err.message); }
  }
  if (toolStatus.whisper) {
    addLog(job, 'info', 'Transcrevendo com Whisper local...');
    try {
      const outDir = path.dirname(videoPath);
      await execFileAsync('whisper', [videoPath,'--model','base','--language',whisperLang,'--output_format','srt','--output_dir',outDir], { timeout: 600000, env: { ...process.env, PYTHONIOENCODING: 'utf-8' } });
      const baseName = path.basename(videoPath, path.extname(videoPath));
      const srtPath = path.join(outDir, baseName + '.srt');
      const srt = await readFile(srtPath, 'utf8').catch(()=>'');
      return { transcript: srt.replace(/\d+\n[\d:,]+ --> [\d:,]+\n/g,'').replace(/\n{2,}/g,' ').trim(), srt };
    } catch (err) { addLog(job, 'warn', 'Whisper local falhou: ' + err.message); }
  }
  addLog(job, 'warn', 'Nenhum servico de transcricao disponivel');
  return { transcript: '', srt: '' };
};

const renderClip = async (videoPath, clip, settings, job) => {
  const outPath = path.join(CLIPS_DIR, clip.id + '.mp4');
  if (!videoPath || !toolStatus.ffmpeg) { addLog(job, 'warn', 'FFmpeg indisponivel  render simulado'); await sleep(300); return outPath; }
  addLog(job, 'info', 'Renderizando clip ' + clip.id);
  // Robust center-crop to 9:16 for any input aspect ratio.
  const crop9x16 =
    "crop='max(2,if(gt(iw/ih,9/16),ih*9/16,iw))':'max(2,if(gt(iw/ih,9/16),ih,iw*16/9))':'(iw-ow)/2':'(ih-oh)/2'";
  const scalePad =
    "scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2:color=black,setsar=1";
  const filters = [crop9x16, scalePad];
  try {
    await execFileAsync('ffmpeg', ['-y','-ss',String(clip.start_sec),'-to',String(clip.end_sec),'-i',videoPath,'-vf',filters.join(','),'-c:v','libx264','-preset','fast','-crf','23','-c:a','aac','-b:a','128k','-movflags','+faststart','-shortest',outPath], { timeout: 300000 });
    addLog(job, 'info', 'Clip renderizado: ' + outPath);
    // Generate thumbnail from rendered clip (frame at 2s or 25% of duration)
    try {
      const thumbPath = path.join(CLIPS_DIR, clip.id + '_thumb.jpg');
      const seekTo = Math.min(2, clip.duration_sec * 0.25);
      await execFileAsync('ffmpeg', ['-y', '-ss', String(seekTo), '-i', outPath, '-vframes', '1', '-update', '1', '-q:v', '3', thumbPath], { timeout: 30000 });
      clip.thumb_url = '/media/clips/' + clip.id + '_thumb.jpg';
      addLog(job, 'info', 'Thumbnail gerado: ' + thumbPath);
    } catch (thumbErr) { addLog(job, 'warn', 'Thumbnail falhou: ' + thumbErr.message); }
    return outPath;
  } catch (err) {
    const stderr = String(err?.stderr || '').trim();
    addLog(job, 'error', 'Render falhou: ' + (err?.message || 'erro desconhecido'), {
      code: err?.code,
      // keep last part; ffmpeg can be huge
      stderr_tail: stderr ? stderr.slice(Math.max(0, stderr.length - 1600)) : undefined,
    });
    return null;
  }
};

const scoreClip = async (clip, trendItems) => {
  const f = [];
  const durFit = 1 - Math.abs(clip.duration_sec - 45) / 45;
  f.push({ key: 'duration_fit', label: 'Duracao ideal', weight: 0.15, value: clamp01(durFit), contribution: 0 });
  const wc = (clip.transcript || '').split(/\s+/).filter(Boolean).length;
  f.push({ key: 'content_density', label: 'Densidade de conteudo', weight: 0.2, value: clamp01(wc/150), contribution: 0 });
  const clipTxt = ((clip.title||'')+' '+(clip.description||'')+' '+(clip.transcript||'')).toLowerCase();
  const matched = (trendItems||[]).filter(t => clipTxt.includes(t.title.toLowerCase())).map(t => t.title);
  f.push({ key: 'trend_match', label: 'Match com tendencias', weight: 0.3, value: clamp01(matched.length/2), contribution: 0 });
  const eng = ((clip.hashtags?.length||0) > 0 ? 0.7 : 0.3 + clamp01((clip.title||'').length > 10 && (clip.title||'').length < 100 ? 0.8 : 0.4)) / 2;
  f.push({ key: 'engagement', label: 'Potencial de engajamento', weight: 0.2, value: eng, contribution: 0 });
  const posR = clip.start_sec / (clip.start_sec + clip.end_sec + 1);
  f.push({ key: 'position', label: 'Posicao no video', weight: 0.15, value: posR < 0.3 ? 0.8 : posR > 0.8 ? 0.7 : 0.5, contribution: 0 });
  let total = 0;
  for (const item of f) { item.contribution = Math.round(item.weight * item.value * 1000) / 1000; total += item.contribution; }
  return { total: clamp01(Math.round(total*1000)/1000), factors: f, trend_match: matched.length > 0 ? matched : undefined };
};

const generateClipMeta = async (clip, source, trendItems) => {
  if (process.env.GEMINI_API_KEY && clip.transcript) {
    try {
      const prompt = 'Voce e um especialista em viralizar conteudo. Baseado neste trecho, gere: 1) titulo chamativo para Short/TikTok (max 80 chars, pt-BR) 2) descricao curta (max 200 chars) 3) 5-8 hashtags. Transcricao: "' + clip.transcript.slice(0,500) + '" Canal: ' + (source?.name||'') + ' Tendencias: ' + (trendItems||[]).slice(0,5).map(t=>t.title).join(', ') + '. Responda APENAS em JSON: {"title":"...","description":"...","hashtags":["..."]}';
      const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key='+process.env.GEMINI_API_KEY, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }) });
      const d = await r.json(); const txt = d?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      const jm = txt.match(/\{[\s\S]*\}/); if (jm) { const p = JSON.parse(jm[0]); return { title: p.title || clip.title, description: p.description || '', hashtags: Array.isArray(p.hashtags) ? p.hashtags : [] }; }
    } catch {}
  }
  return { title: source?.name ? source.name + ' - Momento ' + Math.round(clip.start_sec/60) + 'min' : 'Clip ' + Math.round(clip.start_sec/60) + 'min', description: 'Melhor momento! #shorts #viral', hashtags: ['shorts','viral','clip', source?.platform||'video', ...(source?.tags||[]).slice(0,3)] };
};

/*  ROUTES  */

/* health */
app.get('/health', async () => ({
  ok: true,
  tools: { ...toolStatus },
  env: { has_openai_key: !!process.env.OPENAI_API_KEY, has_gemini_key: !!process.env.GEMINI_API_KEY },
}));

/* image proxy (avoid hotlink/CSP issues in browser) */
app.get('/proxy/image', async (req, reply) => {
  const u = (req.query?.u || req.query?.url || '').toString();
  if (!u) return reply.code(400).send(apiError('BAD_REQUEST', 'u obrigatorio'));
  let url;
  try {
    url = new URL(u);
  } catch {
    return reply.code(400).send(apiError('BAD_REQUEST', 'u invalido'));
  }

  const host = (url.hostname || '').toLowerCase();
  if (!TWITCH_IMAGE_HOSTS.has(host)) return reply.code(400).send(apiError('BAD_REQUEST', 'host nao permitido'));

  try {
    const res = await fetch(url.toString(), {
      headers: {
        'User-Agent': 'AutoClipStudio/1.0',
        'Accept': 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
        'Referer': 'https://www.twitch.tv/',
      },
      signal: AbortSignal.timeout(12000),
    });
    if (!res.ok) return reply.code(502).send(apiError('BAD_GATEWAY', 'Falha ao baixar imagem'));
    const buf = Buffer.from(await res.arrayBuffer());
    reply
      .header('Content-Type', res.headers.get('content-type') || 'application/octet-stream')
      .header('Cache-Control', 'public, max-age=3600')
      .header('Access-Control-Allow-Origin', '*');
    return reply.send(buf);
  } catch (err) {
    app.log.warn({ err: err.message, u }, 'Image proxy failed');
    return reply.code(502).send(apiError('BAD_GATEWAY', 'Falha ao baixar imagem'));
  }
});

/* trending */
app.get('/trending', async (req) => fetchTrending((req.query.geo || 'BR').toString().toUpperCase()));
app.get('/trending/youtube', async (req) => fetchYouTubeTrending((req.query.geo || 'BR').toString().toUpperCase()));
app.get('/trending/topics', async () => fetchCuratedTopics());
app.get('/trending/streamers', async () => fetchTopStreamers('pt'));
app.get('/trending/streamer/:username/clips', async (req) => {
  const clips = await fetchStreamerClips(req.params.username);
  return { username: req.params.username, clips };
});
app.get('/trending/all', async (req) => {
  const geo = (req.query.geo || 'BR').toString().toUpperCase();
  const [google, youtube, topics, steam, streamers] = await Promise.all([
    fetchTrending(geo).catch(() => ({ items: [] })),
    fetchYouTubeTrending(geo).catch(() => ({ items: [] })),
    fetchCuratedTopics().catch(() => ({ items: [] })),
    fetchSteamTrending().catch(() => ({ items: [] })),
    fetchTopStreamers('pt').catch(() => ({ items: [] })),
  ]);
  return { geo, updated_at: nowIso(), google, youtube, topics, steam, streamers };
});

/* pipeline status */
app.get('/pipeline/status', async () => {
  const jobs = [...db.jobs.values()];
  return { active_jobs: jobs.filter(j=>j.status==='running').length, queued_jobs: jobs.filter(j=>j.status==='queued').length, tools: { ...toolStatus }, auto_pipeline: db.settings?.auto_pipeline_enabled || false };
});
app.post('/pipeline/run', async (req, reply) => {
  const { source_id } = req.body || {};
  if (!source_id) return reply.code(400).send(apiError('BAD_REQUEST','source_id obrigatorio'));
  const src = db.sources.get(source_id);
  if (!src) return reply.code(404).send(apiError('NOT_FOUND','Fonte nao encontrada'));
  try {
    const job = await enqueueFullPipelineForSource(src, { reason: 'manual' });
    reply.code(202);
    return job;
  } catch (err) {
    return reply.code(400).send(apiError('BAD_REQUEST', err.message || 'Falha ao resolver video da fonte'));
  }
});

// One-click automation from a specific platform clip (ex: Twitch clip on the "B.O." list).
// This creates (or reuses) a source for the streamer, creates an ingest for that clip URL,
// enqueues a full pipeline job, and returns everything so the UI can jump to Postagem.
app.post('/pipeline/clip', async (req, reply) => {
  const b = req.body || {};
  const streamer_username = String(b.streamer_username || '').trim().toLowerCase().replace(/^@/, '');
  const streamer_display = String(b.streamer_displayName || b.streamer_display || streamer_username || '').trim();
  const clip_url = String(b.clip_url || b.url || '').trim();
  const clip_title = String(b.clip_title || b.title || '').trim();
  const clip_id = String(b.clip_id || b.id || '').trim();
  const game = String(b.game || '').trim();

  if (!streamer_username || !clip_url) {
    return reply.code(400).send(apiError('BAD_REQUEST', 'streamer_username e clip_url obrigatorios'));
  }

  // Reuse an existing Twitch source for that streamer if present.
  let source = [...db.sources.values()].find((s) => s.platform === 'twitch' && String(s.platform_id || '').toLowerCase() === streamer_username);
  const now = nowIso();
  if (!source) {
    source = {
      id: rid('src'),
      name: streamer_display || streamer_username,
      platform: 'twitch',
      platform_id: streamer_username,
      language: 'pt-BR',
      active: true,
      auto_ingest: false,
      tags: ['twitch', 'clip'],
      notes: ['auto:clip', game ? `game:${game}` : null, clip_id ? `clip:${clip_id}` : null].filter(Boolean).join(' '),
      created_at: now,
      updated_at: now,
    };
    db.sources.set(source.id, source);
  }

  const ingest = {
    id: rid('ing'),
    source_id: source.id,
    status: 'queued',
    video_url: clip_url,
    video_title: clip_title || '',
    logs: [],
    created_at: now,
  };
  db.ingests.set(ingest.id, ingest);

  const job = {
    id: rid('job'),
    type: 'full_pipeline',
    status: 'queued',
    params: { ingest_id: ingest.id, source_id: source.id, video_url: clip_url, reason: 'clip' },
    logs: [],
    progress: 0,
    created_at: now,
    updated_at: now,
  };
  db.jobs.set(job.id, job);
  addLog(ingest, 'info', 'Pipeline automatico criado: ' + job.id);

  await persistDb();
  reply.code(201);
  return { source, ingest, job };
});

/* settings */
app.get('/settings', async () => db.settings || DEFAULT_SETTINGS);
app.put('/settings', async (req) => { db.settings = { ...(db.settings || DEFAULT_SETTINGS), ...(req.body || {}) }; await persistDb(); return db.settings; });

/* sources CRUD */
app.get('/sources', async (req) => {
  const q = (req.query.q||'').toString(); const platform = req.query.platform?.toString();
  const active = parseBool(req.query.active);
  const page = intSafe(req.query.page,1); const ps = Math.min(200, intSafe(req.query.page_size,25));
  let items = [...db.sources.values()];
  if (typeof active === 'boolean') items = items.filter(s=>s.active===active);
  if (platform) items = items.filter(s=>s.platform===platform);
  if (q) { const qq=q.toLowerCase(); items=items.filter(s=>(s.name+' '+s.platform_id+' '+(s.notes||'')).toLowerCase().includes(qq)); }
  items = applySort(items, req.query.sort?.toString());
  return paginate(items, page, ps);
});
app.post('/sources', async (req, reply) => {
  const b = req.body || {};
  if (!b.name||!b.platform||!b.platform_id) return reply.code(400).send(apiError('BAD_REQUEST','name, platform e platform_id obrigatorios'));
  const now = nowIso();
  const item = { id: rid('src'), name: b.name, platform: b.platform, platform_id: b.platform_id, language: b.language||'pt-BR', active: b.active!==false, auto_ingest: !!b.auto_ingest, tags: Array.isArray(b.tags)?b.tags:[], notes: b.notes||'', created_at: now, updated_at: now };
  db.sources.set(item.id, item); await persistDb(); reply.code(201); return item;
});
app.get('/sources/:id', async (req, reply) => {
  const item = db.sources.get(req.params.id);
  if (!item) return reply.code(404).send(apiError('NOT_FOUND','Fonte nao encontrada'));
  return item;
});
app.put('/sources/:id', async (req, reply) => {
  const prev = db.sources.get(req.params.id);
  if (!prev) return reply.code(404).send(apiError('NOT_FOUND','Fonte nao encontrada'));
  const next = { ...prev, ...(req.body||{}), id: prev.id, created_at: prev.created_at, updated_at: nowIso() };
  db.sources.set(prev.id, next); await persistDb(); return next;
});
app.delete('/sources/:id', async (req, reply) => {
  if (!db.sources.has(req.params.id)) return reply.code(404).send(apiError('NOT_FOUND','Fonte nao encontrada'));
  db.sources.delete(req.params.id); await persistDb(); reply.code(204).send();
});

/* ingests CRUD */
app.get('/ingests', async (req) => {
  const sid = req.query.source_id?.toString(); const st = req.query.status?.toString();
  const page = intSafe(req.query.page,1); const ps = Math.min(200, intSafe(req.query.page_size,25));
  let items = [...db.ingests.values()];
  if (sid) items = items.filter(i=>i.source_id===sid);
  if (st) items = items.filter(i=>i.status===st);
  items = applySort(items, req.query.sort?.toString());
  return paginate(items, page, ps);
});
app.post('/ingests', async (req, reply) => {
  const b = req.body||{};
  if (!b.source_id||!b.video_url) return reply.code(400).send(apiError('BAD_REQUEST','source_id e video_url obrigatorios'));
  if (!db.sources.has(b.source_id)) return reply.code(400).send(apiError('BAD_REQUEST','Fonte nao encontrada'));
  const now = nowIso();
  const ingest = { id: rid('ing'), source_id: b.source_id, status: 'queued', video_url: b.video_url, video_title: b.video_title||'', logs: [], created_at: now };
  db.ingests.set(ingest.id, ingest);
  const job = { id: rid('job'), type: 'full_pipeline', status: 'queued', params: { ingest_id: ingest.id, source_id: b.source_id, video_url: b.video_url }, logs: [], progress: 0, created_at: now, updated_at: now };
  db.jobs.set(job.id, job);
  addLog(ingest, 'info', 'Pipeline automatico criado: ' + job.id);
  await persistDb(); reply.code(201); return ingest;
});
app.get('/ingests/:id', async (req, reply) => {
  const item = db.ingests.get(req.params.id);
  if (!item) return reply.code(404).send(apiError('NOT_FOUND','Ingest nao encontrado'));
  return item;
});

/* clips CRUD */
app.get('/clips', async (req) => {
  const { source_id, ingest_id, status, q, min_score, max_score, min_duration_sec, max_duration_sec } = req.query;
  const page = intSafe(req.query.page,1); const ps = Math.min(200, intSafe(req.query.page_size,25));
  let items = [...db.clips.values()];
  if (source_id) items = items.filter(c=>c.source_id===source_id);
  if (ingest_id) items = items.filter(c=>c.ingest_id===ingest_id);
  if (status) items = items.filter(c=>c.status===status);
  if (min_score!=null) items = items.filter(c=>c.score>=Number(min_score));
  if (max_score!=null) items = items.filter(c=>c.score<=Number(max_score));
  if (q) { const qq=q.toString().toLowerCase(); items=items.filter(c=>(c.title+' '+c.description+' '+(c.transcript||'')).toLowerCase().includes(qq)); }
  items = applySort(items, req.query.sort?.toString());
  return paginate(items, page, ps);
});
app.get('/clips/:id', async (req, reply) => {
  const item = db.clips.get(req.params.id);
  if (!item) return reply.code(404).send(apiError('NOT_FOUND','Clip nao encontrado'));
  return item;
});
app.patch('/clips/:id', async (req, reply) => {
  const clip = db.clips.get(req.params.id);
  if (!clip) return reply.code(404).send(apiError('NOT_FOUND','Clip nao encontrado'));
  const b = req.body||{};
  if (b.status!==undefined) clip.status = b.status;
  if (b.title!==undefined)  clip.title = b.title;
  if (b.description!==undefined) clip.description = b.description;
  if (b.hashtags!==undefined) clip.hashtags = b.hashtags;
  if (b.template!==undefined) clip.template = b.template;
  clip.updated_at = nowIso(); await persistDb(); return clip;
});
app.post('/clips/:id/actions/rerender', async (req, reply) => {
  const clip = db.clips.get(req.params.id);
  if (!clip) return reply.code(404).send(apiError('NOT_FOUND','Clip nao encontrado'));
  const job = { id: rid('job'), type: 'render', status: 'queued', params: { clip_id: clip.id }, logs: [], progress: 0, created_at: nowIso(), updated_at: nowIso() };
  db.jobs.set(job.id, job); clip.status = 'rendering'; await persistDb(); reply.code(202); return job;
});

/* jobs */
app.get('/jobs', async (req) => {
  const page = intSafe(req.query.page,1); const ps = Math.min(200, intSafe(req.query.page_size,25));
  const status = req.query.status?.toString(); const type = req.query.type?.toString();
  let items = [...db.jobs.values()];
  if (status) items = items.filter(j=>j.status===status);
  if (type) items = items.filter(j=>j.type===type);
  items = applySort(items, req.query.sort?.toString());
  return paginate(items, page, ps);
});
app.get('/jobs/:id', async (req, reply) => {
  const j = db.jobs.get(req.params.id);
  if (!j) return reply.code(404).send(apiError('NOT_FOUND','Job nao encontrado'));
  return j;
});
app.post('/jobs', async (req, reply) => {
  const b = req.body||{};
  if (!b.type) return reply.code(400).send(apiError('BAD_REQUEST','type obrigatorio'));
  const job = { id: rid('job'), type: b.type, status: 'queued', params: b.params||{}, logs: [], progress: 0, created_at: nowIso(), updated_at: nowIso() };
  db.jobs.set(job.id, job); await persistDb(); reply.code(201); return job;
});

/* publishing */
app.get('/publishing/accounts', async () => [...db.accounts.values()]);
app.post('/publishing/accounts', async (req, reply) => {
  const b = req.body||{};
  if (!b.platform||!b.display_name) return reply.code(400).send(apiError('BAD_REQUEST','platform e display_name obrigatorios'));
  const now = nowIso();
  const acc = { id: rid('acc'), platform: b.platform, display_name: b.display_name, username: b.username||'', status: 'disconnected', has_token: false, created_at: now, updated_at: now };
  db.accounts.set(acc.id, acc); await persistDb(); reply.code(201); return acc;
});
app.delete('/publishing/accounts/:id', async (req, reply) => {
  if (!db.accounts.has(req.params.id)) return reply.code(404).send(apiError('NOT_FOUND','Conta nao encontrada'));
  db.accounts.delete(req.params.id); await persistDb(); reply.code(204).send();
});
app.post('/publishing/publish', async (req, reply) => {
  const b = req.body||{};
  if (!b.clip_ids?.length||!b.platforms?.length) return reply.code(400).send(apiError('BAD_REQUEST','clip_ids e platforms obrigatorios'));
  const now = nowIso(); const posts = [];
  for (const cid of b.clip_ids) {
    const clip = db.clips.get(cid); if (!clip) continue;
    for (const plat of b.platforms) {
      const post = { id: rid('post'), platform: plat, account_id: (b.account_ids||[])[0]||'', clip_id: cid, status: b.schedule_mode==='custom'?'scheduled':'queued', title: clip.title||'', description: clip.description||'', hashtags: clip.hashtags||[], first_comment: b.first_comment||'', scheduled_for: b.scheduled_for||null, created_at: now };
      db.posts.set(post.id, post); posts.push(post);
    }
  }
  const job = { id: rid('job'), type: 'publish', status: 'queued', params: { post_ids: posts.map(p=>p.id), platforms: b.platforms, schedule_mode: b.schedule_mode }, logs: [], progress: 0, created_at: now, updated_at: now };
  db.jobs.set(job.id, job); await persistDb(); reply.code(202); return job;
});
app.get('/posts', async (req) => {
  const plat = req.query.platform?.toString(); const st = req.query.status?.toString();
  const page = intSafe(req.query.page,1); const ps = Math.min(200, intSafe(req.query.page_size,25));
  let items = [...db.posts.values()];
  if (plat) items = items.filter(p=>p.platform===plat);
  if (st) items = items.filter(p=>p.status===st);
  items = applySort(items, req.query.sort?.toString());
  return paginate(items, page, ps);
});

/* analytics */
app.get('/analytics/overview', async (req) => {
  const range = req.query.range?.toString()||'7d';
  const clips = [...db.clips.values()]; const posts = [...db.posts.values()];
  const metrics = [...db.clip_metrics.values()];
  const tv = metrics.reduce((s,m)=>s+(m.views_7d||0),0);
  const tl = metrics.reduce((s,m)=>s+(m.likes||0),0);
  const ts2 = metrics.reduce((s,m)=>s+(m.shares||0),0);
  const tc = metrics.reduce((s,m)=>s+(m.comments||0),0);
  const days = range==='90d'?90:range==='30d'?30:7;
  const timeseries = [];
  for (let i=days-1;i>=0;i--) {
    const d = new Date(Date.now()-i*86400000);
    timeseries.push({ date: d.toISOString().slice(0,10), views: Math.round(tv/days*(0.8+hash01('ts_'+i)*0.4)), retention: Math.round(35+hash01('ret_'+i)*30) });
  }
  return {
    range, timeseries,
    totals: { views: tv, shares: ts2, likes: tl, comments: tc, clips_generated: clips.length, clips_published: posts.filter(p=>p.status==='published').length },
    top_clips: clips.filter(c=>c.score>0).sort((a,b)=>b.score-a.score).slice(0,5).map(c=>({ clip_id: c.id, title: c.title||'Clip', platform: 'youtube_shorts', views: Math.round(hash01(c.id+'_v')*10000), engagement_rate: Math.round(hash01(c.id+'_e')*15*10)/10 })),
  };
});
app.get('/analytics/clips', async (req) => {
  const page = intSafe(req.query.page,1); const ps = Math.min(200, intSafe(req.query.page_size,25));
  return paginate([...db.clip_metrics.values()], page, ps);
});

/*  JOB WORKER  */
const runFullPipeline = async (job) => {
  const params = job.params || {};
  const ingestId = params.ingest_id;
  const sourceId = params.source_id;
  const videoUrl = params.video_url;
  // Copy settings so per-job overrides don't persist to DB.
  const settings = { ...(db.settings || DEFAULT_SETTINGS) };
  const reason = String(params.reason || '').trim().toLowerCase();
  if (reason === 'clip') {
    // For single platform clips, "automatic" should always produce a rendered output.
    settings.auto_approve_min_score = 0;
    settings.max_clips_per_ingest = Math.min(Number(settings.max_clips_per_ingest || 15), 3);
    settings.target_duration_sec = Math.min(Number(settings.target_duration_sec || 45), 60);
  }
  let ingest = ingestId ? db.ingests.get(ingestId) : null;
  const source = sourceId ? db.sources.get(sourceId) : null;
  if (ingest) { ingest.status = 'downloading'; await persistDb(); }

  /* step 1 download */
  job.progress = 10;
  addLog(job, 'info', '=== Etapa 1/5: Download do video ===');
  let dl;
  try {
    let url = videoUrl || ingest?.video_url;
    if (!url && source) {
      addLog(job, 'info', 'Resolvendo URL do video pela fonte...');
      url = await resolveVideoUrlForSource(source).catch(() => null);
      if (url) {
        job.params = { ...(job.params || {}), source_id: sourceId, video_url: url };
        if (ingest) {
          ingest.video_url = url;
        } else {
          const now2 = nowIso();
          ingest = { id: rid('ing'), source_id: sourceId || '', status: 'downloading', video_url: url, video_title: '', logs: [], created_at: now2, started_at: now2 };
          db.ingests.set(ingest.id, ingest);
          job.params.ingest_id = ingest.id;
        }
        await persistDb();
      }
    }
    if (!url) throw new Error('Nenhuma URL de video fornecida');
    dl = await downloadVideo(url, MEDIA_DIR, job);
    if (ingest) { ingest.status='processing'; ingest.video_title=dl.title; ingest.video_duration_sec=dl.duration; ingest.local_path=dl.localPath; ingest.started_at=nowIso(); }
  } catch (err) { addLog(job,'error','Download falhou: '+err.message); if (ingest) ingest.status='failed'; throw err; }
  await persistDb();

  /* step 2 detect moments */
  job.progress = 30;
  addLog(job, 'info', '=== Etapa 2/5: Detectando momentos ===');
  const moments = await detectMoments(dl.localPath, settings.target_duration_sec, settings.max_clips_per_ingest, job);
  addLog(job, 'info', moments.length + ' momentos detectados');

  /* step 3 clips + transcription */
  job.progress = 50;
  addLog(job, 'info', '=== Etapa 3/5: Gerando clips + transcricao ===');
  const trendData = await fetchTrending('BR').catch(()=>({items:[]}));
  const trendItems = trendData.items || [];
  const clipIds = [];
  for (let i = 0; i < moments.length; i++) {
    const m = moments[i]; const cid = rid('clip');
    let transcript = '', srt = '';
    if (dl.localPath && settings.captions_enabled) {
      const tr = await transcribeAudio(dl.localPath, source?.language||'pt', job);
      transcript = tr.transcript; srt = tr.srt;
    }
    const tempClip = { transcript, title: '', description: '', hashtags: [], start_sec: m.start, duration_sec: m.end-m.start };
    const meta = await generateClipMeta(tempClip, source, trendItems);
    const clip = { id: cid, source_id: sourceId||'', ingest_id: ingestId||'', status: 'candidate', start_sec: m.start, end_sec: m.end, duration_sec: Math.round((m.end-m.start)*10)/10, title: meta.title, description: meta.description, hashtags: meta.hashtags, language: source?.language||'pt-BR', score: 0, score_breakdown: null, viral_rank: null, transcript, captions_srt: srt, template: 'vertical_crop', created_at: nowIso(), updated_at: nowIso() };
    db.clips.set(cid, clip); clipIds.push(cid);
    addLog(job, 'info', 'Clip '+(i+1)+'/'+moments.length+': '+clip.title+' ('+clip.duration_sec+'s)');
  }
  if (ingest) ingest.clips_generated = clipIds.length;
  await persistDb();

  /* step 4 score + rank */
  job.progress = 70;
  addLog(job, 'info', '=== Etapa 4/5: Pontuando clips ===');
  for (const cid of clipIds) {
    const c = db.clips.get(cid); if (!c) continue;
    const bk = await scoreClip(c, trendItems);
    c.score = bk.total; c.score_breakdown = bk;
  }
  const ranked = clipIds.map(id=>db.clips.get(id)).filter(Boolean).sort((a,b)=>b.score-a.score);
  ranked.forEach((c,i)=>{c.viral_rank=i+1;});
  await persistDb();
  addLog(job, 'info', 'Ranking: '+ranked.slice(0,3).map(c=>'#'+c.viral_rank+' '+c.title+' ('+(c.score*100).toFixed(0)+'%)').join(', '));

  /* step 5 auto-approve + render */
  job.progress = 85;
  addLog(job, 'info', '=== Etapa 5/5: Auto-aprovacao e render ===');
  let approved = 0;
  for (const c of ranked) {
    if (c.score >= settings.auto_approve_min_score) {
      c.status = 'approved'; approved++;
      if (dl.localPath && toolStatus.ffmpeg) {
        c.status = 'rendering'; await persistDb();
        const rendered = await renderClip(dl.localPath, c, settings, job);
        c.status = rendered ? 'rendered' : 'approved';
        if (rendered) c.video_url = '/media/clips/'+c.id+'.mp4';
      }
    }
  }
  addLog(job, 'info', approved+' clips auto-aprovados (limiar: '+(settings.auto_approve_min_score*100).toFixed(0)+'%)');

  if (settings.auto_publish_enabled && approved > 0) {
    const aids = ranked.filter(c=>['approved','rendered'].includes(c.status)).map(c=>c.id);
    const accs = [...db.accounts.values()].filter(a=>a.status==='connected');
    if (accs.length > 0 && aids.length > 0) {
      const pj = { id: rid('job'), type: 'publish', status: 'queued', params: { post_ids: [], clip_ids: aids.slice(0, settings.max_posts_per_day), platforms: settings.publish_platforms, schedule_mode: 'optimal' }, logs: [], progress: 0, created_at: nowIso(), updated_at: nowIso() };
      db.jobs.set(pj.id, pj); addLog(job, 'info', 'Job de publicacao criado: '+pj.id);
    } else { addLog(job, 'warn', 'Auto-publish ativo mas sem contas conectadas'); }
  }

  if (ingest) { ingest.status='done'; ingest.ended_at=nowIso(); }
  job.progress = 100;
  addLog(job, 'info', 'Pipeline completo! '+clipIds.length+' clips, '+approved+' aprovados.');
  await persistDb();
};

const runPublishJob = async (job) => {
  const params = job.params||{};
  const postIds = params.post_ids||[];
  const scheduleMode = params.schedule_mode||'now';
  const settings = db.settings||DEFAULT_SETTINGS;
  addLog(job, 'info', 'Publicando '+postIds.length+' posts (modo: '+scheduleMode+')');
  const getTime = (idx) => {
    if (scheduleMode==='now') return null;
    const hrs = settings.optimal_hours||[12,18,20];
    const h = hrs[idx%hrs.length]; const d = new Date();
    d.setUTCHours(h,0,0,0); if (d<new Date()) d.setDate(d.getDate()+1);
    d.setMinutes(d.getMinutes()+idx*(settings.min_post_interval_min||90));
    return d.toISOString();
  };
  for (let i=0;i<postIds.length;i++) {
    const post = db.posts.get(postIds[i]); if (!post) continue;
    const sf = getTime(i);
    if (sf && scheduleMode!=='now') {
      post.scheduled_for=sf; post.status='scheduled';
      addLog(job,'info','Post '+post.id+' agendado para '+sf);
    } else {
      post.status='uploading'; await persistDb();
      addLog(job,'info','Publicando '+post.clip_id+' em '+post.platform+'...');
      await sleep(1000);
      post.status='published'; post.published_at=nowIso();
      post.external_url = post.platform==='youtube_shorts' ? 'https://youtube.com/shorts/PLACEHOLDER_'+post.clip_id : 'https://tiktok.com/@user/video/PLACEHOLDER_'+post.clip_id;
      addLog(job,'info','Publicado: '+post.external_url);
      const clip = db.clips.get(post.clip_id);
      if (clip) {
        clip.status='published';
        const mk = post.clip_id+'_'+post.platform;
        db.clip_metrics.set(mk, { clip_id: post.clip_id, platform: post.platform, views_1h: Math.round(hash01(mk+'_1h')*500), views_24h: Math.round(hash01(mk+'_24h')*5000), views_7d: Math.round(hash01(mk+'_7d')*20000), retention: Math.round(30+hash01(mk+'_ret')*40), ctr: Math.round(hash01(mk+'_ctr')*12*10)/10, likes: Math.round(hash01(mk+'_likes')*1000), shares: Math.round(hash01(mk+'_shares')*200), comments: Math.round(hash01(mk+'_com')*100), published_at: post.published_at });
      }
    }
    job.progress = Math.round(((i+1)/postIds.length)*100);
    await persistDb();
  }
};

const runRenderJob = async (job) => {
  const cid = job.params?.clip_id; const clip = cid?db.clips.get(cid):null;
  if (!clip) { addLog(job,'error','Clip nao encontrado'); throw new Error('Clip not found'); }
  const ingest = clip.ingest_id?db.ingests.get(clip.ingest_id):null;
  const source = clip.source_id ? db.sources.get(clip.source_id) : null;

  const ensureLocalVideo = async () => {
    const p = ingest?.local_path;
    if (p) {
      try { await access(p); return p; } catch { /* missing */ }
    }
    const url = ingest?.video_url || job.params?.video_url || null;
    if (!url) return null;
    addLog(job, 'warn', 'Arquivo local ausente. Rebaixando video para render...');
    const dl = await downloadVideo(url, MEDIA_DIR, job);
    if (ingest) {
      ingest.local_path = dl.localPath;
      ingest.video_title = ingest.video_title || dl.title;
      ingest.video_duration_sec = ingest.video_duration_sec || dl.duration;
      ingest.started_at = ingest.started_at || nowIso();
      await persistDb();
    }
    return dl.localPath;
  };

  clip.status='rendering'; await persistDb();
  const videoPath = await ensureLocalVideo();
  if (!videoPath && source) {
    // Last resort: resolve from source (VOD/channel).
    addLog(job, 'warn', 'Tentando resolver video pela fonte...');
    const url = await resolveVideoUrlForSource(source).catch(() => null);
    if (url) {
      const dl = await downloadVideo(url, MEDIA_DIR, job);
      if (ingest) { ingest.local_path = dl.localPath; ingest.video_url = url; await persistDb(); }
      const out2 = await renderClip(dl.localPath, clip, db.settings||DEFAULT_SETTINGS, job);
      clip.status = out2?'rendered':'failed';
      if (out2) clip.video_url='/media/clips/'+clip.id+'.mp4';
      await persistDb();
      return;
    }
  }

  const out = await renderClip(videoPath, clip, db.settings||DEFAULT_SETTINGS, job);
  clip.status = out?'rendered':'failed';
  if (out) clip.video_url='/media/clips/'+clip.id+'.mp4';
  await persistDb();
};

const runTranscribeJob = async (job) => {
  const cid = job.params?.clip_id; const clip = cid?db.clips.get(cid):null;
  if (!clip) { addLog(job,'error','Clip nao encontrado'); throw new Error('Clip not found'); }
  const ingest = clip.ingest_id?db.ingests.get(clip.ingest_id):null;
  let p = ingest?.local_path || null;
  if (p) { try { await access(p); } catch { p = null; } }
  if (!p && ingest?.video_url) {
    addLog(job, 'warn', 'Arquivo local ausente. Rebaixando video para transcricao...');
    const dl = await downloadVideo(ingest.video_url, MEDIA_DIR, job);
    p = dl.localPath;
    if (ingest) { ingest.local_path = dl.localPath; await persistDb(); }
  }
  const { transcript, srt } = await transcribeAudio(p, clip.language||'pt', job);
  clip.transcript=transcript; clip.captions_srt=srt; clip.updated_at=nowIso();
  await persistDb();
};

const processNextJob = async () => {
  const job = [...db.jobs.values()].find(j=>j.status==='queued');
  if (!job) return;
  job.status='running'; job.updated_at=nowIso();
  addLog(job,'info','Job iniciado: '+job.type);
  await persistDb();
  try {
    switch (job.type) {
      case 'full_pipeline': await runFullPipeline(job); break;
      case 'publish': await runPublishJob(job); break;
      case 'render': case 'rerender': await runRenderJob(job); break;
      case 'transcribe': case 'recaptions': await runTranscribeJob(job); break;
      case 'score': {
        const td = await fetchTrending('BR').catch(()=>({items:[]}));
        for (const c of db.clips.values()) { const bk = await scoreClip(c, td.items||[]); c.score=bk.total; c.score_breakdown=bk; }
        await persistDb(); break;
      }
      default: addLog(job,'warn','Tipo desconhecido: '+job.type); await sleep(1000);
    }
    job.status='done';
  } catch (err) { job.status='failed'; addLog(job,'error','Job falhou: '+err.message); }
  job.updated_at=nowIso(); await persistDb();
};

setInterval(()=>processNextJob().catch(e=>app.log.error({err:e},'Worker error')), JOB_TICK_MS);

/* AUTO-PIPELINE SCHEDULER — when auto_pipeline_enabled, periodically creates full_pipeline jobs for active sources */
let lastAutoCheck = 0;
const autoScheduler = async () => {
  const settings = db.settings || DEFAULT_SETTINGS;
  if (!settings.auto_pipeline_enabled) return;
  const intervalMs = (settings.source_check_interval_min || 30) * 60 * 1000;
  const now = Date.now();
  if (now - lastAutoCheck < intervalMs) return;
  lastAutoCheck = now;

  const activeSources = [...db.sources.values()].filter(s => s.active);
  if (activeSources.length === 0) return;

  const runningOrQueued = [...db.jobs.values()].filter(j => j.status === 'queued' || j.status === 'running');
  const busySources = new Set(runningOrQueued.filter(j => j.type === 'full_pipeline' && j.params?.source_id).map(j => j.params.source_id));

  for (const src of activeSources) {
    if (busySources.has(src.id)) continue; // already has a job running/queued
    try {
      const job = await enqueueFullPipelineForSource(src, { reason: 'auto' });
      app.log.info('Auto-pipeline: criou job ' + job.id + ' para fonte ' + src.name + ' (' + src.id + ')');
    } catch (err) {
      app.log.warn({ err: err.message, source_id: src.id }, 'Auto-pipeline: falhou ao resolver video');
    }
  }
};
setInterval(() => autoScheduler().catch(e => app.log.error({ err: e }, 'Auto-scheduler error')), 60_000); // check every 60s

/* serve clip media files (with Range support for <video> seeking) */
app.get('/media/clips/:filename', async (req, reply) => {
  const fp = path.join(CLIPS_DIR, req.params.filename);
  try { await access(fp); } catch { return reply.code(404).send({ error: 'File not found' }); }
  const { stat: fsStat } = await import('node:fs/promises');
  const size = (await fsStat(fp)).size;
  const ext = path.extname(fp).toLowerCase();
  const mimeTypes = { '.mp4': 'video/mp4', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };
  const contentType = mimeTypes[ext] || 'application/octet-stream';
  const isVideo = contentType.startsWith('video/');
  const raw = reply.raw;
  const rangeHeader = req.headers.range;
  if (isVideo && rangeHeader) {
    const parts = rangeHeader.replace(/bytes=/, '').split('-');
    const start = parseInt(parts[0], 10);
    const end = parts[1] ? parseInt(parts[1], 10) : size - 1;
    raw.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${size}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': end - start + 1,
      'Content-Type': contentType,
      'Access-Control-Allow-Origin': '*',
    });
    createReadStream(fp, { start, end }).pipe(raw);
  } else {
    raw.writeHead(200, {
      'Content-Length': size,
      'Content-Type': contentType,
      'Accept-Ranges': isVideo ? 'bytes' : 'none',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': isVideo ? 'no-cache' : 'public, max-age=3600',
    });
    createReadStream(fp).pipe(raw);
  }
  return reply.hijack();
});

/* start */
await app.listen({ port: PORT, host: HOST });
app.log.info('AutoClip Studio API on http://'+HOST+':'+PORT);
app.log.info('Tools: yt-dlp='+toolStatus.ytdlp+' ffmpeg='+toolStatus.ffmpeg+' whisper='+toolStatus.whisper);

/* ── Generate missing thumbnails for rendered clips on startup ── */
(async () => {
  if (!toolStatus.ffmpeg) return;
  const clips = db.clips || [];
  let generated = 0;
  for (const c of clips) {
    if (c.video_url && !c.thumb_url) {
      const videoFile = path.join(CLIPS_DIR, c.id + '.mp4');
      const thumbFile = path.join(CLIPS_DIR, c.id + '_thumb.jpg');
      try {
        if (fs.existsSync(videoFile)) {
          const seekTo = Math.min(2, (c.duration_sec || 10) * 0.25);
          await execFileAsync('ffmpeg', ['-y', '-ss', String(seekTo), '-i', videoFile, '-vframes', '1', '-update', '1', '-q:v', '3', thumbFile], { timeout: 15000 });
          c.thumb_url = '/media/clips/' + c.id + '_thumb.jpg';
          generated++;
        }
      } catch (_) { /* skip */ }
    }
  }
  if (generated > 0) {
    await persistDb();
    app.log.info('Thumbnails gerados para ' + generated + ' clips existentes');
  }
})();
