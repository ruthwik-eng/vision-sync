import { FaceLandmarker, FilesetResolver, ObjectDetector, type Category, type Detection } from '@mediapipe/tasks-vision';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AffectMetric,
  CameraState,
  DetectedEntity,
  DetectionState,
  FaceLandmark,
  FaceModeState,
  SystemState,
  UiState,
} from '../types/vision';

const WASM_ROOT = '/mediapipe/wasm';
const FACE_MODEL = '/models/face_landmarker.task';
const OBJECT_MODEL = '/models/efficientdet_lite0_uint8.tflite';
const OBJECT_SCAN_INTERVAL_MS = 900;
const STATE_UPDATE_INTERVAL_MS = 66;

const idleMetrics: AffectMetric[] = [
  { label: 'Happy', value: 0 },
  { label: 'Sadness', value: 0 },
  { label: 'Surprised', value: 0 },
  { label: 'Anger', value: 0 },
  { label: 'Disgust', value: 0 },
];

const clampPercent = (value: number) => Math.max(0, Math.min(100, Math.round(value * 100)));
const average = (...values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;

const blendshapeScore = (categories: Category[], ...names: string[]) => {
  const scores = names.map((name) => categories.find((category) => category.categoryName === name)?.score ?? 0);
  return Math.max(...scores, 0);
};

type EmotionScore = {
  label: string;
  score: number;
};

const emotionScoresToMetrics = (scores: EmotionScore[]): AffectMetric[] =>
  scores.map((emotion) => ({
    label: emotion.label,
    value: clampPercent(emotion.score),
  }));

const deriveExpressionLabel = (metrics: AffectMetric[], prevLabel = 'Neutral') => {
  const winner = metrics.reduce<AffectMetric | null>(
    (currentWinner, metric) => (!currentWinner || metric.value > currentWinner.value ? metric : currentWinner),
    null,
  );

  // If strongest expressive emotion is under 30%, it is solidly Neutral
  if (!winner || winner.value < 30) {
    return 'Neutral';
  }

  // Hysteresis: to switch away from an already active non-neutral emotion,
  // the new winner must lead the previous emotion by at least 8% margin
  if (prevLabel !== 'Neutral' && prevLabel !== 'Searching' && prevLabel !== winner.label) {
    const prevMetric = metrics.find((m) => m.label === prevLabel);
    if (prevMetric && winner.value - prevMetric.value < 8) {
      return prevLabel;
    }
  }

  return winner.label;
};

const metricsFromLandmarks = (points: FaceLandmark[]): AffectMetric[] => {
  void points;
  return idleMetrics;
};

const metricsFromBlendshapes = (categories: Category[]) => {
  const getScore = (name: string) => blendshapeScore(categories, name);
  const browRaise = Math.max(
    getScore('browInnerUp'),
    average(getScore('browOuterUpLeft'), getScore('browOuterUpRight')),
  );
  const mouthOpen = Math.max(getScore('jawOpen'), getScore('mouthFunnel'), getScore('mouthPucker'));

  const scores: EmotionScore[] = [
    {
      label: 'Happy',
      score: Math.min(1, average(getScore('mouthSmileLeft'), getScore('mouthSmileRight')) * 1.6),
    },
    {
      label: 'Sadness',
      score: Math.min(1, average(getScore('mouthFrownLeft'), getScore('mouthFrownRight')) * 2.2),
    },
    {
      label: 'Surprised',
      score: Math.min(1, average(mouthOpen, browRaise) * 1.3),
    },
    {
      label: 'Angry',
      score: Math.min(
        1,
        average(getScore('browDownLeft'), getScore('browDownRight')) * 1.6 + getScore('mouthPressLeft') * 0.4,
      ),
    },
    {
      label: 'Disgust',
      score: Math.min(
        1,
        average(
          getScore('noseSneerLeft'),
          getScore('noseSneerRight'),
          getScore('cheekSquintLeft'),
          getScore('cheekSquintRight'),
        ) * 1.6,
      ),
    },
  ];

  return emotionScoresToMetrics(scores);
};

const entitiesFromDetections = (detections: Detection[], faceDetected: boolean): DetectionState => {
  const entitiesByLabel = new Map<string, DetectedEntity>();

  detections.forEach((detection, index) => {
    const category = detection.categories[0];
    const rawLabel = category?.displayName || category?.categoryName || `object-${index + 1}`;
    const label = rawLabel.trim().toUpperCase();
    const confidence = category?.score ?? 0;
    const existing = entitiesByLabel.get(label);

    if (!existing || confidence > existing.confidence) {
      entitiesByLabel.set(label, {
        id: `${label}-${index}`,
        label,
        confidence,
      });
    }
  });

  if (faceDetected && !entitiesByLabel.has('PERSON')) {
    entitiesByLabel.set('PERSON', {
      id: 'face-person',
      label: 'PERSON',
      confidence: 0.94,
    });
  }

  const detectedEntities = Array.from(entitiesByLabel.values())
    .sort((left, right) => right.confidence - left.confidence)
    .slice(0, 8);

  return {
    detectedEntities,
    personPresent: detectedEntities.some((entity) => entity.label === 'PERSON') || faceDetected,
    trackingActive: detectedEntities.length > 0 || faceDetected,
  };
};

export const useVisionSystem = () => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const landmarkerRef = useRef<FaceLandmarker | null>(null);
  const objectDetectorRef = useRef<ObjectDetector | null>(null);
  const frameRef = useRef<number | null>(null);
  const lastVideoTimeRef = useRef(-1);
  const lastObjectScanRef = useRef(0);
  const lastObjectDetectionsRef = useRef<Detection[]>([]);
  const lastStateUpdateRef = useRef(0);
  const downsampleCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const smoothedMetricsRef = useRef<AffectMetric[]>(idleMetrics);
  const currentLabelRef = useRef<string>('Searching');

  const [systemState, setSystemState] = useState<SystemState>({
    connected: true,
    playing: true,
    stopped: false,
    scanning: true,
  });
  const [cameraState, setCameraState] = useState<CameraState>({
    streamActive: false,
    grayscaleMode: true,
    scanlineEnabled: true,
    permissionState: 'pending',
  });
  const [detectionState, setDetectionState] = useState<DetectionState>({
    detectedEntities: [],
    personPresent: false,
    trackingActive: false,
  });
  const [faceModeState, setFaceModeState] = useState<FaceModeState>({
    faceDetected: false,
    landmarksActive: false,
    faceMeshPoints: [],
    trackingStatus: 'loading',
    modelReady: false,
    blendshapesActive: false,
  });
  const [affectMetrics, setAffectMetrics] = useState<AffectMetric[]>(idleMetrics);
  const [expressionLabel, setExpressionLabel] = useState('Searching');

  const uiState = useMemo<UiState>(
    () => ({
      overlaysVisible: true,
      panelsVisible: true,
      stopSystemEnabled: !systemState.stopped,
    }),
    [systemState.stopped],
  );

  useEffect(() => {
    if (systemState.stopped) {
      const stream = videoRef.current?.srcObject as MediaStream | null;
      stream?.getTracks().forEach((track) => track.stop());
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
      setCameraState((current) => ({ ...current, streamActive: false }));
      return;
    }

    let stream: MediaStream | null = null;
    let cancelled = false;

    const activateCamera = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraState((current) => ({
          ...current,
          permissionState: 'mock',
          streamActive: false,
        }));
        return;
      }

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: 'user',
            width: { ideal: 1600 },
            height: { ideal: 900 },
          },
          audio: false,
        });

        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }

        setCameraState((current) => ({
          ...current,
          permissionState: 'granted',
          streamActive: true,
        }));
      } catch (error) {
        const permissionDenied =
          error instanceof DOMException && ['NotAllowedError', 'PermissionDeniedError'].includes(error.name);

        setCameraState((current) => ({
          ...current,
          permissionState: permissionDenied ? 'denied' : 'mock',
          streamActive: false,
        }));
      }
    };

    void activateCamera();

    return () => {
      cancelled = true;
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [systemState.stopped]);

  useEffect(() => {
    if (systemState.stopped) {
      setDetectionState({ detectedEntities: [], personPresent: false, trackingActive: false });
      setFaceModeState({
        faceDetected: false,
        landmarksActive: false,
        faceMeshPoints: [],
        trackingStatus: 'inactive',
        modelReady: false,
        blendshapesActive: false,
      });
      setAffectMetrics(idleMetrics);
      setExpressionLabel('Inactive');
      return;
    }

    let cancelled = false;

    const initializeLandmarker = async () => {
      setFaceModeState((current) => ({ ...current, trackingStatus: 'loading' }));

      try {
        const vision = await FilesetResolver.forVisionTasks(WASM_ROOT);

        const createFaceLandmarker = async (delegate: 'GPU' | 'CPU') =>
          FaceLandmarker.createFromOptions(vision, {
            baseOptions: {
              modelAssetPath: FACE_MODEL,
              delegate,
            },
            runningMode: 'VIDEO',
            numFaces: 1,
            outputFaceBlendshapes: true,
            minFaceDetectionConfidence: 0.45,
            minFacePresenceConfidence: 0.45,
            minTrackingConfidence: 0.45,
          });

        try {
          landmarkerRef.current = await createFaceLandmarker('GPU');
        } catch {
          landmarkerRef.current = await createFaceLandmarker('CPU');
        }

        try {
          objectDetectorRef.current = await ObjectDetector.createFromOptions(vision, {
            baseOptions: {
              modelAssetPath: OBJECT_MODEL,
              delegate: 'CPU',
            },
            runningMode: 'VIDEO',
            maxResults: 8,
            scoreThreshold: 0.35,
          });
        } catch {
          objectDetectorRef.current = null;
        }

        const dsCanvas = document.createElement('canvas');
        dsCanvas.width = 320;
        dsCanvas.height = 320;
        downsampleCanvasRef.current = dsCanvas;

        if (cancelled) return;

        setFaceModeState((current) => ({
          ...current,
          modelReady: true,
          trackingStatus: 'searching',
        }));
      } catch {
        if (cancelled) return;

        setFaceModeState((current) => ({
          ...current,
          modelReady: false,
          trackingStatus: 'error',
        }));
        setExpressionLabel('Offline');
      }
    };

    void initializeLandmarker();

    return () => {
      cancelled = true;
      if (frameRef.current) {
        cancelAnimationFrame(frameRef.current);
      }
      landmarkerRef.current?.close();
      landmarkerRef.current = null;
      objectDetectorRef.current?.close();
      objectDetectorRef.current = null;
      downsampleCanvasRef.current = null;
    };
  }, [systemState.stopped]);

  const analyzeFrame = useCallback(() => {
    const video = videoRef.current;
    const landmarker = landmarkerRef.current;
    const objectDetector = objectDetectorRef.current;

    if (!video || !landmarker || systemState.stopped) {
      return;
    }

    if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && video.currentTime !== lastVideoTimeRef.current) {
      lastVideoTimeRef.current = video.currentTime;
      const now = performance.now();
      const result = landmarker.detectForVideo(video, now);
      const landmarks = result.faceLandmarks[0] ?? [];
      const points = landmarks.map<FaceLandmark>((point, index) => ({
        id: index,
        x: point.x,
        y: point.y,
        z: point.z,
      }));
      const blendshapeCategories = result.faceBlendshapes[0]?.categories ?? [];
      const rawMetrics = blendshapeCategories.length > 0 ? metricsFromBlendshapes(blendshapeCategories) : metricsFromLandmarks(points);
      const faceDetected = points.length > 0;

      // Exponential Moving Average (EMA) smoothing:
      // alpha = 0.22 ensures responsiveness while absorbing high-frequency jitter
      const ALPHA = 0.22;
      const smoothedMetrics = faceDetected
        ? rawMetrics.map((rawMetric, index) => {
            const prev = smoothedMetricsRef.current[index]?.value ?? 0;
            const val = Math.round(ALPHA * rawMetric.value + (1 - ALPHA) * prev);
            return { label: rawMetric.label, value: val };
          })
        : idleMetrics;
      smoothedMetricsRef.current = smoothedMetrics;

      const derivedLabel = faceDetected
        ? deriveExpressionLabel(smoothedMetrics, currentLabelRef.current)
        : 'Searching';
      currentLabelRef.current = derivedLabel;

      let objectDetections: Detection[] = [];

      if (objectDetector && now - lastObjectScanRef.current >= OBJECT_SCAN_INTERVAL_MS) {
        lastObjectScanRef.current = now;
        let detectionInput: HTMLVideoElement | HTMLCanvasElement = video;
        const dsCanvas = downsampleCanvasRef.current;
        if (dsCanvas) {
          const ctx = dsCanvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(video, 0, 0, 320, 320);
            detectionInput = dsCanvas;
          }
        }
        objectDetections = objectDetector.detectForVideo(detectionInput, now).detections;
        lastObjectDetectionsRef.current = objectDetections;
      } else {
        objectDetections = lastObjectDetectionsRef.current;
      }

      if (now - lastStateUpdateRef.current >= STATE_UPDATE_INTERVAL_MS) {
        lastStateUpdateRef.current = now;
        setFaceModeState((current) => ({
          ...current,
          faceDetected,
          landmarksActive: faceDetected,
          faceMeshPoints: points,
          trackingStatus: faceDetected ? 'locked' : 'searching',
          modelReady: true,
          blendshapesActive: blendshapeCategories.length > 0,
        }));
        setDetectionState(entitiesFromDetections(objectDetections, faceDetected));
        setAffectMetrics(faceDetected ? smoothedMetrics : idleMetrics);
        setExpressionLabel(faceDetected ? derivedLabel : 'Searching');
      }
    }

    frameRef.current = requestAnimationFrame(analyzeFrame);
  }, [systemState.stopped]);

  useEffect(() => {
    if (!cameraState.streamActive || !faceModeState.modelReady || systemState.stopped) {
      return;
    }

    frameRef.current = requestAnimationFrame(analyzeFrame);

    return () => {
      if (frameRef.current) {
        cancelAnimationFrame(frameRef.current);
      }
    };
  }, [analyzeFrame, cameraState.streamActive, faceModeState.modelReady, systemState.stopped]);

  const stopSystem = () => {
    setSystemState({
      connected: false,
      playing: false,
      stopped: true,
      scanning: false,
    });
  };

  const syncSystem = () => {
    setSystemState({
      connected: true,
      playing: true,
      stopped: false,
      scanning: true,
    });
    setExpressionLabel('Searching');
  };

  return {
    videoRef,
    systemState,
    cameraState,
    detectionState,
    faceModeState,
    uiState,
    affectMetrics,
    expressionLabel,
    stopSystem,
    syncSystem,
  };
};
