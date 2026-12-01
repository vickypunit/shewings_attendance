"use client";

import { useEffect, useRef, useState } from "react";

type Evidence = {
  photo_url?: string | null;
  latitude?: number | string | null;
  longitude?: number | string | null;
  accuracy_m?: number | string | null;
  captured_at?: string | null;
};

function numeric(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function capturedAt(value: string | null | undefined): string | null {
  if (!value) return null;
  const normalized = value.includes("T") ? value : value.replace(" ", "T");
  const hasTimezone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(normalized);
  const date = new Date(hasTimezone ? normalized : `${normalized}+05:30`);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

export function AdminAttendanceEvidence({ evidence, event }: { evidence?: Evidence | null; event: "Check-in" | "Check-out" }) {
  const photoUrl = evidence?.photo_url || null;
  const latitude = numeric(evidence?.latitude);
  const longitude = numeric(evidence?.longitude);
  const accuracy = numeric(evidence?.accuracy_m);
  const timestamp = capturedAt(evidence?.captured_at);
  const hasEvidence = Boolean(photoUrl || latitude !== null || longitude !== null || accuracy !== null || timestamp);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [imageState, setImageState] = useState<"idle" | "loading" | "ready" | "expired" | "attendance_denied" | "photo_denied" | "error">("idle");
  const [previewOpen, setPreviewOpen] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const photoContainer = useRef<HTMLDivElement>(null);
  const [shouldLoadPhoto, setShouldLoadPhoto] = useState(false);

  useEffect(() => {
    if (!photoUrl || !photoContainer.current || shouldLoadPhoto) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setShouldLoadPhoto(true);
        observer.disconnect();
      }
    }, { rootMargin: "120px" });
    observer.observe(photoContainer.current);
    return () => observer.disconnect();
  }, [photoUrl, shouldLoadPhoto]);

  useEffect(() => {
    if (!photoUrl || !shouldLoadPhoto) return;
    let active = true;
    let objectUrl: string | null = null;
    setImageState("loading");
    void fetch(`/api/attendance/evidence?scope=admin&url=${encodeURIComponent(photoUrl)}`, { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) {
          if (response.status === 401 || response.status === 403) {
            const body = await response.json().catch(() => null) as { code?: string } | null;
            if (active) {
              setImageState(response.status === 401 ? "expired" : body?.code === "attendance_forbidden" ? "attendance_denied" : body?.code === "photo_forbidden" ? "photo_denied" : "error");
            }
          } else if (active) setImageState("error");
          return;
        }
        const blob = await response.blob();
        if (!blob.type.startsWith("image/")) {
          if (active) setImageState("error");
          return;
        }
        objectUrl = URL.createObjectURL(blob);
        if (active) {
          setImageUrl(objectUrl);
          setImageState("ready");
        }
      })
      .catch(() => { if (active) setImageState("error"); });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [photoUrl, shouldLoadPhoto, retryCount]);

  useEffect(() => {
    if (!previewOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") setPreviewOpen(false); };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [previewOpen]);

  if (!evidence) return null;
  if (!hasEvidence) return <section className="min-w-40 rounded-lg border border-gray-200 bg-white p-2.5" aria-label={`${event} evidence`}><p className="text-xs font-semibold text-gray-700">{event}</p><p className="mt-2 text-xs text-gray-500">No evidence available</p></section>;

  return (
    <section className="min-w-40 space-y-2 rounded-lg border border-gray-200 bg-white p-2.5" aria-label={`${event} evidence`}>
      <p className="text-xs font-semibold text-gray-700">{event}</p>
      {photoUrl && (
        <div ref={photoContainer}>
          {imageState === "idle" && <div className="flex h-20 w-28 items-center justify-center rounded-md bg-gray-100 text-xs text-gray-500">Photo available</div>}
          {imageState === "loading" && <div className="flex h-20 w-28 items-center justify-center rounded-md bg-gray-100 text-xs text-gray-500" role="status">Loading photo…</div>}
          {imageState === "ready" && imageUrl && <button type="button" onClick={() => setPreviewOpen(true)} className="block rounded-md focus:outline-none focus:ring-2 focus:ring-brand" aria-label={`Open ${event.toLowerCase()} photo preview`}><img src={imageUrl} alt={`${event} attendance evidence`} className="h-20 w-28 rounded-md object-cover" /></button>}
          {imageState === "expired" && <p className="max-w-48 text-xs text-amber-800" role="status">Your session expired. <a className="underline" href="/login?expired=1">Sign in again</a>.</p>}
          {imageState === "attendance_denied" && <p className="max-w-48 text-xs text-amber-800" role="status">Your account lacks the attendance permission required for evidence.</p>}
          {imageState === "photo_denied" && <p className="max-w-48 text-xs text-amber-800" role="status">The backend denied access to this photo. Check the photo URL and its access permissions.</p>}
          {imageState === "error" && <div className="max-w-48 text-xs text-gray-600" role="status"><p>Photo could not be loaded. It may be unavailable or the link may have expired.</p><button className="mt-1 font-medium text-brand underline" type="button" onClick={() => { setImageState("loading"); setRetryCount((n) => n + 1); }}>Try again</button></div>}
        </div>
      )}
      {latitude !== null && longitude !== null && <div className="text-xs text-gray-600"><p className="tabular-nums">{latitude.toFixed(5)}, {longitude.toFixed(5)}</p><a className="font-medium text-brand underline" href={`https://www.google.com/maps?q=${latitude},${longitude}`} target="_blank" rel="noreferrer">View on map</a></div>}
      {accuracy !== null && <p className="text-xs text-gray-600">Accuracy: {Math.round(accuracy)} m</p>}
      {timestamp && <p className="text-xs text-gray-600">Captured: {timestamp} IST</p>}

      {previewOpen && imageUrl && <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4" role="dialog" aria-modal="true" aria-label={`${event} attendance photo preview`} onClick={() => setPreviewOpen(false)}><div className="relative max-h-full max-w-5xl" onClick={(e) => e.stopPropagation()}><button type="button" className="absolute -right-3 -top-3 rounded-full bg-white px-3 py-1.5 text-sm font-semibold text-gray-900 shadow" onClick={() => setPreviewOpen(false)} autoFocus>Close</button><img src={imageUrl} alt={`${event} attendance evidence preview`} className="max-h-[85vh] max-w-full rounded-lg object-contain" /></div></div>}
    </section>
  );
}
