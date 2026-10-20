# Vision Sync 🎵👁️

AI-powered real-time biometric affective computing and mood-adaptive music engine ("Tollywood Mood Sync").

Vision Sync runs client-side computer vision models via Google MediaPipe WebAssembly to detect facial landmarks, analyze 52 facial blendshapes, and compute real-time emotional states. It dynamically synchronizes curated music and themes to match your mood.

## ✨ Features

- **On-Device Face Mesh & Blendshapes**: Runs 468+ point 3D face mesh tracking and 52 facial blendshape coefficients directly in the browser via MediaPipe WASM. Zero video or biometric frames leave your device.
- **Tollywood Mood Sync**: Curated Telugu music queues mapped to 5 core affective states: Happy, Sad, Angry, Neutral, and Surprised.
- **Smart DJ Transitioning**: Smooth volume crossfading, intro silence bypass (`startSeconds: 6`), and playback cooldowns to prevent playlist flipping.
- **Dynamic Theming**: Real-time ambient color palettes, glow effects, CRT scanlines, and HUD aesthetic shifting based on live mood.
- **Ambient Web Audio Synthesizer**: Procedural dual-oscillator drone soundscapes mapped to emotional frequencies.
- **Tactical Cyberpunk HUD**: Biometric 3D point cloud radar, face lock targeting, and live emotion distribution meters.

## 🛠️ Tech Stack

- **Framework**: React 19, TypeScript
- **Bundler**: Vite 6
- **Styling**: Tailwind CSS v4
- **Vision AI**: Google MediaPipe Tasks Vision (`@mediapipe/tasks-vision`)
- **Audio / Video**: YouTube IFrame API & Web Audio API
- **Icons**: Lucide React

## 🚀 Getting Started

### Prerequisites

- Node.js (v18+)
- npm / yarn / pnpm

### Installation

```bash
# Clone the repository
git clone https://github.com/ruthwik-eng/vision-sync.git
cd vision-sync

# Install dependencies
npm install

# Start development server
npm run dev
```

Visit `http://localhost:5174` in your browser and allow webcam access.

## 📜 Scripts

- `npm run dev`: Start Vite development server
- `npm run build`: Build production assets
- `npm run preview`: Preview production build
- `npm run lint`: Run TypeScript type checking
