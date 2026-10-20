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
