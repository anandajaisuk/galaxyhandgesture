"use client";

import dynamic from "next/dynamic";
import { HandTrackingProvider } from "./context/HandTrackingContext";

const HandTracker = dynamic(
  () => import("./components/HandTracker").then((mod) => mod.HandTracker),
  {
    ssr: false,
    loading: () => (
      <div className="loading">
        <div className="spinner" />
        <p>Loading...</p>
        <style jsx>{`
          .loading {
            position: fixed;
            inset: 0;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            gap: 1rem;
            background: #000;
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
          p {
            color: rgba(255, 255, 255, 0.7);
          }
        `}</style>
      </div>
    ),
  }
);

export default function Home() {
  return (
    <HandTrackingProvider>
      <HandTracker />
    </HandTrackingProvider>
  );
}
