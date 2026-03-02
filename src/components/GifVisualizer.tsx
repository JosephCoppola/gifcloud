import './GifVisualizer.css';

interface Props {
  url: string | null;
}

export default function GifVisualizer({ url }: Props) {
  return (
    <div
      className="gif-visualizer"
      style={url ? { backgroundImage: `url(${url})` } : undefined}
    />
  );
}
