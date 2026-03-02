import './StartOverlay.css';

interface Props {
  onStart: () => void;
}

export default function StartOverlay({ onStart }: Props) {
  return (
    <div className="start-overlay" onClick={onStart}>
      <h1>gifcloud</h1>
      <p>Tap anywhere to start</p>
    </div>
  );
}
