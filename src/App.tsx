import { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import StartOverlay from './components/StartOverlay';
import GifVisualizer from './components/GifVisualizer';
import AudioCanvas from './components/AudioCanvas';
import VotingPanel from './components/VotingPanel';
import PatternSelector from './components/PatternSelector';
import NowPlaying from './components/NowPlaying';
import SkipVoteNotification from './components/SkipVoteNotification';
import { useSocket, type MediaState } from './hooks/useSocket';
import { useAudioAnalyser } from './hooks/useAudioAnalyser';
import { useBeatDetector } from './hooks/useBeatDetector';
import { patternRegistry } from './visualizers/registry';
import type { Track } from './services/jamendo';

export default function App() {
  const [started, setStarted] = useState(false);
  const [gifs, setGifs] = useState<string[]>([]);
  const [gifIndex, setGifIndex] = useState(0);
  const [track, setTrack] = useState<Track | null>(null);
  const [gifTopic, setGifTopic] = useState('');
  const [musicQuery, setMusicQuery] = useState('');

  const audioRef = useRef<HTMLAudioElement>(null);
  const lastKickRef = useRef(0);
  const startedRef = useRef(false);
  // Track when we last received mediaState so handleStart can compute accurate elapsed time
  const trackSyncRef = useRef<{ elapsed: number; receivedAt: number } | null>(null);

  const seekAndPlay = (audio: HTMLAudioElement, url: string, elapsed: number) => {
    audio.src = url;
    if (elapsed > 0) {
      const seekOnce = () => {
        audio.currentTime = elapsed;
        audio.removeEventListener('loadedmetadata', seekOnce);
      };
      audio.addEventListener('loadedmetadata', seekOnce);
    }
    audio.play().catch(() => {});
  };

  const handleMediaState = useCallback((state: MediaState) => {
    if (state.gifs.length) {
      setGifs(state.gifs);
      setGifTopic(prev => {
        if (state.gifTopic !== prev) {
          setGifIndex(0);
        } else {
          setGifIndex(i => i % state.gifs.length);
        }
        return state.gifTopic;
      });
    }
    if (state.track) {
      setTrack(state.track);
      setMusicQuery(state.musicTopic);
      const elapsed = state.trackElapsed ?? 0;
      trackSyncRef.current = { elapsed, receivedAt: Date.now() };
      if (audioRef.current && startedRef.current) {
        seekAndPlay(audioRef.current, state.track.audio, elapsed);
      }
    }
  }, []);

  const {
    gifSuggestions,
    musicSuggestions,
    userCount,
    voteGif,
    voteMusic,
    suggestGif,
    suggestMusic,
    trackEnded,
    skipVote,
    skipVoteResult,
    initiateSkipVote,
    castSkipVote,
  } = useSocket(handleMediaState);

  const analyser = useAudioAnalyser(audioRef, started);

  const onKick = useCallback(() => {
    lastKickRef.current = Date.now();
    setGifIndex((i) => (gifs.length ? (i + 1) % gifs.length : 0));
  }, [gifs.length]);

  useBeatDetector(analyser, onKick);

  const [activeIds, setActiveIds] = useState<Set<string>>(() => new Set(['barBounce']));

  const handleTogglePattern = useCallback((id: string) => {
    setActiveIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const patterns = useMemo(
    () =>
      patternRegistry
        .filter((e) => activeIds.has(e.id))
        .map((e) => e.create()),
    [activeIds]
  );

  // Fallback: cycle GIFs every 4s if no beat detected
  useEffect(() => {
    if (!started || !gifs.length) return;
    const id = setInterval(() => {
      if (Date.now() - lastKickRef.current > 4000) {
        setGifIndex((i) => (i + 1) % gifs.length);
      }
    }, 4000);
    return () => clearInterval(id);
  }, [started, gifs.length]);

  const handleStart = () => {
    setStarted(true);
    startedRef.current = true;
    if (audioRef.current && track) {
      // Compute how far into the track we should be, accounting for time on the overlay
      let elapsed = 0;
      if (trackSyncRef.current) {
        const drift = (Date.now() - trackSyncRef.current.receivedAt) / 1000;
        elapsed = trackSyncRef.current.elapsed + drift;
      }
      seekAndPlay(audioRef.current, track.audio, elapsed);
    }
  };

  return (
    <>
      {!started && <StartOverlay onStart={handleStart} />}

      <GifVisualizer url={gifs[gifIndex] ?? null} />
      <AudioCanvas analyser={analyser} patterns={patterns} />

      <audio ref={audioRef} crossOrigin="anonymous" onEnded={trackEnded} />

      {started && (
        <>
          <div className="top-bar">
            <VotingPanel
              label="GIFs"
              currentName={gifTopic}
              suggestions={gifSuggestions}
              onVote={voteGif}
              onSuggest={suggestGif}
              placeholder="Suggest a GIF topic..."
            />
            <VotingPanel
              label="Music"
              currentName={musicQuery}
              suggestions={musicSuggestions}
              onVote={voteMusic}
              onSuggest={suggestMusic}
              placeholder="Suggest an artist..."
            />
            <PatternSelector activeIds={activeIds} onToggle={handleTogglePattern} />
            <span className="user-count">{userCount} online</span>
          </div>
          <NowPlaying
            track={track}
            onSkip={initiateSkipVote}
            skipVoteActive={skipVote !== null}
          />
          {skipVote && (
            <SkipVoteNotification vote={skipVote} onCast={castSkipVote} />
          )}
          {skipVoteResult && (
            <div className={`skip-toast ${skipVoteResult.passed ? 'skip-toast-pass' : 'skip-toast-fail'}`}>
              {skipVoteResult.passed ? 'Skipping...' : 'Skip vote failed'}
            </div>
          )}
        </>
      )}
    </>
  );
}
