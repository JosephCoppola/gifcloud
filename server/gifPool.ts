import { fetchGifsFromKlipy } from './api.js';

const POOL_SIZE = 25;
const ROTATION_INTERVAL_MS = 30_000;
const SWAP_COUNT = 10;
const COOLDOWN_MS = 120_000;

export class GifPool {
  private topic = '';
  private active: string[] = [];
  private cooldown = new Map<string, number>(); // url → re-eligible timestamp
  private seen = new Set<string>();
  private nextPage = 2;
  private rotationTimer: ReturnType<typeof setInterval> | null = null;
  private rotating = false;
  private onRotate: (gifs: string[]) => void;

  constructor(onRotate: (gifs: string[]) => void) {
    this.onRotate = onRotate;
  }

  async init(topic: string): Promise<void> {
    this.stop();
    this.topic = topic;
    this.active = [];
    this.cooldown.clear();
    this.seen.clear();
    this.nextPage = 2;
    this.rotating = false;

    const gifs = await fetchGifsFromKlipy(topic, 1);
    this.active = gifs.slice(0, POOL_SIZE);
    for (const url of this.active) this.seen.add(url);

    this.rotationTimer = setInterval(() => this.rotate(), ROTATION_INTERVAL_MS);
  }

  async rotate(): Promise<void> {
    if (this.rotating) return;
    this.rotating = true;

    try {
      // Fetch next page
      let freshGifs: string[] = [];
      try {
        freshGifs = await fetchGifsFromKlipy(this.topic, this.nextPage);
        this.nextPage++;
      } catch (err) {
        console.error('GifPool: fetch failed during rotation', err);
      }

      // Filter out URLs already active or in unexpired cooldown
      const now = Date.now();
      const newGifs = freshGifs.filter(
        (url) => !this.active.includes(url) && !this.isInCooldown(url, now)
      );
      for (const url of newGifs) this.seen.add(url);

      // Collect expired cooldown entries
      const recycled: string[] = [];
      for (const [url, expiresAt] of this.cooldown) {
        if (now >= expiresAt && !this.active.includes(url)) {
          recycled.push(url);
        }
      }
      for (const url of recycled) this.cooldown.delete(url);

      // Candidates: new GIFs first, then recycled
      const candidates = [...newGifs, ...recycled];

      if (candidates.length === 0) {
        // Nothing to swap — if API returned nothing, wrap page back
        if (freshGifs.length === 0) this.nextPage = 1;
        return;
      }

      const swapCount = Math.min(SWAP_COUNT, candidates.length, this.active.length);

      // Retire oldest GIFs (from front of active array) into cooldown
      const retired = this.active.splice(0, swapCount);
      for (const url of retired) {
        this.cooldown.set(url, now + COOLDOWN_MS);
      }

      // Inject candidates at the end
      const toInject = candidates.slice(0, swapCount);
      this.active.push(...toInject);

      // If API returned nothing new, wrap page for next cycle
      if (freshGifs.length === 0) this.nextPage = 1;

      this.onRotate(this.active);
    } finally {
      this.rotating = false;
    }
  }

  stop(): void {
    if (this.rotationTimer) {
      clearInterval(this.rotationTimer);
      this.rotationTimer = null;
    }
  }

  getActive(): string[] {
    return this.active;
  }

  getTopic(): string {
    return this.topic;
  }

  private isInCooldown(url: string, now: number): boolean {
    const expiresAt = this.cooldown.get(url);
    if (expiresAt === undefined) return false;
    if (now >= expiresAt) {
      this.cooldown.delete(url);
      return false;
    }
    return true;
  }
}
