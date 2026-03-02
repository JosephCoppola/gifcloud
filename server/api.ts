import { Router, type Request, type Response } from 'express';
import { cache } from './cache.js';
import { createLogger } from './logger.js';

const log = createLogger('api');

const router = Router();

const JAMENDO_CLIENT_ID =
  process.env.JAMENDO_CLIENT_ID || '99bb7f6d';
const KLIPY_API_KEY = process.env.KLIPY_API_KEY || 'iTaHlb93Yxm9WKffcJ7Bm8hBpZMvWcY4bxhN67nNxVdPxQ2mupEG1BuihxifNSmn';

export interface TrackResult {
  name: string;
  artistName: string;
  audio: string;
  shareUrl: string;
  duration: number;
}

export async function fetchGifsFromKlipy(query: string, page = 1): Promise<string[]> {
  log.info('Fetching GIFs from Klipy query=%s page=%d', query, page);
  const url = `https://api.klipy.com/api/v1/${KLIPY_API_KEY}/gifs/search?q=${encodeURIComponent(query)}&per_page=25&page=${page}`;
  const apiRes = await fetch(url);
  const data = await apiRes.json();
  const gifs: Array<{ file?: Record<string, Record<string, { url?: string }>> }> =
    data.data?.data || [];

  const cached = await Promise.all(
    gifs.map(async (g) => {
      const variant = g.file?.md || g.file?.sm || g.file?.hd || g.file?.xs;
      const gifUrl = variant?.webp?.url || variant?.gif?.url;
      if (!gifUrl) return null;
      try {
        const hash = await cache.store(gifUrl);
        return `/api/media/${hash}`;
      } catch (err) {
        log.warn('Failed to cache GIF url=%s', gifUrl, err);
        return null;
      }
    })
  );

  const results = cached.filter((u): u is string => u !== null);
  log.info('Klipy returned %d GIFs, cached %d for query=%s', gifs.length, results.length, query);
  return results;
}

export async function fetchTrackFromJamendo(query: string): Promise<TrackResult | null> {
  log.info('Fetching track from Jamendo query=%s', query);
  const url = `https://api.jamendo.com/v3.0/tracks/?client_id=${JAMENDO_CLIENT_ID}&namesearch=${encodeURIComponent(query)}&format=json&limit=20`;
  const apiRes = await fetch(url);
  const data = await apiRes.json();
  const tracks: Array<{
    name: string;
    artist_name: string;
    audio: string;
    shareurl: string;
    duration: number;
  }> = data.results || [];

  if (tracks.length === 0) {
    log.warn('No tracks found for query=%s', query);
    return null;
  }

  const t = tracks[Math.floor(Math.random() * tracks.length)];
  const audioHash = await cache.store(t.audio);

  log.info('Selected track "%s" by %s (%ds) for query=%s', t.name, t.artist_name, t.duration, query);
  return {
    name: t.name,
    artistName: t.artist_name,
    audio: `/api/media/${audioHash}`,
    shareUrl: t.shareurl,
    duration: t.duration,
  };
}

// Fetch GIFs from Klipy, cache media, return proxy URLs
router.get('/api/gifs', async (req: Request, res: Response) => {
  const q = String(req.query.q || '');
  if (!q) {
    res.status(400).json({ error: 'Missing q parameter' });
    return;
  }

  try {
    log.debug('GET /api/gifs q=%s', q);
    const gifs = await fetchGifsFromKlipy(q);
    res.json({ gifs });
  } catch (err) {
    log.error('GET /api/gifs failed q=%s', q, err);
    res.status(502).json({ error: 'Failed to fetch GIFs' });
  }
});

// Fetch tracks from Jamendo, cache audio, return proxy URL
router.get('/api/tracks', async (req: Request, res: Response) => {
  const q = String(req.query.q || '');
  if (!q) {
    res.status(400).json({ error: 'Missing q parameter' });
    return;
  }

  try {
    log.debug('GET /api/tracks q=%s', q);
    const track = await fetchTrackFromJamendo(q);
    res.json({ track });
  } catch (err) {
    log.error('GET /api/tracks failed q=%s', q, err);
    res.status(502).json({ error: 'Failed to fetch tracks' });
  }
});

// Serve cached media files
router.get('/api/media/:hash', (req: Request, res: Response) => {
  const hash = String(req.params.hash);
  const filePath = cache.getPath(hash);
  if (!filePath) {
    log.warn('Media not found hash=%s', hash);
    res.status(404).json({ error: 'Not found' });
    return;
  }

  res.setHeader('Content-Type', cache.getContentType(hash));
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.sendFile(filePath, { dotfiles: 'allow' });
});

export default router;
