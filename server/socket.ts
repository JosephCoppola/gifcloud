import type { Server } from 'socket.io';
import { fetchTrackFromJamendo, type TrackResult } from './api.js';
import { GifPool } from './gifPool.js';
import { createLogger } from './logger.js';

const log = createLogger('socket');

interface Suggestion {
  name: string;
  votes: number;
}

let userCount = 0;

const gifSuggestions: Suggestion[] = [
  { name: 'Robots', votes: 5 },
  { name: 'Cats', votes: 7 },
  { name: 'Space', votes: 10 },
];

const musicSuggestions: Suggestion[] = [
  { name: 'STRFKR', votes: 6 },
  { name: 'Tame Impala', votes: 9 },
  { name: 'Ambient Electronic', votes: 11 },
];

// Server-authoritative media state
let currentMusicTopic = '';
let currentTrack: TrackResult | null = null;
let songTimer: ReturnType<typeof setTimeout> | null = null;
let trackStartedAt: number | null = null; // Date.now() when current track began
let trackLoading = false;

// Initialized lazily in configureSockets once we have the io reference
let gifPool: GifPool;

// Skip vote state
const SKIP_VOTE_TIMEOUT_MS = 20_000;
let activeSkipVote: {
  yesVotes: Set<string>;
  noVotes: Set<string>;
  timer: ReturnType<typeof setTimeout>;
} | null = null;

function sanitize(raw: unknown): string {
  return String(raw ?? '').trim().slice(0, 100);
}

function findTop(list: Suggestion[]): Suggestion | null {
  if (list.length === 0) return null;
  return list.reduce((top, s) => (s.votes > top.votes ? s : top), list[0]);
}

function buildMediaState() {
  return {
    gifs: gifPool ? gifPool.getActive() : [],
    track: currentTrack,
    gifTopic: gifPool ? gifPool.getTopic() : '',
    musicTopic: currentMusicTopic,
    trackElapsed: trackStartedAt != null ? (Date.now() - trackStartedAt) / 1000 : 0,
  };
}

async function loadAndBroadcastGifs(io: Server, topic: string): Promise<void> {
  log.info('Loading GIFs for topic=%s', topic);
  try {
    await gifPool.init(topic);
    const count = gifPool.getActive().length;
    if (count === 0) {
      log.warn('No GIFs returned for topic=%s', topic);
      return;
    }
    log.info('Broadcasting %d GIFs for topic=%s', count, topic);
    io.emit('mediaState', buildMediaState());
  } catch (err) {
    log.error('Failed to load GIFs for topic=%s', topic, err);
  }
}

async function loadAndBroadcastTrack(io: Server, query: string): Promise<void> {
  if (trackLoading) {
    log.debug('Track load already in progress, skipping query=%s', query);
    return;
  }
  trackLoading = true;
  log.info('Loading track for query=%s', query);

  cancelSkipVote(io);

  if (songTimer) {
    clearTimeout(songTimer);
    songTimer = null;
  }

  try {
    const track = await fetchTrackFromJamendo(query);
    if (!track) {
      log.warn('No track returned for query=%s', query);
      return;
    }
    currentTrack = track;
    currentMusicTopic = query;

    // Also refresh GIFs on each song transition
    const gifTopic = findTop(gifSuggestions)?.name || gifPool.getTopic();
    if (gifTopic) {
      try {
        await gifPool.init(gifTopic);
      } catch (err) {
        log.error('Failed to refresh GIFs on track change topic=%s', gifTopic, err);
      }
    }

    trackStartedAt = Date.now();
    log.info('Broadcasting track "%s" (%ds) for query=%s', track.name, track.duration, query);
    io.emit('mediaState', buildMediaState());

    // Schedule next track when this one ends
    log.debug('Next track scheduled in %ds', track.duration);
    songTimer = setTimeout(() => {
      songTimer = null;
      log.info('Track ended naturally, loading next');
      const topMusic = findTop(musicSuggestions);
      if (topMusic) {
        loadAndBroadcastTrack(io, topMusic.name);
      }
    }, track.duration * 1000);
  } catch (err) {
    log.error('Failed to load track for query=%s', query, err);
  } finally {
    trackLoading = false;
    // Re-check if leader changed while we were fetching
    const top = findTop(musicSuggestions);
    if (top && top.name !== currentMusicTopic) {
      loadAndBroadcastTrack(io, top.name);
    }
  }
}

function broadcastSkipVoteState(io: Server): void {
  if (!activeSkipVote) {
    io.emit('skipVoteUpdate', null);
    return;
  }
  const totalUsers = userCount;
  const needed = Math.floor(totalUsers / 2) + 1;
  io.emit('skipVoteUpdate', {
    yesCount: activeSkipVote.yesVotes.size,
    noCount: activeSkipVote.noVotes.size,
    needed,
    totalUsers,
  });
}

function resolveSkipVote(io: Server): void {
  if (!activeSkipVote) return;
  const totalUsers = userCount;
  const needed = Math.floor(totalUsers / 2) + 1;
  const yesCount = activeSkipVote.yesVotes.size;
  const noCount = activeSkipVote.noVotes.size;
  const maxPossibleYes = totalUsers - noCount;

  if (yesCount >= needed) {
    log.info('Skip vote passed (%d/%d needed)', yesCount, needed);
    cancelSkipVote(io);
    io.emit('skipVoteResult', { passed: true });
    const topMusic = findTop(musicSuggestions);
    if (topMusic) loadAndBroadcastTrack(io, topMusic.name);
  } else if (maxPossibleYes < needed) {
    log.info('Skip vote failed — not enough remaining voters (%d yes, %d no, %d needed)', yesCount, noCount, needed);
    cancelSkipVote(io);
    io.emit('skipVoteResult', { passed: false });
  }
}

function cancelSkipVote(io: Server): void {
  if (!activeSkipVote) return;
  log.debug('Cancelling active skip vote');
  clearTimeout(activeSkipVote.timer);
  activeSkipVote = null;
  broadcastSkipVoteState(io);
}

export function configureSockets(io: Server): void {
  gifPool = new GifPool((gifs) => {
    // Broadcast updated pool on each rotation (same topic, new GIFs)
    io.emit('mediaState', buildMediaState());
  });

  io.on('connection', (socket) => {
    userCount++;
    log.info('Client connected id=%s users=%d', socket.id, userCount);
    io.emit('userCount', userCount);

    // Send current suggestions and media state to the new client
    socket.emit('gifSuggestions', gifSuggestions);
    socket.emit('musicSuggestions', musicSuggestions);
    socket.emit('mediaState', buildMediaState());

    // Send current skip vote state if one is active
    if (activeSkipVote) {
      const totalUsers = userCount;
      const needed = Math.floor(totalUsers / 2) + 1;
      socket.emit('skipVoteUpdate', {
        yesCount: activeSkipVote.yesVotes.size,
        noCount: activeSkipVote.noVotes.size,
        needed,
        totalUsers,
      });
    }

    // Voting
    socket.on('voteGif', (raw: unknown) => {
      const name = sanitize(raw);
      const s = gifSuggestions.find((s) => s.name === name);
      if (s) {
        s.votes++;
        log.info('voteGif name=%s votes=%d id=%s', name, s.votes, socket.id);
        io.emit('gifSuggestions', gifSuggestions);
        const top = findTop(gifSuggestions);
        if (top && top.name !== gifPool.getTopic()) {
          loadAndBroadcastGifs(io, top.name);
        }
      }
    });

    socket.on('voteMusic', (raw: unknown) => {
      const name = sanitize(raw);
      const s = musicSuggestions.find((s) => s.name === name);
      if (s) {
        s.votes++;
        log.info('voteMusic name=%s votes=%d id=%s', name, s.votes, socket.id);
        io.emit('musicSuggestions', musicSuggestions);
        const top = findTop(musicSuggestions);
        if (top && top.name !== currentMusicTopic) {
          loadAndBroadcastTrack(io, top.name);
        }
      }
    });

    // New suggestions
    socket.on('suggestGif', (raw: unknown) => {
      const name = sanitize(raw);
      if (!name || gifSuggestions.some((s) => s.name === name)) return;
      log.info('suggestGif name=%s id=%s', name, socket.id);
      gifSuggestions.push({ name, votes: 1 });
      io.emit('gifSuggestions', gifSuggestions);
      const top = findTop(gifSuggestions);
      if (top && top.name !== gifPool.getTopic()) {
        loadAndBroadcastGifs(io, top.name);
      }
    });

    socket.on('suggestMusic', (raw: unknown) => {
      const name = sanitize(raw);
      if (!name || musicSuggestions.some((s) => s.name === name)) return;
      log.info('suggestMusic name=%s id=%s', name, socket.id);
      musicSuggestions.push({ name, votes: 1 });
      io.emit('musicSuggestions', musicSuggestions);
      const top = findTop(musicSuggestions);
      if (top && top.name !== currentMusicTopic) {
        loadAndBroadcastTrack(io, top.name);
      }
    });

    // Skip vote
    socket.on('initiateSkipVote', () => {
      if (activeSkipVote) {
        log.debug('Skip vote already in progress, ignoring id=%s', socket.id);
        return;
      }
      if (userCount <= 1) {
        log.info('Single-user skip — auto-passing id=%s', socket.id);
        io.emit('skipVoteResult', { passed: true });
        const topMusic = findTop(musicSuggestions);
        if (topMusic) loadAndBroadcastTrack(io, topMusic.name);
        return;
      }
      log.info('Skip vote initiated by id=%s users=%d', socket.id, userCount);
      activeSkipVote = {
        yesVotes: new Set([socket.id]),
        noVotes: new Set(),
        timer: setTimeout(() => {
          log.info('Skip vote timed out after %dms', SKIP_VOTE_TIMEOUT_MS);
          activeSkipVote = null;
          io.emit('skipVoteResult', { passed: false });
          broadcastSkipVoteState(io);
        }, SKIP_VOTE_TIMEOUT_MS),
      };
      broadcastSkipVoteState(io);
      resolveSkipVote(io);
    });

    socket.on('castSkipVote', (vote: unknown) => {
      if (!activeSkipVote) return;
      const v = String(vote);
      if (v !== 'yes' && v !== 'no') return;
      log.info('castSkipVote vote=%s id=%s', v, socket.id);
      // Remove from both sets first (last vote wins)
      activeSkipVote.yesVotes.delete(socket.id);
      activeSkipVote.noVotes.delete(socket.id);
      if (v === 'yes') {
        activeSkipVote.yesVotes.add(socket.id);
      } else {
        activeSkipVote.noVotes.add(socket.id);
      }
      broadcastSkipVoteState(io);
      resolveSkipVote(io);
    });

    // Client reports audio ended naturally
    socket.on('trackEnded', () => {
      log.debug('Client reported trackEnded id=%s', socket.id);
      if (songTimer) return; // new track already scheduled
      log.info('Track ended via client report, loading next');
      const topMusic = findTop(musicSuggestions);
      if (topMusic) {
        loadAndBroadcastTrack(io, topMusic.name);
      }
    });

    socket.on('disconnect', () => {
      userCount--;
      log.info('Client disconnected id=%s users=%d', socket.id, userCount);
      io.emit('userCount', userCount);

      // Remove from active skip vote and re-evaluate
      if (activeSkipVote) {
        activeSkipVote.yesVotes.delete(socket.id);
        activeSkipVote.noVotes.delete(socket.id);
        broadcastSkipVoteState(io);
        resolveSkipVote(io);
      }

      // No clients left — pause everything
      if (userCount <= 0) {
        log.info('No clients connected, pausing media');
        if (songTimer) {
          clearTimeout(songTimer);
          songTimer = null;
        }
        gifPool.stop();
        cancelSkipVote(io);
      }
    });

    // First client triggers initial media load
    if (userCount === 1) {
      log.info('First client connected, starting media');
      const topGif = findTop(gifSuggestions);
      const topMusic = findTop(musicSuggestions);
      if (topGif) loadAndBroadcastGifs(io, topGif.name);
      if (topMusic) loadAndBroadcastTrack(io, topMusic.name);
    }
  });
}
