"use client";

import { useHandTrackingContext } from "../context/HandTrackingContext";
import { Scene3DIframe } from "./Scene3DIframe";
import { HiddenVideoTracker } from "./HiddenVideoTracker";

export function HandTracker() {
  const { handPosition, fingerCount, handDetected, isLoading, isModelReady } = useHandTrackingContext();

  return (
    <>
      {/* Hidden video for hand tracking */}
      <HiddenVideoTracker />

      {/* Full screen 3D Scene */}
      <Scene3DIframe
        handPosition={handPosition}
        fingerCount={fingerCount}
        handDetected={handDetected}
      />

      {/* Loading overlay */}
      {isLoading && (
        <div className="loading-overlay">
          <div className="spinner" />
          <p>Loading AI Model...</p>
        </div>
      )}

      <style jsx>{`
        .loading-overlay {
          position: fixed;
          inset: 0;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 1rem;
          background: #000;
          z-index: 100;
        }

        .spinner {
          width: 48px;
          height: 48px;
          border: 3px solid rgba(255, 255, 255, 0.1);
          border-top-color: #6366f1;
          border-radius: 50%;
          animation: spin 1s linear infinite;
        }

        @keyframes spin {
          to { transform: rotate(360deg); }
        }

        .loading-overlay p {
          color: rgba(255, 255, 255, 0.7);
          font-size: 1rem;
        }
      `}</style>
    </>
  );
}
