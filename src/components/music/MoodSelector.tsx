import type { CSSProperties } from 'react';
import { Circle, CloudRain, Flame, Smile, Sparkles } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { moodThemeMap } from '../../data/moodThemeMap';
import { emotionMoods, moodLabels, type EmotionMood } from '../../types/music';

type MoodSelectorProps = {
  selectedMood: EmotionMood;
  manualMood: EmotionMood | null;
  disabled?: boolean;
  onSelectMood: (mood: EmotionMood) => void;
};

const moodIcons: Record<EmotionMood, LucideIcon> = {
  happy: Smile,
  sad: CloudRain,
  angry: Flame,
  neutral: Circle,
  surprised: Sparkles,
};

export function MoodSelector({ selectedMood, manualMood, disabled = false, onSelectMood }: MoodSelectorProps) {
  return (
    <div className="grid w-full min-w-0 grid-cols-2 gap-2">
      {emotionMoods.map((mood) => {
        const Icon = moodIcons[mood];
        const theme = moodThemeMap[mood];
        const selected = selectedMood === mood;
        const manuallySelected = manualMood === mood;
        const spansBothColumns = mood === 'surprised';
        const buttonStyle = {
          '--choice-color': theme.primary,
          '--choice-glow': theme.glow,
        } as CSSProperties;

        return (
          <button
            key={mood}
            className={`mood-choice ${spansBothColumns ? 'col-span-2' : ''} ${
              manuallySelected
                ? 'is-manual'
                : selected
                  ? 'is-selected'
                  : ''
            }`}
            style={buttonStyle}
            type="button"
            title={`Set music mood to ${moodLabels[mood]}`}
            disabled={disabled}
            onClick={() => onSelectMood(mood)}
          >
            <Icon className="shrink-0" size={14} />
            <span className="min-w-0 truncate">{moodLabels[mood]}</span>
            {manuallySelected && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-zinc-100" aria-label="Manual mood" />}
          </button>
        );
      })}
    </div>
  );
}
