export type SystemState = {
  connected: boolean;
  playing: boolean;
  stopped: boolean;
  scanning: boolean;
};

export type CameraState = {
  streamActive: boolean;
  grayscaleMode: boolean;
  scanlineEnabled: boolean;
  permissionState: 'pending' | 'granted' | 'denied' | 'mock';
};

export type DetectedEntity = {
  id: string;
  label: string;
  confidence: number;
};

export type DetectionState = {
  detectedEntities: DetectedEntity[];
  personPresent: boolean;
  trackingActive: boolean;
};

export type FaceLandmark = {
  id: number;
  x: number;
  y: number;
  z?: number;
};

export type FaceModeState = {
  faceDetected: boolean;
  landmarksActive: boolean;
  faceMeshPoints: FaceLandmark[];
  trackingStatus: 'loading' | 'locked' | 'searching' | 'inactive' | 'error';
  modelReady: boolean;
  blendshapesActive: boolean;
};

export type UiState = {
  overlaysVisible: boolean;
  panelsVisible: boolean;
  stopSystemEnabled: boolean;
};

export type AffectMetric = {
  label: string;
  value: number;
};

export type AudioProfile = {
  label: string;
  description: string;
  enabled: boolean;
};
