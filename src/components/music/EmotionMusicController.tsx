import { Sparkles } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { emotionMusicMap } from '../../data/emotionMusicMap';
import { hasPlayableYoutubeId, moodLabels, normalizeEmotionLabel, type EmotionMood, type Song } from '../../types/music';
import type { CameraState } from '../../types/vision';
import { AutoSyncToggle } from './AutoSyncToggle';
import { MoodSelector } from './MoodSelector';
import { MusicPlayer } from './MusicPlayer';
import { NowPlayingCard } from './NowPlayingCard';
import { AUTO_SWITCH_COOLDOWN_MS, SONG_FADE_IN_MS, SONG_FADE_OUT_MS, wait } from './songTransition';

const MIN_CONFIDENCE = 0.25;
const STABLE_EMOTION_DURATION_MS = 500;
const MIN_EMOTION_MARGIN = 0.05;
const ANGRY_DEFAULT_SONG_ID = 'angry-1';

type UseEmotionMusicControllerArgs = {
  detectedEmotion: string | null;
  confidence: number;
  faceDetected: boolean;
};

type ApplyMoodOptions = {
  forceNewSong?: boolean;
  source: 'auto' | 'manual';
};

type EmotionMusicControllerProps = {
  detectedEmotion: string | null;
  faceDetected: boolean;
  cameraPermission?: CameraState['permissionState'];
  /** Shared music state computed in AppShell via useEmotionMusicController. */
  musicState: ReturnType<typeof useEmotionMusicController>;
};

const normalizeConfidence = (confidence: number): number => {
  if (!Number.isFinite(confidence)) return 0;
  // If confidence comes as e.g. 34, convert to 0.34
  if (confidence > 1) return Math.max(0, Math.min(1, confidence / 100));
  // If confidence comes as 0.34, keep it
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

export function useEmotionMusicController({ detectedEmotion, confidence, faceDetected }: UseEmotionMusicControllerArgs) {
  const detectedMood = useMemo(() => normalizeEmotionLabel(detectedEmotion), [detectedEmotion]);
  const normalizedConfidence = useMemo(() => normalizeConfidence(confidence), [confidence]);
  const initialSong = emotionMusicMap.neutral[0] ?? null;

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
    happy: [], sad: [], angry: [], neutral: [], surprised: []
  });
  const recentSongIdsRef = useRef<string[]>([]);

  const [autoSyncEnabled, setAutoSyncEnabled] = useState(true);
  const [currentMood, setCurrentMood] = useState<EmotionMood>('neutral');
  const [currentSong, setCurrentSong] = useState<Song | null>(initialSong);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [manualMood, setManualMoodState] = useState<EmotionMood | null>(null);
  const [stableEmotion, setStableEmotion] = useState<EmotionMood | null>(null);
  const [transitionMessage, setTransitionMessage] = useState('');

  useEffect(() => {
    currentMoodRef.current = currentMood;
  }, [currentMood]);

  useEffect(() => {
    currentSongRef.current = currentSong;
  }, [currentSong]);

  useEffect(() => {
    stableEmotionRef.current = stableEmotion;
  }, [stableEmotion]);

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
      currentSong: Song | null,
      failedSongIds: Set<string>,
      angryDefaultAvailable: boolean
    ): Song | null => {
      const allSongs = emotionMusicMap[mood] ?? [];
      const playableSongs = allSongs.filter((song) => !failedSongIds.has(song.id));

      if (playableSongs.length === 0) return null;
      if (playableSongs.length === 1) return playableSongs[0];

      if (mood === 'angry' && angryDefaultAvailable && currentSong?.id !== ANGRY_DEFAULT_SONG_ID) {
        const angryDefault = playableSongs.find((s) => s.id === ANGRY_DEFAULT_SONG_ID);
        if (angryDefault) return angryDefault;
      }

      let queue = songQueuesRef.current[mood];
      queue = queue.filter((song) => !failedSongIds.has(song.id));

      if (!queue || queue.length === 0) {
        queue = shuffleArray(playableSongs);

        if (currentSong && queue[0]?.id === currentSong.id) {
          const swapIndex = queue.findIndex((song) => song.id !== currentSong.id);
          if (swapIndex > 0) {
            [queue[0], queue[swapIndex]] = [queue[swapIndex], queue[0]];
          }
        }

        if (queue.length > 1 && recentSongIdsRef.current.includes(queue[0].id)) {
          const swapIndex = queue.findIndex((song) => !recentSongIdsRef.current.includes(song.id) && song.id !== currentSong?.id);
          if (swapIndex > 0) {
            [queue[0], queue[swapIndex]] = [queue[swapIndex], queue[0]];
          }
        }
      }

      let nextSong = queue[0];

      if (currentSong && nextSong.id === currentSong.id && queue.length > 1) {
        nextSong = queue[1];
        queue = [queue[0], ...queue.slice(2)];
      } else {
        queue = queue.slice(1);
      }

      songQueuesRef.current[mood] = queue;
      return nextSong;
    },
    []
  );

  const shouldPreferAngryDefault = useCallback(
    () => !failedSongIdsRef.current.has(ANGRY_DEFAULT_SONG_ID),
    [],
  );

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
      if (nextSong) {
        addToRecentHistory(nextSong);
      }
      maybeStartPlayableSong(nextSong);
    },
    [addToRecentHistory, maybeStartPlayableSong],
  );

  const transitionToSong = useCallback(
    async (nextSong: Song | null, nextMood: EmotionMood) => {
      const isTransitioning = isTransitioningRef.current;
      if (isTransitioning) return false;

      isTransitioningRef.current = true;
      setIsTransitioning(true);
      setTransitionMessage(
        `Switching to ${nextMood.toUpperCase()} mood...${nextSong?.title ? ` Loading ${nextSong.title}...` : ''}`,
      );

      try {
        await wait(SONG_FADE_OUT_MS);

        commitSongState(nextMood, nextSong);

        await wait(hasPlayableYoutubeId(nextSong) ? 500 + SONG_FADE_IN_MS : 300);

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
      if (isTransitioningRef.current) {
        return false;
      }

      const alreadyOnMood = currentMoodRef.current === mood && currentSongRef.current?.mood === mood;

      if (alreadyOnMood && !options.forceNewSong) {
        return false;
      }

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

  // Debug logging for emotion sync diagnostics
  useEffect(() => {
    console.log('[Emotion Music Sync]', {
      detectedEmotion,
      detectedMood,
      confidence,
      normalizedConfidence,
      currentMood: currentMoodRef.current,
      faceDetected,
      autoSyncEnabled,
      stableEmotion: stableEmotionRef.current,
    });
  }, [detectedEmotion, detectedMood, confidence, normalizedConfidence, faceDetected, autoSyncEnabled]);

  // Track candidate emotion for stability
  useEffect(() => {
    const now = Date.now();

    if (!faceDetected || !detectedMood) {
      candidateRef.current = null;
      return;
    }

    if (normalizedConfidence < MIN_CONFIDENCE) {
      candidateRef.current = null;
      return;
    }

    if (candidateRef.current?.mood !== detectedMood) {
      candidateRef.current = { mood: detectedMood, startedAt: now };
    }
  }, [detectedMood, faceDetected, normalizedConfidence]);

  // Promote candidate to stable emotion after short duration
  useEffect(() => {
    const interval = window.setInterval(() => {
      const candidate = candidateRef.current;

      if (!candidate) {
        if (stableEmotionRef.current !== null) {
          setStableEmotion(null);
        }
        return;
      }

      const elapsed = Date.now() - candidate.startedAt;
      if (elapsed >= STABLE_EMOTION_DURATION_MS && stableEmotionRef.current !== candidate.mood) {
        setStableEmotion(candidate.mood);
      }
    }, 150);

    return () => window.clearInterval(interval);
  }, []);

  // Auto-switch music when stable emotion changes
  useEffect(() => {
    if (!autoSyncEnabled || manualMood || !stableEmotion || isTransitioning) {
      return;
    }

    const canSwitchMood =
      faceDetected &&
      normalizedConfidence >= MIN_CONFIDENCE &&
      stableEmotion !== currentMoodRef.current &&
      !isTransitioningRef.current &&
      Date.now() - lastAutoSwitchRef.current >= AUTO_SWITCH_COOLDOWN_MS;

    console.log('[Emotion Music Sync] Switch check:', {
      canSwitchMood,
      stableEmotion,
      currentMood: currentMoodRef.current,
      normalizedConfidence,
      cooldownRemaining: Math.max(0, AUTO_SWITCH_COOLDOWN_MS - (Date.now() - lastAutoSwitchRef.current)),
    });

    if (!canSwitchMood) {
      return;
    }

    const changedSong = applyMood(stableEmotion, { source: 'auto' });

    if (changedSong) {
      lastAutoSwitchRef.current = Date.now();
      console.log('[Emotion Music Sync] Music switched to:', stableEmotion);
    }
  }, [applyMood, autoSyncEnabled, faceDetected, isTransitioning, manualMood, normalizedConfidence, stableEmotion]);

  const setManualMood = useCallback(
    (mood: EmotionMood) => {
      if (isTransitioningRef.current) {
        return;
      }

      setManualMoodState(mood);
      setAutoSyncEnabled(false);
      applyMood(mood, { forceNewSong: true, source: 'manual' });
    },
    [applyMood],
  );

  const toggleAutoSync = useCallback(() => {
    setAutoSyncEnabled((enabled) => {
      const nextEnabled = !enabled;

      if (nextEnabled) {
        setManualMoodState(null);
        lastAutoSwitchRef.current = Date.now() - AUTO_SWITCH_COOLDOWN_MS;
      }

      return nextEnabled;
    });
  }, []);

  const togglePlayPause = useCallback(() => {
    setIsPlaying((playing) => {
      const nextPlaying = !playing;
      userPausedRef.current = !nextPlaying;

      if (nextPlaying) {
        autoplayBlockedRef.current = false;
      }

      return nextPlaying;
    });
  }, []);

  const skipSong = useCallback(() => {
    if (isTransitioningRef.current) {
      return;
    }

    const previousSong = currentSongRef.current;

    const nextSong = getNextSongForMood(
      currentMoodRef.current,
      previousSong,
      failedSongIdsRef.current,
      currentMoodRef.current === 'angry' && shouldPreferAngryDefault(),
    );

    if (!userPausedRef.current) {
      autoplayBlockedRef.current = false;
    }

    void transitionToSong(nextSong, currentMoodRef.current);
  }, [getNextSongForMood, shouldPreferAngryDefault, transitionToSong]);

  const handlePlayerError = useCallback(() => {
    const failedSong = currentSongRef.current;

    if (failedSong) {
      failedSongIdsRef.current.add(failedSong.id);
    }

    const remainingSongs = emotionMusicMap[currentMoodRef.current].filter((song) => !failedSongIdsRef.current.has(song.id));

    if (remainingSongs.length === 0) {
      setCurrentSong(null);
      currentSongRef.current = null;
      setIsPlaying(false);
      return;
    }

    const nextSong = getNextSongForMood(
      currentMoodRef.current,
      failedSong,
      failedSongIdsRef.current,
      currentMoodRef.current === 'angry' && shouldPreferAngryDefault(),
    );

    if (isTransitioningRef.current) {
      commitSongState(currentMoodRef.current, nextSong);
      return;
    }

    void transitionToSong(nextSong, currentMoodRef.current);
  }, [commitSongState, getNextSongForMood, shouldPreferAngryDefault, transitionToSong]);

  const handleAutoplayBlocked = useCallback(() => {
    autoplayBlockedRef.current = true;
    setIsPlaying(false);
  }, []);

  return {
    autoSyncEnabled,
    confidence: normalizedConfidence,
    currentMood,
    currentSong,
    detectedMood,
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

export function EmotionMusicController({
  detectedEmotion,
  faceDetected,
  cameraPermission,
  musicState: music,
}: EmotionMusicControllerProps) {
  const detectedLabel = music.detectedMood ? moodLabels[music.detectedMood] : detectedEmotion || 'Searching';
  const confidencePercent = Math.round(music.confidence * 100);
  const statusMessage = useMemo(() => {
    if (cameraPermission === 'denied') {
      return 'Camera permission was denied. Manual music controls are still available.';
    }

    if (!faceDetected) {
      return 'No face detected. Music will continue.';
    }

    if (!music.detectedMood) {
      return 'Waiting for a supported emotion.';
    }

    if (music.confidence < MIN_CONFIDENCE) {
      return `Emotion confidence too low (${Math.round(music.confidence * 100)}% < ${Math.round(MIN_CONFIDENCE * 100)}%). Keeping current music.`;
    }

    if (music.manualMood) {
      return `Manual ${moodLabels[music.manualMood]} mood selected.`;
    }

    if (!music.autoSyncEnabled) {
      return 'Auto Sync is off. Manual controls are active.';
    }

    if (!music.stableEmotion) {
      return 'Listening for a stable mood.';
    }

    return `Auto Sync tracking ${moodLabels[music.stableEmotion]} music.`;
  }, [
    cameraPermission,
    faceDetected,
    music.autoSyncEnabled,
    music.confidence,
    music.detectedMood,
    music.manualMood,
    music.stableEmotion,
  ]);

  return (
    <section className="music-panel glass-card mood-reactive-card">
      <div className="mb-4 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-zinc-500">Tollywood Mood Sync</p>
          <h2 className="mt-1 text-xl font-semibold tracking-normal text-zinc-50">Now playing your vibe</h2>
        </div>
        <span className="inline-flex shrink-0 items-center gap-2 rounded-full border border-white/10 bg-white/[0.045] px-3 py-1.5 text-xs text-zinc-300">
          <Sparkles size={14} className="mood-badge" />
          {detectedLabel} | {confidencePercent}%
        </span>
      </div>

      <div className="space-y-4">
        {music.isTransitioning && (
          <div className="transition-status mood-badge rounded-2xl border border-white/10 bg-white/[0.045] px-3 py-2">
            <span className="pulse-dot" />
            <span>{music.transitionMessage}</span>
          </div>
        )}

        <NowPlayingCard mood={music.currentMood} song={music.currentSong} isPlaying={music.isPlaying} />

        <MusicPlayer
          mood={music.currentMood}
          song={music.currentSong}
          isPlaying={music.isPlaying}
          isTransitioning={music.isTransitioning}
          onPlayPause={music.togglePlayPause}
          onSkip={music.skipSong}
          onError={music.handlePlayerError}
          onAutoplayBlocked={music.handleAutoplayBlocked}
        />

        <AutoSyncToggle enabled={music.autoSyncEnabled} onToggle={music.toggleAutoSync} message={statusMessage} />

        <div className="manual-mood-panel">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-zinc-100">Manual Mood</p>
              <p className="text-xs text-zinc-500">
                {music.manualMood ? `${moodLabels[music.manualMood]} override active` : 'Tap a mood to override Auto Sync'}
              </p>
            </div>
            <span className="rounded-full border border-white/10 bg-white/[0.045] px-3 py-1 text-xs text-zinc-400">
              {moodLabels[music.currentMood]}
            </span>
          </div>
          <MoodSelector
            selectedMood={music.currentMood}
            manualMood={music.manualMood}
            disabled={music.isTransitioning}
            onSelectMood={music.setManualMood}
          />
        </div>
      </div>
    </section>
  );
}
