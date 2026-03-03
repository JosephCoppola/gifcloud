import type { Track } from '../services/jamendo';
import './NowPlaying.css';

interface Props {
  track: Track | null;
  onSkip: () => void;
  skipVoteActive: boolean;
}

export default function NowPlaying({ track, onSkip, skipVoteActive }: Props) {
  if (!track) return null;

  return (
    <div className="now-playing">
      <span>
        {track.name} &mdash; {track.artistName}
      </span>
      <div className="now-playing-actions">
        {track.shareUrl && (
          <a href={track.shareUrl} target="_blank" rel="noopener noreferrer">
            Jamendo
          </a>
        )}
        <button
          className="skip-btn"
          onClick={onSkip}
          disabled={skipVoteActive}
          title={skipVoteActive ? 'Vote in progress' : 'Vote to skip this track'}
        >
          Skip
        </button>
      </div>
    </div>
  );
}
