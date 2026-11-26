"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

interface MotionContextValue {
  motionEnabled: boolean;
  toggleMotion: () => void;
  registerVideo: (el: HTMLVideoElement | null, src: string | null) => () => void;
}

const MotionContext = createContext<MotionContextValue>({
  motionEnabled: true,
  toggleMotion: () => {},
  registerVideo: () => () => {},
});

const MAX_CONCURRENT_VIDEOS = 6;
const STORAGE_KEY = "minha-mente:motion";

export function MotionProvider({ children }: { children: React.ReactNode }) {
  const [motionEnabled, setMotionEnabled] = useState(true);
  const observerRef = useRef<IntersectionObserver | null>(null);
  const videoSrcMapRef = useRef<Map<HTMLVideoElement, string>>(new Map());
  const intersectingSetRef = useRef<Set<HTMLVideoElement>>(new Set());
  const activePlayingRef = useRef<Set<HTMLVideoElement>>(new Set());
  const motionRef = useRef(motionEnabled);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === "paused") {
        setMotionEnabled(false);
        motionRef.current = false;
      } else {
        setMotionEnabled(true);
        motionRef.current = true;
      }
    } catch {
      // ignora restrições de storage
    }
  }, []);

  const deactivateVideo = useCallback((video: HTMLVideoElement) => {
    video.pause();
    if (video.hasAttribute("src")) {
      video.removeAttribute("src");
      video.load();
    }
    video.dataset.playing = "false";
    activePlayingRef.current.delete(video);
  }, []);

  const syncPlayback = useCallback(() => {
    const canPlay =
      motionRef.current &&
      typeof document !== "undefined" &&
      document.visibilityState !== "hidden";

    if (!canPlay) {
      for (const video of Array.from(activePlayingRef.current)) {
        deactivateVideo(video);
      }
      return;
    }

    const viewportCenter = window.innerHeight / 2;
    const candidates = Array.from(intersectingSetRef.current)
      .filter((v) => videoSrcMapRef.current.has(v))
      .map((v) => {
        const rect = v.getBoundingClientRect();
        const center = rect.top + rect.height / 2;
        return { video: v, distance: Math.abs(center - viewportCenter) };
      })
      .sort((a, b) => a.distance - b.distance)
      .slice(0, MAX_CONCURRENT_VIDEOS)
      .map((item) => item.video);

    const desiredSet = new Set(candidates);

    for (const active of Array.from(activePlayingRef.current)) {
      if (!desiredSet.has(active)) {
        deactivateVideo(active);
      }
    }

    for (const target of desiredSet) {
      const src = videoSrcMapRef.current.get(target);
      if (!src) continue;
      if (target.getAttribute("src") !== src) {
        target.src = src;
      }
      if (!activePlayingRef.current.has(target)) {
        activePlayingRef.current.add(target);
        target.play().catch(() => {
          // Alguns navegadores podem bloquear autoplay se não estiver mutado; garantimos muted
        });
      }
    }
  }, [deactivateVideo]);

  useEffect(() => {
    motionRef.current = motionEnabled;
    syncPlayback();
  }, [motionEnabled, syncPlayback]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const video = entry.target as HTMLVideoElement;
          if (entry.isIntersecting) {
            intersectingSetRef.current.add(video);
          } else {
            intersectingSetRef.current.delete(video);
          }
        }
        syncPlayback();
      },
      {
        rootMargin: "80px 0px",
        threshold: 0.15,
      }
    );

    observerRef.current = observer;

    for (const video of videoSrcMapRef.current.keys()) {
      observer.observe(video);
    }

    const onVisibility = () => syncPlayback();
    const onScrollOrResize = () => syncPlayback();

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("resize", onScrollOrResize, { passive: true });
    window.addEventListener("scroll", onScrollOrResize, { passive: true });

    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("resize", onScrollOrResize);
      window.removeEventListener("scroll", onScrollOrResize);
    };
  }, [syncPlayback]);

  const toggleMotion = useCallback(() => {
    setMotionEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(STORAGE_KEY, next ? "playing" : "paused");
      } catch {
        // ignora
      }
      return next;
    });
  }, []);

  const registerVideo = useCallback(
    (el: HTMLVideoElement | null, src: string | null) => {
      if (!el || !src) return () => {};

      videoSrcMapRef.current.set(el, src);
      observerRef.current?.observe(el);

      // Checagem imediata caso o elemento já esteja visível na viewport
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight + 80 && rect.bottom > -80) {
        intersectingSetRef.current.add(el);
        syncPlayback();
      }

      return () => {
        observerRef.current?.unobserve(el);
        intersectingSetRef.current.delete(el);
        videoSrcMapRef.current.delete(el);
        deactivateVideo(el);
      };
    },
    [deactivateVideo, syncPlayback]
  );

  return (
    <MotionContext.Provider
      value={{ motionEnabled, toggleMotion, registerVideo }}
    >
      {children}
    </MotionContext.Provider>
  );
}

export function useMotion() {
  return useContext(MotionContext);
}
