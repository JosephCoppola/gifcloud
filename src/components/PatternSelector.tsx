import { patternRegistry } from '../visualizers/registry';
import { useDropdown } from '../hooks/useDropdown';
import './PatternSelector.css';

interface Props {
  activeIds: Set<string>;
  onToggle: (id: string) => void;
}

export default function PatternSelector({ activeIds, onToggle }: Props) {
  const { open, containerProps, onLabelClick } = useDropdown();

  return (
    <div className="pattern-selector" {...containerProps}>
      <span className="pattern-selector-label" onClick={onLabelClick}>
        VFX: {activeIds.size} active
      </span>
      {open && (
        <div className="pattern-dropdown">
          <div className="pattern-dropdown-inner">
            {patternRegistry.map((entry) => (
              <div
                key={entry.id}
                className="pattern-item"
                onClick={() => onToggle(entry.id)}
              >
                <span className="pattern-check">
                  {activeIds.has(entry.id) ? '\u2713' : ''}
                </span>
                <span>{entry.name}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
