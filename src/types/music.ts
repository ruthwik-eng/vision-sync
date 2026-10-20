export type EmotionMood = 'happy' | 'sad' | 'angry' | 'neutral' | 'surprised';

export type Song = {
  id: string;
  title: string;
  artist: string;
  movie?: string;
  mood: EmotionMood;
  youtubeId: string;
  youtubeUrl?: string;
};

export const emotionMoods: EmotionMood[] = ['happy', 'sad', 'angry', 'neutral', 'surprised'];

export const moodLabels: Record<EmotionMood, string> = {
  happy: 'Happy',
  sad: 'Sad',
  angry: 'Angry',
  neutral: 'Neutral',
  surprised: 'Surprised',
};

export type MusicMode = 'match' | 'shifter';

export const moodShifterMap: Record<EmotionMood, { target: EmotionMood; description: string; action: string }> = {
  sad: { target: 'neutral', description: 'Soothing Melodies', action: 'Elevating from Sadness' },
  angry: { target: 'neutral', description: 'Serene Calm', action: 'De-escalating Tension' },
  neutral: { target: 'happy', description: 'Joyful Energy', action: 'Energizing Focus' },
  surprised: { target: 'happy', description: 'Celebratory Beats', action: 'Channeling Excitement' },
  happy: { target: 'happy', description: 'Peak Celebration', action: 'Sustaining Joy' },
};

export function normalizeEmotionLabel(label: string | null | undefined): EmotionMood | null {
  const normalized = label?.toLowerCase().trim();

  if (!normalized) return null;
  if (['happy', 'happiness', 'joy'].includes(normalized)) return 'happy';
  if (['sad', 'sadness'].includes(normalized)) return 'sad';
  if (['angry', 'anger', 'mad'].includes(normalized)) return 'angry';
  if (['neutral'].includes(normalized)) return 'neutral';
  if (['surprise', 'surprised'].includes(normalized)) return 'surprised';

  return null;
}

export function hasPlayableYoutubeId(song: Song | null): song is Song {
  const youtubeId = song?.youtubeId.trim();

  return Boolean(youtubeId && youtubeId !== 'REPLACE_WITH_YOUTUBE_ID');
}
