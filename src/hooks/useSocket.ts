import { useEffect, useRef, useState, useCallback } from 'react';
import { io, type Socket } from 'socket.io-client';
import type { Track } from '../services/jamendo';

interface Suggestion {
  name: string;
  votes: number;
}

export interface MediaState {
  gifs: string[];
  track: Track | null;
  gifTopic: string;
  musicTopic: string;
  trackElapsed: number;
}

export interface SkipVoteState {
  yesCount: number;
  noCount: number;
  needed: number;
  totalUsers: number;
}

export function useSocket(onMediaState: (state: MediaState) => void) {
  const socketRef = useRef<Socket | null>(null);
  const [gifSuggestions, setGifSuggestions] = useState<Suggestion[]>([]);
  const [musicSuggestions, setMusicSuggestions] = useState<Suggestion[]>([]);
  const [userCount, setUserCount] = useState(0);
  const [skipVote, setSkipVote] = useState<SkipVoteState | null>(null);
  const [skipVoteResult, setSkipVoteResult] = useState<{ passed: boolean } | null>(null);

  // Keep latest callback in a ref so socket listener always calls current version
  const onMediaStateRef = useRef(onMediaState);
  useEffect(() => {
    onMediaStateRef.current = onMediaState;
  }, [onMediaState]);

  useEffect(() => {
    const socket = io();
    socketRef.current = socket;

    socket.on('gifSuggestions', (data: Suggestion[]) =>
      setGifSuggestions(data)
    );
    socket.on('musicSuggestions', (data: Suggestion[]) =>
      setMusicSuggestions(data)
    );
    socket.on('userCount', (count: number) => setUserCount(count));
    socket.on('mediaState', (data: MediaState) => {
      onMediaStateRef.current(data);
    });
    socket.on('skipVoteUpdate', (data: SkipVoteState | null) => {
      setSkipVote(data);
    });
    socket.on('skipVoteResult', (data: { passed: boolean }) => {
      setSkipVoteResult(data);
      setTimeout(() => setSkipVoteResult(null), 3000);
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  const voteGif = useCallback(
    (name: string) => socketRef.current?.emit('voteGif', name),
    []
  );
  const voteMusic = useCallback(
    (name: string) => socketRef.current?.emit('voteMusic', name),
    []
  );
  const suggestGif = useCallback(
    (name: string) => socketRef.current?.emit('suggestGif', name),
    []
  );
  const suggestMusic = useCallback(
    (name: string) => socketRef.current?.emit('suggestMusic', name),
    []
  );
  const trackEnded = useCallback(
    () => socketRef.current?.emit('trackEnded'),
    []
  );
  const initiateSkipVote = useCallback(
    () => socketRef.current?.emit('initiateSkipVote'),
    []
  );
  const castSkipVote = useCallback(
    (vote: 'yes' | 'no') => socketRef.current?.emit('castSkipVote', vote),
    []
  );

  return {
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
  };
}
