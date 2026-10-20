import { Disc3, Film, ListMusic, Music2, Youtube } from 'lucide-react';
import { hasPlayableYoutubeId, moodLabels, type EmotionMood, type Song } from '../../types/music';
import { moodThemeMap } from '../../data/moodThemeMap';

type NowPlayingCardProps = {
  mood: EmotionMood;
  song: Song | null;
  isPlaying: boolean;
};

export function NowPlayingCard({ mood, song, isPlaying }: NowPlayingCardProps) {
  const theme = moodThemeMap[mood];

  return (
    <div
      key={song?.id ?? 'empty-song'}
      className="now-playing-card"
      style={{ boxShadow: `0 18px 60px rgba(0, 0, 0, 0.34), 0 0 42px ${theme.glow}` }}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-zinc-500">Now Playing</p>
          <h3 className="mt-2 break-words text-2xl font-semibold leading-tight text-zinc-50">
            {song?.title ?? 'No song queued'}
          </h3>
        </div>
        <span
          className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-white/10 ${
            isPlaying ? 'bg-white/12 text-white' : 'bg-white/[0.035] text-zinc-500'
          }`}
          style={isPlaying ? { color: theme.primary } : undefined}
        >
          <Disc3 className={isPlaying ? 'animate-spin' : ''} size={21} />
        </span>
      </div>

      <div className="mt-5 space-y-2.5 text-sm text-zinc-400">
        <p className="flex min-w-0 items-center gap-2">
          <Music2 size={16} className="shrink-0 mood-badge" />
          <span className="truncate">{song?.artist ?? 'Choose a mood to cue Telugu music'}</span>
        </p>
        <p className="flex min-w-0 items-center gap-2">
          <Film size={16} className="shrink-0 text-zinc-300" />
          <span className="truncate">{song?.movie ?? 'Movie details will appear here'}</span>
        </p>
        <p className="flex min-w-0 items-center gap-2">
          <ListMusic size={16} className="shrink-0 text-zinc-300" />
          <span>{moodLabels[mood]} mood queue</span>
        </p>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2 text-xs">
        <span className="rounded-full border border-white/10 bg-white/[0.045] px-3 py-1.5 text-zinc-300">
          {isPlaying ? 'Playing' : 'Paused'}
        </span>
        <span
          className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 ${
            hasPlayableYoutubeId(song)
              ? 'border-red-300/20 bg-red-300/10 text-red-100'
              : 'border-amber-300/20 bg-amber-300/10 text-amber-100'
          }`}
        >
          <Youtube size={14} />
          {hasPlayableYoutubeId(song) ? 'YouTube ready' : 'YouTube ID pending'}
        </span>
      </div>
    </div>
  );
}
