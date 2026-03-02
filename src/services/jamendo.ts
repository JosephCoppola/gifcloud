export interface Track {
  name: string;
  artistName: string;
  audio: string;
  shareUrl: string;
  duration: number;
}

export async function fetchTracks(query: string): Promise<Track | null> {
  try {
    const res = await fetch(`/api/tracks?q=${encodeURIComponent(query)}`);
    const data = await res.json();
    return data.track ?? null;
  } catch (err) {
    console.error('Failed to fetch tracks:', err);
    return null;
  }
}
