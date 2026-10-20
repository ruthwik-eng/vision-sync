import { AlertCircle, Pause, Play, SkipForward, Youtube } from 'lucide-react';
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

function fadeVolumeSafe(player: YouTubePlayer | null | undefined, from: number, to: number, duration: number): Promise<void> {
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
    } catch (error) {
      console.warn('[Fade] Could not set initial volume', error);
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
      } catch (error) {
        console.warn('[Fade] Fade interrupted safely', error);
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

function loadYouTubeApi() {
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

    if (existingScript) {
      return;
    }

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
  const hostRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YouTubePlayer | null>(null);
  const lastVideoIdRef = useRef<string | null>(null);
  const isPlayingRef = useRef(isPlaying);
  const transitionLoadRef = useRef(0);
  const autoplayBlockedNoticeRef = useRef(false);
  const [playerReady, setPlayerReady] = useState(false);
  const [notice, setNotice] = useState('Select a mood to cue music.');
  const videoId = hasPlayableYoutubeId(song) ? song.youtubeId.trim() : null;

  const playerLabel = useMemo(() => {
    if (!song) return 'No song selected';
    return `${song.title} by ${song.artist}`;
  }, [song]);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(
    () => () => {
      playerRef.current?.destroy();
      playerRef.current = null;
    },
    [],
  );

  useEffect(() => {
    if (videoId) return;

    playerRef.current?.destroy();
    playerRef.current = null;
    lastVideoIdRef.current = null;
    setPlayerReady(false);
    setNotice(song ? 'Add a YouTube video ID to enable playback.' : 'Select a mood to cue music.');

    if (hostRef.current) {
      hostRef.current.innerHTML = '';
    }
  }, [song, videoId]);

  useEffect(() => {
    if (!videoId || !hostRef.current) return;

    let cancelled = false;
    setNotice('Loading YouTube player...');

    void loadYouTubeApi()
      .then((YT) => {
        if (cancelled || !hostRef.current) return;

        if (playerRef.current) {
          return;
        }

        hostRef.current.innerHTML = '';
        const mountNode = document.createElement('div');
        mountNode.style.position = 'absolute';
        mountNode.style.inset = '0';
        mountNode.style.width = '100%';
        mountNode.style.height = '100%';
        hostRef.current.appendChild(mountNode);

        const player = new YT.Player(mountNode, {
          height: '100%',
          videoId,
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
              if (cancelled) return;

              fitYouTubeFrame(hostRef.current);
              lastVideoIdRef.current = videoId;
              setPlayerReady(true);

              if (isTransitioning) {
                player.setVolume(0);
                setNotice(isPlayingRef.current ? `Loading ${song?.title ?? 'the next song'}...` : 'Song cued.');

                if (isPlayingRef.current) {
                  player.playVideo();

                  void wait(500)
                    .then(() => fadeVolumeSafe(player, 0, 100, SONG_FADE_IN_MS))
                    .then(() => {
                      if (isPlayingRef.current) {
                        setNotice('');
                      }
                    })
                    .catch(() => setNotice('Player is not ready yet.'));
                }

                return;
              }

              setNotice(isPlayingRef.current ? 'Starting playback...' : 'Player ready.');
              player.setVolume(100);

              if (isPlayingRef.current) {
                player.playVideo();
              }
            },
            onStateChange: (event) => {
              if (event.data === YT.PlayerState.ENDED) {
                onSkip();
                return;
              }

              if (event.data === YT.PlayerState.PLAYING) {
                autoplayBlockedNoticeRef.current = false;
                setNotice('');
              }

              if (event.data === YT.PlayerState.PAUSED) {
                setNotice(autoplayBlockedNoticeRef.current ? 'Click Play to start music.' : 'Playback paused.');
              }
            },
            onError: () => {
              setNotice('This YouTube video could not be loaded. Trying another song.');
              onError?.();
            },
            onAutoplayBlocked: () => {
              autoplayBlockedNoticeRef.current = true;
              setNotice('Click Play to start music.');
              onAutoplayBlocked?.();
            },
          },
        });

        playerRef.current = player;
        window.requestAnimationFrame(() => fitYouTubeFrame(hostRef.current));
      })
      .catch(() => {
        if (!cancelled) {
          setNotice('YouTube player failed to load. Check the connection and try again.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [onAutoplayBlocked, onError, onSkip, videoId]);

  useEffect(() => {
    const player = playerRef.current;

    if (!isTransitioning || !player || !playerReady || !isPlayingRef.current) {
      return;
    }

    void fadeVolumeSafe(player, getSafeVolume(player), 0, SONG_FADE_OUT_MS).catch(() => {
      setNotice('Player is not ready yet.');
    });
  }, [isTransitioning, playerReady]);

  useEffect(() => {
    const player = playerRef.current;

    if (!player || !playerReady || !videoId || lastVideoIdRef.current === videoId) {
      return;
    }

    const transitionRun = transitionLoadRef.current + 1;
    transitionLoadRef.current = transitionRun;
    lastVideoIdRef.current = videoId;

    const loadSong = async () => {
      try {
        if (isTransitioning) {
          setNotice(isPlayingRef.current ? `Loading ${song?.title ?? 'the next song'}...` : 'Song cued.');
          player.setVolume(0);

          if (isPlayingRef.current) {
            player.loadVideoById({ videoId, startSeconds: SONG_START_SECONDS });
            await wait(500);

            if (transitionLoadRef.current !== transitionRun) return;

            player.setVolume(0);

            if (isPlayingRef.current) {
              player.playVideo();
              await fadeVolumeSafe(player, 0, 100, SONG_FADE_IN_MS);
            }
          } else {
            player.cueVideoById({ videoId, startSeconds: SONG_START_SECONDS });
            player.setVolume(100);
          }

          if (transitionLoadRef.current !== transitionRun) return;

          setNotice(isPlayingRef.current ? '' : 'Song cued.');
          return;
        }

        setNotice(isPlayingRef.current ? 'Loading the next song...' : 'Song cued.');
        player.setVolume(100);

        if (isPlayingRef.current) {
          player.loadVideoById({ videoId, startSeconds: SONG_START_SECONDS });
        } else {
          player.cueVideoById({ videoId, startSeconds: SONG_START_SECONDS });
        }
      } catch {
        setNotice('Player is not ready yet.');
      }
    };

    void loadSong();
  }, [isTransitioning, playerReady, song?.title, videoId]);

  useEffect(() => {
    const player = playerRef.current;

    if (!player || !playerReady || !videoId || isTransitioning) {
      return;
    }

    try {
      if (isPlaying) {
        autoplayBlockedNoticeRef.current = false;
        setNotice('Starting playback...');
        player.playVideo();
      } else {
        player.pauseVideo();
        setNotice(autoplayBlockedNoticeRef.current ? 'Click Play to start music.' : 'Playback paused.');
      }
    } catch {
      setNotice('Player is not ready yet.');
    }
  }, [isPlaying, isTransitioning, playerReady, videoId]);

  return (
    <div className="space-y-3">
      <div
        className={`music-player-frame relative aspect-video w-full overflow-hidden rounded-[22px] border border-white/10 bg-black ${
          isTransitioning ? 'transitioning' : ''
        }`}
        aria-busy={isTransitioning}
      >
        <div ref={hostRef} className={`absolute inset-0 h-full w-full ${videoId ? '' : 'hidden'}`} title={playerLabel} />

        {(!videoId || notice) && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/60 p-4 text-center backdrop-blur-[2px]">
            <div className="max-w-[18rem]">
              <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl border border-white/10 bg-white/[0.06] text-zinc-200">
                {videoId ? <Youtube size={20} /> : <AlertCircle size={20} />}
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
