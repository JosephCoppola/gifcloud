import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { createLogger } from './logger.js';

const log = createLogger('cache');

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes}B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)}KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)}MB`;
}

const CACHE_DIR = path.resolve('.cache/media');
const MANIFEST_PATH = path.resolve('.cache/manifest.json');
const MAX_CACHE_BYTES =
  parseInt(process.env.CACHE_MAX_MB || '500', 10) * 1024 * 1024;

interface CacheEntry {
  hash: string;
  url: string;
  size: number;
  contentType: string;
  accessedAt: number;
}

class MediaCache {
  private entries = new Map<string, CacheEntry>();
  private totalSize = 0;

  constructor() {
    fs.mkdirSync(CACHE_DIR, { recursive: true });
    this.loadManifest();
  }

  private loadManifest(): void {
    try {
      const raw = fs.readFileSync(MANIFEST_PATH, 'utf-8');
      const items: CacheEntry[] = JSON.parse(raw);
      let skipped = 0;
      for (const entry of items) {
        if (fs.existsSync(path.join(CACHE_DIR, entry.hash))) {
          this.entries.set(entry.hash, entry);
          this.totalSize += entry.size;
        } else {
          skipped++;
        }
      }
      log.info(
        'Loaded manifest: %d entries, %s total, %d missing files skipped',
        this.entries.size,
        formatBytes(this.totalSize),
        skipped,
      );
    } catch {
      log.info('No existing manifest — starting fresh');
    }
  }

  private saveManifest(): void {
    fs.mkdirSync(path.dirname(MANIFEST_PATH), { recursive: true });
    fs.writeFileSync(
      MANIFEST_PATH,
      JSON.stringify([...this.entries.values()])
    );
  }

  hashUrl(url: string): string {
    return crypto.createHash('sha256').update(url).digest('hex').slice(0, 16);
  }

  has(hash: string): boolean {
    return (
      this.entries.has(hash) && fs.existsSync(path.join(CACHE_DIR, hash))
    );
  }

  getPath(hash: string): string | null {
    const entry = this.entries.get(hash);
    if (!entry) return null;
    const filePath = path.join(CACHE_DIR, hash);
    if (!fs.existsSync(filePath)) {
      log.warn('Cache file missing on disk hash=%s, removing entry', hash);
      this.totalSize -= entry.size;
      this.entries.delete(hash);
      this.saveManifest();
      return null;
    }
    entry.accessedAt = Date.now();
    return filePath;
  }

  getContentType(hash: string): string {
    return this.entries.get(hash)?.contentType || 'application/octet-stream';
  }

  async store(url: string): Promise<string> {
    const hash = this.hashUrl(url);
    if (this.has(hash)) {
      log.debug('Cache hit hash=%s', hash);
      const entry = this.entries.get(hash)!;
      entry.accessedAt = Date.now();
      return hash;
    }

    log.debug('Cache miss, fetching url=%s', url);
    const res = await fetch(url);
    if (!res.ok) {
      log.error('Fetch failed url=%s status=%d', url, res.status);
      throw new Error(`Fetch failed ${url}: ${res.status}`);
    }

    const buffer = Buffer.from(await res.arrayBuffer());
    const contentType =
      res.headers.get('content-type') || 'application/octet-stream';

    // Evict oldest entries until we have room
    while (
      this.totalSize + buffer.length > MAX_CACHE_BYTES &&
      this.entries.size > 0
    ) {
      this.evictOldest();
    }

    fs.writeFileSync(path.join(CACHE_DIR, hash), buffer);

    const entry: CacheEntry = {
      hash,
      url,
      size: buffer.length,
      contentType,
      accessedAt: Date.now(),
    };
    this.entries.set(hash, entry);
    this.totalSize += buffer.length;
    this.saveManifest();

    log.debug('Stored hash=%s size=%s type=%s', hash, formatBytes(buffer.length), contentType);
    return hash;
  }

  private evictOldest(): void {
    let oldest: CacheEntry | null = null;
    for (const entry of this.entries.values()) {
      if (!oldest || entry.accessedAt < oldest.accessedAt) {
        oldest = entry;
      }
    }
    if (oldest) {
      log.info('Evicting hash=%s size=%s (making room)', oldest.hash, formatBytes(oldest.size));
      try {
        fs.unlinkSync(path.join(CACHE_DIR, oldest.hash));
      } catch {
        // Already gone
      }
      this.totalSize -= oldest.size;
      this.entries.delete(oldest.hash);
    }
  }
}

export const cache = new MediaCache();
