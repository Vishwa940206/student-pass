"use client";
import { useEffect, useRef, useState } from "react";
import jsQR from "jsqr";

type Detector = { detect: (s: CanvasImageSource) => Promise<{ rawValue: string }[]> };

/**
 * Rear camera + QR decoding. Uses the browser's BarcodeDetector where it exists (Android Chrome),
 * otherwise decodes frames with jsQR (iPhone Safari). Calls onCode once per match with `prefix`.
 */
export function useQrScanner(active: boolean, prefix: string, onCode: (code: string) => void) {
  const video = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [torch, setTorch] = useState<{ supported: boolean; on: boolean }>({ supported: false, on: false });
  const track = useRef<MediaStreamTrack | null>(null);
  const cb = useRef(onCode);
  useEffect(() => { cb.current = onCode; });

  useEffect(() => {
    if (!active) return;
    let stream: MediaStream | undefined;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    const BD = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector;
    const detector = BD ? new BD({ formats: ["qr_code"] }) : null;

    const decode = async (v: HTMLVideoElement): Promise<string | null> => {
      if (detector) {
        const hits = await detector.detect(v).catch(() => []);
        return hits.find((h) => h.rawValue.startsWith(prefix))?.rawValue ?? null;
      }
      if (!ctx || !v.videoWidth) return null;
      const scale = Math.min(1, 720 / Math.max(v.videoWidth, v.videoHeight));
      canvas.width = Math.round(v.videoWidth * scale); canvas.height = Math.round(v.videoHeight * scale);
      ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
      const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const r = jsQR(img.data, img.width, img.height, { inversionAttempts: "dontInvert" });
      return r?.data.startsWith(prefix) ? r.data : null;
    };

    navigator.mediaDevices?.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false })
      .then(async (s) => {
        stream = s;
        if (stopped || !video.current) return;
        const t = s.getVideoTracks()[0];
        track.current = t;
        const caps = (t.getCapabilities?.() ?? {}) as { torch?: boolean };
        setTorch({ supported: !!caps.torch, on: false });
        video.current.srcObject = s;
        video.current.setAttribute("playsinline", "true");
        await video.current.play().catch(() => {});
        setReady(true); setError(null);
        const loop = async () => {
          if (stopped || !video.current) return;
          const code = await decode(video.current);
          if (code && !stopped) { cb.current(code); return; }
          timer = setTimeout(loop, detector ? 120 : 180);
        };
        loop();
      })
      .catch(() => setError("Camera blocked. Allow camera access for this site, or type the code instead."));
    if (!navigator.mediaDevices) setTimeout(() => setError("This browser can’t open the camera. Type the code instead."), 0);

    return () => {
      stopped = true; clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
      track.current = null; setReady(false);
    };
  }, [active, prefix]);

  const toggleTorch = async () => {
    const t = track.current; if (!t) return;
    const on = !torch.on;
    try { await t.applyConstraints({ advanced: [{ torch: on } as MediaTrackConstraintSet] }); setTorch({ supported: true, on }); } catch { setTorch({ supported: false, on: false }); }
  };

  return { video, error, ready, torch, toggleTorch };
}
