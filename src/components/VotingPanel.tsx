import { useState, type FormEvent } from 'react';
import { useDropdown } from '../hooks/useDropdown';
import './VotingPanel.css';

interface Suggestion {
  name: string;
  votes: number;
}

interface Props {
  label: string;
  currentName: string;
  suggestions: Suggestion[];
  onVote: (name: string) => void;
  onSuggest: (name: string) => void;
  placeholder: string;
}

export default function VotingPanel({
  label,
  currentName,
  suggestions,
  onVote,
  onSuggest,
  placeholder,
}: Props) {
  const { open, containerProps, onLabelClick } = useDropdown();
  const [input, setInput] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const val = input.trim();
    if (val) {
      onSuggest(val);
      setInput('');
    }
  };

  return (
    <div className="voting-panel" {...containerProps}>
      <span className="voting-label" onClick={onLabelClick}>
        {label}: <strong>{currentName}</strong>
      </span>

      {open && (
        <div className="voting-dropdown">
          <div className="voting-dropdown-inner">
            <ul>
              {suggestions.map((s) => (
                <li key={s.name} onClick={() => onVote(s.name)}>
                  <span className="suggestion-name">{s.name}</span>
                  <span className="suggestion-votes">{s.votes}</span>
                </li>
              ))}
            </ul>
            <form onSubmit={handleSubmit}>
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={placeholder}
                maxLength={100}
              />
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
