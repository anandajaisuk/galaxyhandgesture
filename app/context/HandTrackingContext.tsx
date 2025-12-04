"use client";

import React, { createContext, useContext, useState, useCallback, useRef, useEffect } from "react";
import {
  FilesetResolver,
  HandLandmarker,
  HandLandmarkerResult,
  NormalizedLandmark,
} from "@mediapipe/tasks-vision";

export interface HandPosition {
  x: number;
  y: number;
  z: number; // Based on hand size - closer hand = larger value
}

interface HandTrackingState {
  fingerCount: number;
  isLoading: boolean;
  isModelReady: boolean;
  error: string | null;
  landmarks: HandLandmarkerResult | null;
  handPosition: HandPosition | null;
  handDetected: boolean;
}

interface HandTrackingContextType extends HandTrackingState {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  cameraReady: boolean;
  cameraError: string | null;
}

const defaultState: HandTrackingState = {
  fingerCount: 0,
  isLoading: true,
  isModelReady: false,
  error: null,
  landmarks: null,
  handPosition: null,
  handDetected: false,
};

const HandTrackingContext = createContext<HandTrackingContextType | null>(null);

export function useHandTrackingContext() {
  const context = useContext(HandTrackingContext);
  if (!context) {
    throw new Error("useHandTrackingContext must be used within HandTrackingProvider");
  }
  return context;
}

export function HandTrackingProvider({ children }: { children: React.ReactNode }) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [state, setState] = useState<HandTrackingState>(defaultState);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const handLandmarkerRef = useRef<HandLandmarker | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const lastVideoTimeRef = useRef<number>(-1);

  const countFingers = useCallback((hand: NormalizedLandmark[]): number => {
    if (!hand || hand.length < 21) return 0;

    const fingerTips = [4, 8, 12, 16, 20];
    const fingerPips = [2, 6, 10, 14, 18];

    let count = 0;

    const thumbTip = hand[4];
    const thumbIp = hand[3];
    const isRightHand = hand[17].x < hand[5].x;

    if (isRightHand) {
      if (thumbTip.x > thumbIp.x) count++;
    } else {
      if (thumbTip.x < thumbIp.x) count++;
    }

    for (let i = 1; i < 5; i++) {
      const tipY = hand[fingerTips[i]].y;
      const pipY = hand[fingerPips[i]].y;

      if (tipY < pipY) {
        count++;
      }
    }

    return count;
  }, []);

  const calculateHandPosition = useCallback((hand: NormalizedLandmark[]): HandPosition | null => {
    if (!hand || hand.length < 21) return null;

    // Calculate palm center
    const palmIndices = [0, 5, 9, 13, 17];
    let sumX = 0, sumY = 0;

    palmIndices.forEach(idx => {
      sumX += hand[idx].x;
      sumY += hand[idx].y;
    });

    const x = sumX / palmIndices.length;
    const y = sumY / palmIndices.length;

    // Calculate hand size (distance from wrist to middle fingertip)
    // Larger hand in frame = closer to camera = larger z value
    const wrist = hand[0];
    const middleTip = hand[12];
    const handSize = Math.sqrt(
      Math.pow(middleTip.x - wrist.x, 2) + 
      Math.pow(middleTip.y - wrist.y, 2)
    );

    // Normalize: handSize typically ranges from ~0.15 (far) to ~0.35 (close at normal distance)
    // Map to z value with gentler scaling for comfortable hand distance
    const z = Math.min(Math.max((handSize - 0.1) * 2.5, 0.2), 1.2);

    return { x, y, z };
  }, []);

  const detectHands = useCallback(() => {
    const video = videoRef.current;
    const handLandmarker = handLandmarkerRef.current;

    if (!video || !handLandmarker || video.readyState < 2) {
      animationFrameRef.current = requestAnimationFrame(detectHands);
      return;
    }

    if (video.currentTime !== lastVideoTimeRef.current) {
      lastVideoTimeRef.current = video.currentTime;

      try {
        const results = handLandmarker.detectForVideo(video, performance.now());

        if (results.landmarks && results.landmarks.length > 0) {
          const hand = results.landmarks[0];
          const count = countFingers(hand);
          const position = calculateHandPosition(hand);

          setState((prev) => ({
            ...prev,
            fingerCount: count,
            landmarks: results,
            handPosition: position,
            handDetected: true,
          }));
        } else {
          setState((prev) => ({
            ...prev,
            fingerCount: 0,
            landmarks: null,
            handPosition: null,
            handDetected: false,
          }));
        }
      } catch (err) {
        console.error("Detection error:", err);
      }
    }

    animationFrameRef.current = requestAnimationFrame(detectHands);
  }, [countFingers, calculateHandPosition]);

  // Initialize MediaPipe FIRST
  useEffect(() => {
    let isMounted = true;

    const initializeMediaPipe = async () => {
      try {
        console.log("Loading MediaPipe...");
        const vision = await FilesetResolver.forVisionTasks(
          "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm"
        );

        const handLandmarker = await HandLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath:
              "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",
            delegate: "GPU",
          },
          runningMode: "VIDEO",
          numHands: 1,
          minHandDetectionConfidence: 0.7, // เพิ่ม confidence เพื่อลด false positive
          minHandPresenceConfidence: 0.7,
          minTrackingConfidence: 0.6,
        });

        if (isMounted) {
          console.log("MediaPipe loaded successfully!");
          handLandmarkerRef.current = handLandmarker;
          setState((prev) => ({ ...prev, isLoading: false, isModelReady: true }));
        }
      } catch (err) {
        console.error("Failed to initialize hand landmarker:", err);
        if (isMounted) {
          setState((prev) => ({
            ...prev,
            isLoading: false,
            isModelReady: true,
            error: "Failed to load hand tracking model",
          }));
        }
      }
    };

    initializeMediaPipe();

    return () => {
      isMounted = false;
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
      if (handLandmarkerRef.current) {
        handLandmarkerRef.current.close();
      }
    };
  }, []);

  // Initialize camera AFTER MediaPipe is ready
  useEffect(() => {
    if (!state.isModelReady) return;

    const startCamera = async () => {
      try {
        console.log("Starting camera...");
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            width: { ideal: 640 },
            height: { ideal: 480 },
            facingMode: "user",
          },
        });

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.onloadedmetadata = () => {
            videoRef.current?.play();
            setCameraReady(true);
            console.log("Camera ready!");
            detectHands();
          };
        }
      } catch (err) {
        console.error("Camera error:", err);
        setCameraError("Unable to access camera. Please allow camera permissions.");
      }
    };

    startCamera();

    return () => {
      if (videoRef.current?.srcObject) {
        const tracks = (videoRef.current.srcObject as MediaStream).getTracks();
        tracks.forEach((track) => track.stop());
      }
    };
  }, [state.isModelReady, detectHands]);

  return (
    <HandTrackingContext.Provider
      value={{
        ...state,
        videoRef,
        canvasRef,
        cameraReady,
        cameraError,
      }}
    >
      {children}
    </HandTrackingContext.Provider>
  );
}
