"use client";

import { useEffect } from "react";
import { useHandTrackingContext } from "../context/HandTrackingContext";

export function HiddenVideoTracker() {
  const { videoRef, canvasRef, landmarks } = useHandTrackingContext();

  // Draw landmarks (optional - for debugging, hidden)
  useEffect(() => {
    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }, [landmarks, canvasRef, videoRef]);

  return (
    <div className="hidden-video">
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
      />
      <canvas ref={canvasRef} />

      <style jsx>{`
        .hidden-video {
          position: fixed;
          bottom: 0;
          right: 0;
          width: 1px;
          height: 1px;
          overflow: hidden;
          opacity: 0;
          pointer-events: none;
        }

        video, canvas {
          width: 320px;
          height: 240px;
        }
      `}</style>
    </div>
  );
}

