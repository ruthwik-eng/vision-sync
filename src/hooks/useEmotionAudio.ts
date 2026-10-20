import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AudioProfile } from '../types/vision';

type AudioNodes = {
  primary: OscillatorNode;
  secondary: OscillatorNode;
  filter: BiquadFilterNode;
  master: GainNode;
};

type EmotionSound = {
  label: string;
  description: string;
  primaryFrequency: number;
  secondaryFrequency: number;
  filterFrequency: number;
  gain: number;
  waveform: OscillatorType;
};

const soundProfiles: Record<string, EmotionSound> = {
  Happy: {
    label: 'Happy',
    description: 'warm rising synth, light pulse',
    primaryFrequency: 196,
    secondaryFrequency: 293.66,
    filterFrequency: 1600,
    gain: 0.04,
    waveform: 'triangle',
  },
  Sadness: {
    label: 'Sadness',
    description: 'low minor drone, soft and slow',
    primaryFrequency: 98,
    secondaryFrequency: 146.83,
    filterFrequency: 520,
    gain: 0.034,
    waveform: 'sine',
  },
  Surprised: {
    label: 'Surprised',
    description: 'bright suspended shimmer, alert',
    primaryFrequency: 261.63,
    secondaryFrequency: 392,
    filterFrequency: 2200,
    gain: 0.036,
    waveform: 'triangle',
  },
  Angry: {
    label: 'Angry',
    description: 'tense low saw drone, controlled',
    primaryFrequency: 82.41,
    secondaryFrequency: 123.47,
    filterFrequency: 760,
    gain: 0.032,
    waveform: 'sawtooth',
  },
  Disgust: {
    label: 'Disgust',
    description: 'uneasy filtered tone, rough edge',
    primaryFrequency: 116.54,
    secondaryFrequency: 174.61,
    filterFrequency: 540,
    gain: 0.028,
    waveform: 'square',
  },
  Neutral: {
    label: 'Neutral',
    description: 'minimalist ambient drone, quiet',
    primaryFrequency: 110,
    secondaryFrequency: 165,
    filterFrequency: 880,
    gain: 0.026,
    waveform: 'sine',
  },
};

const getSoundProfile = (emotion: string) => soundProfiles[emotion] ?? soundProfiles.Neutral;

const applySoundProfile = (nodes: AudioNodes, sound: EmotionSound, time: number, enabled: boolean) => {
  nodes.primary.type = sound.waveform;
  nodes.secondary.type = sound.waveform;
  nodes.primary.frequency.cancelScheduledValues(time);
  nodes.secondary.frequency.cancelScheduledValues(time);
  nodes.filter.frequency.cancelScheduledValues(time);
  nodes.master.gain.cancelScheduledValues(time);
  nodes.primary.frequency.exponentialRampToValueAtTime(sound.primaryFrequency, time + 0.45);
  nodes.secondary.frequency.exponentialRampToValueAtTime(sound.secondaryFrequency, time + 0.45);
  nodes.filter.frequency.exponentialRampToValueAtTime(sound.filterFrequency, time + 0.45);
  nodes.master.gain.linearRampToValueAtTime(enabled ? sound.gain : 0, time + 0.35);
};

export const useEmotionAudio = (emotion: string, stopped: boolean) => {
  const contextRef = useRef<AudioContext | null>(null);
  const nodesRef = useRef<AudioNodes | null>(null);
  const [enabled, setEnabled] = useState(false);

  const activeSound = useMemo(() => getSoundProfile(emotion), [emotion]);
  const profile = useMemo<AudioProfile>(
    () => ({
      label: activeSound.label,
      description: activeSound.description,
      enabled,
    }),
    [activeSound, enabled],
  );

  const startAudio = useCallback(async () => {
    const AudioContextClass =
      window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

    if (!AudioContextClass) {
      return;
    }

    const context = contextRef.current ?? new AudioContextClass();
    contextRef.current = context;

    if (context.state === 'suspended') {
      await context.resume();
    }

    if (!nodesRef.current) {
      const primary = context.createOscillator();
      const secondary = context.createOscillator();
      const filter = context.createBiquadFilter();
      const master = context.createGain();

      primary.frequency.value = activeSound.primaryFrequency;
      secondary.frequency.value = activeSound.secondaryFrequency;
      primary.type = activeSound.waveform;
      secondary.type = activeSound.waveform;
      filter.type = 'lowpass';
      filter.frequency.value = activeSound.filterFrequency;
      master.gain.value = 0;

      primary.connect(filter);
      secondary.connect(filter);
      filter.connect(master);
      master.connect(context.destination);
      primary.start();
      secondary.start();

      nodesRef.current = { primary, secondary, filter, master };
    }

    setEnabled(true);
  }, [activeSound]);

  const stopAudio = useCallback(() => {
    const context = contextRef.current;
    const nodes = nodesRef.current;

    if (context && nodes) {
      nodes.master.gain.cancelScheduledValues(context.currentTime);
      nodes.master.gain.linearRampToValueAtTime(0, context.currentTime + 0.2);
    }

    setEnabled(false);
  }, []);

  useEffect(() => {
    const context = contextRef.current;
    const nodes = nodesRef.current;

    if (context && nodes) {
      applySoundProfile(nodes, activeSound, context.currentTime, enabled && !stopped);
    }
  }, [activeSound, enabled, stopped]);

  useEffect(() => {
    if (stopped && enabled) {
      stopAudio();
    }
  }, [enabled, stopAudio, stopped]);

  useEffect(
    () => () => {
      nodesRef.current?.primary.stop();
      nodesRef.current?.secondary.stop();
      contextRef.current?.close();
    },
    [],
  );

  return {
    audioProfile: profile,
    startAudio,
    stopAudio,
  };
};
