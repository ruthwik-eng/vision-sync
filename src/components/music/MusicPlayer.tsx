import { AlertCircle, Disc3, Pause, Play, SkipForward, Youtube } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { hasPlayableYoutubeId, moodLabels, type EmotionMood, type Song } from '../../types/music';
import { SONG_FADE_IN_MS, SONG_FADE_OUT_MS, SONG_START_SECONDS, wait } from './songTransition';

type YouTubeEvent<TData = unknown> = {
  target: YouTubePlayer;
  data?: TData;
};

type YouTubePlayer = {
  cueVideoById: (options: { videoId: string; startSeconds?: number }) => void;
  destroy: () => void;
  getPlayerState: () => number;
  getVolume: () => number;
  loadVideoById: (options: { videoId: string; startSeconds?: number }) => void;
  pauseVideo: () => void;
  playVideo: () => void;
  setVolume: (volume: number) => void;
};

type YouTubePlayerOptions = {
  height?: string;
  videoId?: string;
  width?: string;
  playerVars?: Record<string, number | string>;
  events?: {
    onAutoplayBlocked?: (event: YouTubeEvent) => void;
    onError?: (event: YouTubeEvent<number>) => void;
    onReady?: (event: YouTubeEvent) => void;
    onStateChange?: (event: YouTubeEvent<number>) => void;
  };
};

type YouTubeNamespace = {
  Player: new (element: HTMLElement, options: YouTubePlayerOptions) => YouTubePlayer;
  PlayerState: {
    BUFFERING: number;
    CUED: number;
    ENDED: number;
    PAUSED: number;
    PLAYING: number;
    UNSTARTED: number;
  };
};

declare global {
  interface Window {
    YT?: YouTubeNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

type MusicPlayerProps = {
  mood: EmotionMood;
  song: Song | null;
  isPlaying: boolean;
  isTransitioning: boolean;
  onPlayPause: () => void;
  onSkip: () => void;
  onError?: () => void;
  onAutoplayBlocked?: () => void;
};

const YOUTUBE_API_SRC = 'https://www.youtube.com/iframe_api';
let youtubeApiPromise: Promise<YouTubeNamespace> | null = null;

function isYouTubePlayerReady(player: unknown): player is YouTubePlayer {
  return (
    player !== null &&
    typeof player === 'object' &&
    'setVolume' in player &&
    typeof (player as any).setVolume === 'function' &&
    'getVolume' in player &&
    typeof (player as any).getVolume === 'function' &&
    'loadVideoById' in player &&
    typeof (player as any).loadVideoById === 'function' &&
    'playVideo' in player &&
    typeof (player as any).playVideo === 'function'
  );
}

function fadeVolumeSafe(
  player: YouTubePlayer | null | undefined,
  from: number,
  to: number,
  duration: number,
): Promise<void> {
  return new Promise((resolve) => {
    if (!isYouTubePlayerReady(player)) {
      resolve();
      return;
    }

    const steps = 20;
    const stepTime = Math.max(16, duration / steps);
    const volumeStep = (to - from) / steps;
    let currentStep = 0;

    try {
      player.setVolume(Math.max(0, Math.min(100, from)));
    } catch {
      resolve();
      return;
    }

    const interval = window.setInterval(() => {
      try {
        if (!isYouTubePlayerReady(player)) {
          window.clearInterval(interval);
          resolve();
          return;
        }

        currentStep += 1;
        const nextVolume = Math.round(from + volumeStep * currentStep);
        const safeVolume = Math.max(0, Math.min(100, nextVolume));

        player.setVolume(safeVolume);

        if (currentStep >= steps) {
          window.clearInterval(interval);
          player.setVolume(Math.max(0, Math.min(100, to)));
          resolve();
        }
      } catch {
        window.clearInterval(interval);
        resolve();
      }
    }, stepTime);
  });
}

function getSafeVolume(player: YouTubePlayer | null | undefined) {
  try {
    if (!isYouTubePlayerReady(player)) return 100;
    return Math.max(0, Math.min(100, player.getVolume()));
  } catch {
    return 100;
  }
}

function fitYouTubeFrame(host: HTMLDivElement | null) {
  if (!host) return;

  host.querySelectorAll<HTMLElement>('div, iframe').forEach((element) => {
    element.style.position = 'absolute';
    element.style.inset = '0';
    element.style.display = 'block';
    element.style.width = '100%';
    element.style.height = '100%';
    element.style.border = '0';
  });

  host.querySelectorAll<HTMLIFrameElement>('iframe').forEach((iframe) => {
    iframe.setAttribute('width', '100%');
    iframe.setAttribute('height', '100%');
    iframe.allow = 'autoplay; encrypted-media; picture-in-picture';
    iframe.allowFullscreen = true;
  });
}

function loadYouTubeApi(): Promise<YouTubeNamespace> {
  if (window.YT?.Player) {
    return Promise.resolve(window.YT);
  }

  if (youtubeApiPromise) {
    return youtubeApiPromise;
  }

  youtubeApiPromise = new Promise<YouTubeNamespace>((resolve, reject) => {
    const previousReadyHandler = window.onYouTubeIframeAPIReady;

    window.onYouTubeIframeAPIReady = () => {
      previousReadyHandler?.();
      if (window.YT?.Player) {
        resolve(window.YT);
        return;
      }
      reject(new Error('YouTube IFrame API loaded without a player constructor.'));
    };

    const existingScript = document.querySelector<HTMLScriptElement>(`script[src="${YOUTUBE_API_SRC}"]`);
    if (existingScript) return;

    const script = document.createElement('script');
    script.src = YOUTUBE_API_SRC;
    script.async = true;
    script.onerror = () => reject(new Error('Unable to load the YouTube IFrame API.'));
    document.head.appendChild(script);
  });

  return youtubeApiPromise;
}

export function MusicPlayer({
  mood,
  song,
  isPlaying,
  isTransitioning,
  onPlayPause,
  onSkip,
  onError,
  onAutoplayBlocked,
}: MusicPlayerProps) {
  const deckAHostRef = useRef<HTMLDivElement>(null);
  const deckBHostRef = useRef<HTMLDivElement>(null);
  const playerARef = useRef<YouTubePlayer | null>(null);
  const playerBRef = useRef<YouTubePlayer | null>(null);

  const [activeDeck, setActiveDeck] = useState<'A' | 'B'>('A');
  const activeDeckRef = useRef<'A' | 'B'>('A');
  const [deckAReady, setDeckAReady] = useState(false);
  const [deckBReady, setDeckBReady] = useState(false);

  const lastVideoIdRef = useRef<string | null>(null);
  const isPlayingRef = useRef(isPlaying);
  const crossfadeLockRef = useRef(false);
  const [notice, setNotice] = useState('Select a mood to cue music.');

  const videoId = hasPlayableYoutubeId(song) ? song.youtubeId.trim() : null;

  useEffect(() => {
    isPlayingRef.current = isPlaying;
    activeDeckRef.current = activeDeck;
  }, [isPlaying, activeDeck]);

  // Clean up both players on unmount
  useEffect(() => {
    return () => {
      playerARef.current?.destroy();
      playerBRef.current?.destroy();
      playerARef.current = null;
      playerBRef.current = null;
    };
  }, []);

  // Helper to create a deck player
  const createPlayerInstance = (
    YT: YouTubeNamespace,
    hostElement: HTMLDivElement,
    initialVideoId: string,
    deckLabel: 'A' | 'B',
  ): Promise<YouTubePlayer> => {
    return new Promise((resolve) => {
      hostElement.innerHTML = '';
      const mountNode = document.createElement('div');
      mountNode.style.position = 'absolute';
      mountNode.style.inset = '0';
      mountNode.style.width = '100%';
      mountNode.style.height = '100%';
      hostElement.appendChild(mountNode);

      const player = new YT.Player(mountNode, {
        height: '100%',
        videoId: initialVideoId,
        width: '100%',
        playerVars: {
          autoplay: 0,
          controls: 1,
          enablejsapi: 1,
          modestbranding: 1,
          origin: window.location.origin,
          playsinline: 1,
          rel: 0,
          start: SONG_START_SECONDS,
        },
        events: {
          onReady: () => {
            fitYouTubeFrame(hostElement);
            if (deckLabel === 'A') setDeckAReady(true);
            if (deckLabel === 'B') setDeckBReady(true);
            resolve(player);
          },
          onStateChange: (event) => {
            if (event.data === YT.PlayerState.ENDED) {
              if (activeDeckRef.current === deckLabel) {
                onSkip();
              }
            } else if (event.data === YT.PlayerState.PLAYING) {
              if (activeDeckRef.current === deckLabel) {
                setNotice('');
              }
            }
          },
          onError: () => {
            if (activeDeckRef.current === deckLabel) {
              setNotice('YouTube stream failed to load. Cueing next track...');
              onError?.();
            }
          },
          onAutoplayBlocked: () => {
            setNotice('Click Play to start music.');
            onAutoplayBlocked?.();
          },
        },
      });
    });
  };

  // Initialize Deck A on first playable video
  useEffect(() => {
    if (!videoId || !deckAHostRef.current || playerARef.current) return;

    let cancelled = false;
    setNotice('Initializing audio deck...');

    void loadYouTubeApi().then((YT) => {
      if (cancelled || !deckAHostRef.current) return;
      void createPlayerInstance(YT, deckAHostRef.current, videoId, 'A').then((player) => {
        if (cancelled) return;
        playerARef.current = player;
        lastVideoIdRef.current = videoId;
        player.setVolume(100);

        if (isPlayingRef.current) {
          player.playVideo();
          setNotice('');
        } else {
          setNotice('Player ready.');
        }
      });
    });

    return () => {
      cancelled = true;
    };
  }, [videoId]);

  // Dual-Deck Crossfade Execution when song changes
  useEffect(() => {
    if (!videoId || !lastVideoIdRef.current || lastVideoIdRef.current === videoId || crossfadeLockRef.current) {
      return;
    }

    const currentActiveDeck = activeDeckRef.current;
    const incomingDeck: 'A' | 'B' = currentActiveDeck === 'A' ? 'B' : 'A';
    const outgoingPlayer = currentActiveDeck === 'A' ? playerARef.current : playerBRef.current;
    const incomingHost = incomingDeck === 'A' ? deckAHostRef.current : deckBHostRef.current;

    if (!incomingHost) return;

    crossfadeLockRef.current = true;
    lastVideoIdRef.current = videoId;
    setNotice(`Crossfading to ${song?.title ?? 'next track'}...`);

    const performCrossfade = async () => {
      const YT = await loadYouTubeApi();
      let incomingPlayer = incomingDeck === 'A' ? playerARef.current : playerBRef.current;

      // If incoming deck player doesn't exist yet, create it
      if (!incomingPlayer) {
        incomingPlayer = await createPlayerInstance(YT, incomingHost, videoId, incomingDeck);
        if (incomingDeck === 'A') playerARef.current = incomingPlayer;
        else playerBRef.current = incomingPlayer;
      } else {
        incomingPlayer.loadVideoById({ videoId, startSeconds: SONG_START_SECONDS });
      }

      // Mute incoming player while buffering
      incomingPlayer.setVolume(0);
      if (isPlayingRef.current) {
        incomingPlayer.playVideo();
      }

      // Give incoming deck 400ms to start streaming
      await wait(400);

      // Simultaneous dual-deck volume crossfade: Deck A down, Deck B up
      if (isPlayingRef.current) {
        await Promise.all([
          fadeVolumeSafe(outgoingPlayer, getSafeVolume(outgoingPlayer), 0, SONG_FADE_OUT_MS),
          fadeVolumeSafe(incomingPlayer, 0, 100, SONG_FADE_IN_MS),
        ]);
      } else {
        outgoingPlayer?.pauseVideo();
        incomingPlayer.pauseVideo();
        incomingPlayer.setVolume(100);
      }

      // Pause the old deck and switch visual layer to incoming deck
      outgoingPlayer?.pauseVideo();
      setActiveDeck(incomingDeck);
      activeDeckRef.current = incomingDeck;
      crossfadeLockRef.current = false;
      setNotice('');
    };

    void performCrossfade().catch(() => {
      crossfadeLockRef.current = false;
      setNotice('Player ready.');
    });
  }, [videoId, song?.title]);

  // Synchronize Play/Pause with active deck
  useEffect(() => {
    const activePlayer = activeDeckRef.current === 'A' ? playerARef.current : playerBRef.current;
    if (!activePlayer || !isYouTubePlayerReady(activePlayer) || crossfadeLockRef.current) return;

    try {
      if (isPlaying) {
        activePlayer.playVideo();
        setNotice('');
      } else {
        activePlayer.pauseVideo();
        setNotice('Playback paused.');
      }
    } catch {
      // safe fallback
    }
  }, [isPlaying]);

  const playerLabel = useMemo(() => {
    if (!song) return 'No song selected';
    return `${song.title} by ${song.artist}`;
  }, [song]);

  return (
    <div className="space-y-3">
      <div
        className={`music-player-frame relative aspect-video w-full overflow-hidden rounded-[22px] border border-white/10 bg-black ${
          isTransitioning ? 'transitioning' : ''
        }`}
        aria-busy={isTransitioning}
      >
        {/* Deck A Host */}
        <div
          ref={deckAHostRef}
          className={`absolute inset-0 h-full w-full transition-opacity duration-700 ${
            activeDeck === 'A' ? 'z-10 opacity-100 pointer-events-auto' : 'z-0 opacity-0 pointer-events-none'
          }`}
          title={`${playerLabel} (Deck A)`}
        />

        {/* Deck B Host */}
        <div
          ref={deckBHostRef}
          className={`absolute inset-0 h-full w-full transition-opacity duration-700 ${
            activeDeck === 'B' ? 'z-10 opacity-100 pointer-events-auto' : 'z-0 opacity-0 pointer-events-none'
          }`}
          title={`${playerLabel} (Deck B)`}
        />

        {/* Deck Indicator Pill */}
        <div className="pointer-events-none absolute left-3 top-3 z-20 flex items-center gap-1.5 rounded-full border border-white/15 bg-black/60 px-2.5 py-1 text-[10px] uppercase tracking-widest text-zinc-300 backdrop-blur-md">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
          <span>Deck {activeDeck} {isTransitioning ? 'Crossfading' : 'Active'}</span>
        </div>

        {/* Notice & Loading Overlay */}
        {(!videoId || notice) && (
          <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-black/65 p-4 text-center backdrop-blur-[2px]">
            <div className="max-w-[18rem]">
              <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl border border-white/10 bg-white/[0.06] text-zinc-200">
                {videoId ? <Disc3 className="animate-spin text-zinc-300" size={22} /> : <AlertCircle size={20} />}
              </div>
              <p className="mt-3 text-sm font-medium text-zinc-100">{notice}</p>
              <p className="mt-1 text-xs text-zinc-500">{moodLabels[mood]} queue</p>
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          className="player-action disabled:cursor-not-allowed disabled:opacity-45"
          type="button"
          disabled={!song || !videoId}
          title={isPlaying ? 'Pause music' : 'Play music'}
          onClick={onPlayPause}
        >
          {isPlaying ? <Pause size={15} /> : <Play size={15} />}
          {isPlaying ? 'Pause' : 'Play'}
        </button>
        <button
          className="player-action disabled:cursor-not-allowed disabled:opacity-45"
          type="button"
          disabled={!song || isTransitioning}
          title="Skip to another song from this mood"
          onClick={onSkip}
        >
          <SkipForward size={15} />
          Skip Song
        </button>
      </div>
    </div>
  );
}
