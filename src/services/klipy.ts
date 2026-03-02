export async function fetchGifs(query: string): Promise<string[]> {
  try {
    const res = await fetch(`/api/gifs?q=${encodeURIComponent(query)}`);
    const data = await res.json();
    return data.gifs ?? [];
  } catch (err) {
    console.error('Failed to fetch GIFs:', err);
    return [];
  }
}
