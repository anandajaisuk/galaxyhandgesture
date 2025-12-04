"use client";

import { useEffect, useRef } from "react";
import { HandPosition } from "../context/HandTrackingContext";

interface Scene3DIframeProps {
  handPosition: HandPosition | null;
  fingerCount: number;
  handDetected: boolean;
}

export function Scene3DIframe({ handPosition, fingerCount, handDetected }: Scene3DIframeProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    if (iframeRef.current?.contentWindow) {
      iframeRef.current.contentWindow.postMessage({
        type: "handData",
        handPosition,
        fingerCount,
        handDetected,
      }, "*");
    }
  }, [handPosition, fingerCount, handDetected]);

  return (
    <div className="scene-container">
      <iframe
        ref={iframeRef}
        src="/scene"
        className="scene-iframe"
        title="3D Scene"
      />

      {/* Control hints */}
      <div className="hints">
        <div className={`hint ${handDetected ? "active" : ""}`}>
          <span className="hint-icon">👋</span>
          <span>{handDetected ? "Hand detected" : "Show your hand"}</span>
        </div>
        <div className={`hint ${handDetected ? "active" : ""}`}>
          <span className="hint-icon">🌌</span>
          <span>Move to explore space</span>
        </div>
      </div>

      <style jsx>{`
        .scene-container {
          position: fixed;
          inset: 0;
          width: 100vw;
          height: 100vh;
          background: #000;
        }

        .scene-iframe {
          width: 100%;
          height: 100%;
          border: none;
          background: transparent;
        }

        .hints {
          position: fixed;
          bottom: 2rem;
          left: 50%;
          transform: translateX(-50%);
          display: flex;
          gap: 1rem;
          z-index: 10;
        }

        .hint {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          padding: 0.75rem 1.25rem;
          background: rgba(0, 0, 0, 0.5);
          backdrop-filter: blur(10px);
          border-radius: 2rem;
          border: 1px solid rgba(255, 255, 255, 0.1);
          font-size: 0.875rem;
          color: rgba(255, 255, 255, 0.5);
          transition: all 0.3s ease;
        }

        .hint.active {
          border-color: rgba(99, 102, 241, 0.5);
          color: rgba(255, 255, 255, 0.9);
          background: rgba(99, 102, 241, 0.2);
        }

        .hint-icon {
          font-size: 1.1rem;
        }
      `}</style>
    </div>
  );
}
