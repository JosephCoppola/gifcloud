import { useState } from 'react';
import type { SkipVoteState } from '../hooks/useSocket';
import './SkipVoteNotification.css';

interface Props {
  vote: SkipVoteState;
  onCast: (vote: 'yes' | 'no') => void;
}

export default function SkipVoteNotification({ vote, onCast }: Props) {
  const [voted, setVoted] = useState<'yes' | 'no' | null>(null);

  const handleVote = (v: 'yes' | 'no') => {
    setVoted(v);
    onCast(v);
  };

  return (
    <div className="skip-vote-notification">
      <div className="skip-vote-header">Skip this track?</div>
      <div className="skip-vote-counts">
        {vote.yesCount} yes / {vote.noCount} no (need {vote.needed})
      </div>
      {voted ? (
        <div className="skip-vote-voted">You voted {voted}</div>
      ) : (
        <div className="skip-vote-buttons">
          <button className="skip-vote-yes" onClick={() => handleVote('yes')}>
            Yes
          </button>
          <button className="skip-vote-no" onClick={() => handleVote('no')}>
            No
          </button>
        </div>
      )}
    </div>
  );
}
