import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { emotionMusicMap } from '../data/emotionMusicMap';
import {
  hasPlayableYoutubeId,
  normalizeEmotionLabel,
  moodShifterMap,
  type EmotionMood,
  type MusicMode,
  type Song,
} from '../types/music';
import type { AffectMetric } from '../types/vision';
import {
  AUTO_SWITCH_COOLDOWN_MS,
  INTENSE_CONFIDENCE_THRESHOLD,
  MIN_PLAY_LOCK_MS,
  SONG_FADE_IN_MS,
  SONG_FADE_OUT_MS,
  wait,
} from '../components/music/songTransition';

/* ─── Tuning constants ─── */

/** Minimum confidence (0-1) before a detected emotion is considered. */
const MIN_CONFIDENCE = 0.35;

/**
 * How long (ms) a candidate emotion must stay dominant before it is promoted
 * to the stable emotion that can trigger a song switch.
 */
const STABLE_EMOTION_DURATION_MS = 2000;

/**
 * The dominant emotion must lead the runner-up by at least this margin
 * (0-1 fraction) to be considered a genuine mood, preventing flip-flop
 * during mixed expressions.
 */
const MIN_EMOTION_MARGIN = 0.10;

/** Default song in the angry queue to prefer on first angry switch. */
const ANGRY_DEFAULT_SONG_ID = 'angry-1';

/* ─── Types ─── */

export type UseEmotionMusicControllerArgs = {
  detectedEmotion: string | null;
  confidence: number;
  faceDetected: boolean;
  affectMetrics: AffectMetric[];
  sessionActive: boolean;
};

type ApplyMoodOptions = {
  forceNewSong?: boolean;
  source: 'auto' | 'manual';
};

/* ─── Helpers ─── */

const normalizeConfidence = (confidence: number): number => {
  if (!Number.isFinite(confidence)) return 0;
  if (confidence > 1) return Math.max(0, Math.min(1, confidence / 100));
  return Math.max(0, Math.min(1, confidence));
};

function shuffleArray<T>(array: T[]): T[] {
  const copy = [...array];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Returns true when the highest-scoring metric leads the runner-up by at
 * least MIN_EMOTION_MARGIN, indicating a clear dominant expression.
 */
function hasStrongDominance(metrics: AffectMetric[]): boolean {
  if (metrics.length < 2) return true;
  const sorted = metrics.map((m) => m.value).sort((a, b) => b - a);
  return (sorted[0] - sorted[1]) / 100 >= MIN_EMOTION_MARGIN;
}

/* ─── Hook ─── */

export function useEmotionMusicController({
  detectedEmotion,
  confidence,
  faceDetected,
  affectMetrics,
  sessionActive,
}: UseEmotionMusicControllerArgs) {
  const detectedMood = useMemo(
    () => normalizeEmotionLabel(detectedEmotion),
    [detectedEmotion],
  );
  const normalizedConfidence = useMemo(
    () => normalizeConfidence(confidence),
    [confidence],
  );
  const initialSong = emotionMusicMap.neutral[0] ?? null;

  /* ─── Refs (mutable state that should NOT trigger re-renders) ─── */
  const candidateRef = useRef<{ mood: EmotionMood; startedAt: number } | null>(null);
  const currentMoodRef = useRef<EmotionMood>('neutral');
  const currentSongRef = useRef<Song | null>(initialSong);
  const failedSongIdsRef = useRef(new Set<string>());
  const autoplayBlockedRef = useRef(false);
  const userPausedRef = useRef(false);
  const isTransitioningRef = useRef(false);
  const lastAutoSwitchRef = useRef(Date.now() - AUTO_SWITCH_COOLDOWN_MS);
  const stableEmotionRef = useRef<EmotionMood | null>(null);
  const songQueuesRef = useRef<Record<EmotionMood, Song[]>>({
    happy: [], sad: [], angry: [], neutral: [], surprised: [],
  });
  const recentSongIdsRef = useRef<string[]>([]);
  const songStartedAtRef = useRef(0);

  /* ─── React state ─── */
  const [autoSyncEnabled, setAutoSyncEnabled] = useState(true);
  const [musicMode, setMusicMode] = useState<MusicMode>('match');
  const [currentMood, setCurrentMood] = useState<EmotionMood>('neutral');
  const [currentSong, setCurrentSong] = useState<Song | null>(initialSong);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [manualMood, setManualMoodState] = useState<EmotionMood | null>(null);
  const [stableEmotion, setStableEmotion] = useState<EmotionMood | null>(null);
  const [candidateMood, setCandidateMood] = useState<EmotionMood | null>(null);
  const [holdProgress, setHoldProgress] = useState(0);
  const [transitionMessage, setTransitionMessage] = useState('');

  /* Keep refs in sync with state */
  useEffect(() => { currentMoodRef.current = currentMood; }, [currentMood]);
  useEffect(() => { currentSongRef.current = currentSong; }, [currentSong]);
  useEffect(() => { stableEmotionRef.current = stableEmotion; }, [stableEmotion]);

  /* ─── Auto-start playback once session is active ─── */
  useEffect(() => {
    if (sessionActive && !userPausedRef.current && !autoplayBlockedRef.current) {
      setIsPlaying(true);
    }
  }, [sessionActive]);

  /* ─── Queue helpers ─── */

  const addToRecentHistory = useCallback((song: Song) => {
    const RECENT_HISTORY_LIMIT = 3;
    recentSongIdsRef.current = [
      song.id,
      ...recentSongIdsRef.current.filter((id) => id !== song.id),
    ].slice(0, RECENT_HISTORY_LIMIT);
  }, []);

  const getNextSongForMood = useCallback(
    (
      mood: EmotionMood,
      current: Song | null,
      failedIds: Set<string>,
      angryDefaultAvailable: boolean,
    ): Song | null => {
      const allSongs = emotionMusicMap[mood] ?? [];
      const playable = allSongs.filter((s) => !failedIds.has(s.id));

      if (playable.length === 0) return null;
      if (playable.length === 1) return playable[0];

      if (mood === 'angry' && angryDefaultAvailable && current?.id !== ANGRY_DEFAULT_SONG_ID) {
        const def = playable.find((s) => s.id === ANGRY_DEFAULT_SONG_ID);
        if (def) return def;
      }

      let queue = songQueuesRef.current[mood].filter((s) => !failedIds.has(s.id));

      if (queue.length === 0) {
        queue = shuffleArray(playable);

        if (current && queue[0]?.id === current.id) {
          const swap = queue.findIndex((s) => s.id !== current.id);
          if (swap > 0) [queue[0], queue[swap]] = [queue[swap], queue[0]];
        }

        if (queue.length > 1 && recentSongIdsRef.current.includes(queue[0].id)) {
          const swap = queue.findIndex(
            (s) => !recentSongIdsRef.current.includes(s.id) && s.id !== current?.id,
          );
          if (swap > 0) [queue[0], queue[swap]] = [queue[swap], queue[0]];
        }
      }

      let next = queue[0];
      if (current && next.id === current.id && queue.length > 1) {
        next = queue[1];
        queue = [queue[0], ...queue.slice(2)];
      } else {
        queue = queue.slice(1);
      }

      songQueuesRef.current[mood] = queue;
      return next;
    },
    [],
  );

  const shouldPreferAngryDefault = useCallback(
    () => !failedSongIdsRef.current.has(ANGRY_DEFAULT_SONG_ID),
    [],
  );

  /* ─── Song commit & transition ─── */

  const maybeStartPlayableSong = useCallback((song: Song | null) => {
    if (!hasPlayableYoutubeId(song)) {
      setIsPlaying(false);
      return;
    }
    if (!userPausedRef.current && !autoplayBlockedRef.current) {
      setIsPlaying(true);
    }
  }, []);

  const commitSongState = useCallback(
    (nextMood: EmotionMood, nextSong: Song | null) => {
      setCurrentMood(nextMood);
      setCurrentSong(nextSong);
      currentMoodRef.current = nextMood;
      currentSongRef.current = nextSong;
      songStartedAtRef.current = Date.now();
      if (nextSong) addToRecentHistory(nextSong);
      maybeStartPlayableSong(nextSong);
    },
    [addToRecentHistory, maybeStartPlayableSong],
  );

  const transitionToSong = useCallback(
    async (nextSong: Song | null, nextMood: EmotionMood) => {
      if (isTransitioningRef.current) return false;

      isTransitioningRef.current = true;
      setIsTransitioning(true);
      setTransitionMessage(
        `Switching to ${nextMood.toUpperCase()} mood...${nextSong?.title ? ` Loading ${nextSong.title}...` : ''}`,
      );

      try {
        // The dual-deck player handles the actual crossfade.
        // We just update state immediately and let the player react.
        commitSongState(nextMood, nextSong);

        // Wait for the player to finish its crossfade
        await wait(SONG_FADE_OUT_MS + SONG_FADE_IN_MS + 500);

        return true;
      } catch (error) {
        console.error('[Smart Song Transition Error]', error);
        commitSongState(nextMood, nextSong);
        return false;
      } finally {
        isTransitioningRef.current = false;
        setIsTransitioning(false);
        setTransitionMessage('');
      }
    },
    [commitSongState],
  );

  const applyMood = useCallback(
    (mood: EmotionMood, options: ApplyMoodOptions) => {
      if (isTransitioningRef.current) return false;

      const alreadyOnMood =
        currentMoodRef.current === mood && currentSongRef.current?.mood === mood;

      if (alreadyOnMood && !options.forceNewSong) return false;

      const nextSong = getNextSongForMood(
        mood,
        currentSongRef.current,
        failedSongIdsRef.current,
        mood === 'angry' && shouldPreferAngryDefault(),
      );

      void transitionToSong(nextSong, mood);
      return true;
    },
    [getNextSongForMood, shouldPreferAngryDefault, transitionToSong],
  );

  /* ─── Emotion tracking & stability ─── */

  // Track candidate emotion (must stay consistent for STABLE_EMOTION_DURATION_MS)
  useEffect(() => {
    if (!faceDetected || !detectedMood) {
      candidateRef.current = null;
      return;
    }
    if (normalizedConfidence < MIN_CONFIDENCE) {
      candidateRef.current = null;
      return;
    }
    if (!hasStrongDominance(affectMetrics)) {
      candidateRef.current = null;
      return;
    }
    if (candidateRef.current?.mood !== detectedMood) {
      candidateRef.current = { mood: detectedMood, startedAt: Date.now() };
    }
  }, [detectedMood, faceDetected, normalizedConfidence, affectMetrics]);

  // Promote candidate to stable emotion after sustained duration
  useEffect(() => {
    const interval = window.setInterval(() => {
      const candidate = candidateRef.current;
      if (!candidate) {
        setHoldProgress(0);
        setCandidateMood(null);
        if (stableEmotionRef.current !== null) setStableEmotion(null);
        return;
      }
      setCandidateMood(candidate.mood);
      const elapsed = Date.now() - candidate.startedAt;
      const progress = Math.min(1, elapsed / STABLE_EMOTION_DURATION_MS);
      setHoldProgress(progress);
      if (progress >= 1 && stableEmotionRef.current !== candidate.mood) {
        setStableEmotion(candidate.mood);
      }
    }, 100);
    return () => window.clearInterval(interval);
  }, []);

  const candidateTargetMood = useMemo(() => {
    if (!candidateMood) return null;
    return musicMode === 'shifter' ? moodShifterMap[candidateMood].target : candidateMood;
  }, [candidateMood, musicMode]);

  // Auto-switch music when stable emotion changes
  useEffect(() => {
    if (!autoSyncEnabled || manualMood || !stableEmotion || isTransitioning) return;

    const now = Date.now();
    const playbackElapsed = now - songStartedAtRef.current;

    // Intensity-based minimum play lock:
    // - Intense emotion (>75%): reduced lock (10s) so the user can override fast
    // - Normal emotion: full lock (30s) for uninterrupted listening
    const isIntense = normalizedConfidence >= INTENSE_CONFIDENCE_THRESHOLD;
    const effectiveLock = isIntense ? Math.round(MIN_PLAY_LOCK_MS / 3) : MIN_PLAY_LOCK_MS;

    const targetToSwitch = musicMode === 'shifter'
      ? moodShifterMap[stableEmotion].target
      : stableEmotion;

    const canSwitchMood =
      faceDetected &&
      normalizedConfidence >= MIN_CONFIDENCE &&
      targetToSwitch !== currentMoodRef.current &&
      !isTransitioningRef.current &&
      now - lastAutoSwitchRef.current >= AUTO_SWITCH_COOLDOWN_MS &&
      playbackElapsed >= effectiveLock;

    if (!canSwitchMood) return;

    const changed = applyMood(targetToSwitch, { source: 'auto' });
    if (changed) {
      lastAutoSwitchRef.current = now;
    }
  }, [
    applyMood,
    autoSyncEnabled,
    faceDetected,
    isTransitioning,
    manualMood,
    musicMode,
    normalizedConfidence,
    stableEmotion,
  ]);

  /* ─── Public actions ─── */

  const setManualMood = useCallback(
    (mood: EmotionMood) => {
      if (isTransitioningRef.current) return;
      setManualMoodState(mood);
      setAutoSyncEnabled(false);
      applyMood(mood, { forceNewSong: true, source: 'manual' });
    },
    [applyMood],
  );

  const toggleAutoSync = useCallback(() => {
    setAutoSyncEnabled((enabled) => {
      const next = !enabled;
      if (next) {
        setManualMoodState(null);
        lastAutoSwitchRef.current = Date.now() - AUTO_SWITCH_COOLDOWN_MS;
      }
      return next;
    });
  }, []);

  const togglePlayPause = useCallback(() => {
    setIsPlaying((playing) => {
      const next = !playing;
      userPausedRef.current = !next;
      if (next) autoplayBlockedRef.current = false;
      return next;
    });
  }, []);

  const skipSong = useCallback(() => {
    if (isTransitioningRef.current) return;
    const prev = currentSongRef.current;
    const next = getNextSongForMood(
      currentMoodRef.current,
      prev,
      failedSongIdsRef.current,
      currentMoodRef.current === 'angry' && shouldPreferAngryDefault(),
    );
    if (!userPausedRef.current) autoplayBlockedRef.current = false;
    void transitionToSong(next, currentMoodRef.current);
  }, [getNextSongForMood, shouldPreferAngryDefault, transitionToSong]);

  const handlePlayerError = useCallback(() => {
    const failed = currentSongRef.current;
    if (failed) failedSongIdsRef.current.add(failed.id);

    const remaining = emotionMusicMap[currentMoodRef.current].filter(
      (s) => !failedSongIdsRef.current.has(s.id),
    );

    if (remaining.length === 0) {
      setCurrentSong(null);
      currentSongRef.current = null;
      setIsPlaying(false);
      return;
    }

    const next = getNextSongForMood(
      currentMoodRef.current,
      failed,
      failedSongIdsRef.current,
      currentMoodRef.current === 'angry' && shouldPreferAngryDefault(),
    );

    if (isTransitioningRef.current) {
      commitSongState(currentMoodRef.current, next);
      return;
    }
    void transitionToSong(next, currentMoodRef.current);
  }, [commitSongState, getNextSongForMood, shouldPreferAngryDefault, transitionToSong]);

  const toggleMusicMode = useCallback(() => {
    setMusicMode((prev) => {
      const next = prev === 'match' ? 'shifter' : 'match';
      if (next === 'shifter' && stableEmotionRef.current) {
        const target = moodShifterMap[stableEmotionRef.current].target;
        if (target !== currentMoodRef.current) {
          applyMood(target, { source: 'auto' });
        }
      }
      return next;
    });
  }, [applyMood]);

  const handleAutoplayBlocked = useCallback(() => {
    autoplayBlockedRef.current = true;
    setIsPlaying(false);
  }, []);

  return {
    autoSyncEnabled,
    musicMode,
    setMusicMode,
    toggleMusicMode,
    confidence: normalizedConfidence,
    currentMood,
    currentSong,
    detectedMood,
    candidateMood,
    candidateTargetMood,
    holdProgress,
    isPlaying,
    isTransitioning,
    manualMood,
    setManualMood,
    stableEmotion,
    transitionMessage,
    toggleAutoSync,
    togglePlayPause,
    skipSong,
    handleAutoplayBlocked,
    handlePlayerError,
  };
}
