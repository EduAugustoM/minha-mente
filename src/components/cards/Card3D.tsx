"use client";

import React, { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Box } from "lucide-react";
import type { Card } from "@/types/card";
import { CardShell } from "@/components/cards/CardShell";
import { useMotion } from "@/components/MotionContext";

interface Card3DProps {
  card: Card;
  onOpen: () => void;
  onToggleFavorite: () => void;
  onTagClick: (tag: string) => void;
  isAdmin: boolean;
}

export function Card3D({
  card,
  onOpen,
  onToggleFavorite,
  isAdmin,
}: Card3DProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const { registerVideo, motionEnabled } = useMotion();
  const [videoReady, setVideoReady] = useState(false);

  useEffect(() => {
    setVideoReady(false);
    return registerVideo(videoRef.current, card.video_loop_url);
  }, [card.video_loop_url, registerVideo]);

  const bgFallback = card.colors?.[0] || "#16202a";
  const accentFallback = card.colors?.[1] || "#3ecf8e";

  return (
    <CardShell
      card={card}
      onOpen={onOpen}
      onToggleFavorite={onToggleFavorite}
      isAdmin={isAdmin}
    >
      {/* Mídia 3D: thumb.webp + loop.mp4 controlado por IntersectionObserver */}
      <div
        className="relative w-full overflow-hidden bg-black/30"
        style={{ aspectRatio: String(card.aspect_ratio || 1.6) }}
      >
        {card.thumb_url ? (
          <img
            src={card.thumb_url}
            alt={card.title}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
        ) : (
          <div
            className="flex h-full w-full flex-col items-center justify-center gap-2 p-4 text-center"
            style={{
              background: `radial-gradient(circle at 30% 25%, ${accentFallback}33, ${bgFallback} 75%)`,
            }}
          >
            <Box className="h-6 w-6 text-white/70" />
            <span className="font-mono-code text-[11px] text-white/70">
              {card.preview_status === "pending"
                ? "Prévia 3D pendente — rode npm run ingest"
                : card.title}
            </span>
          </div>
        )}

        {card.video_loop_url && (
          <video
            ref={videoRef}
            autoPlay
            muted
            loop
            playsInline
            preload="none"
            aria-hidden="true"
            onPlaying={() => setVideoReady(true)}
            onEmptied={() => setVideoReady(false)}
            className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-300 ${
              motionEnabled && videoReady ? "opacity-100" : "opacity-0"
            }`}
          />
        )}

        {/* Badge discreta 3D no canto superior esquerdo */}
        <div className="pointer-events-none absolute top-2.5 left-2.5 flex items-center gap-1.5 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-medium text-white/90 backdrop-blur-md">
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              card.video_loop_url && motionEnabled
                ? "bg-emerald-400"
                : "bg-white/60"
            }`}
          />
          <span>3D</span>
        </div>
      </div>

      {/* Rodapé minimalista inspirado no swipe.alanicolas */}
      <div className="flex items-start justify-between gap-2 p-3.5">
        <div className="min-w-0">
          <h3 className="truncate text-[14px] font-medium text-[var(--text-primary)]">
            {card.title}
          </h3>
          <p className="mt-0.5 truncate text-[12px] text-[var(--text-secondary)]">
            {card.author || "Cena 3D"}
            {card.stack?.[0] ? ` · ${card.stack[0]}` : ""}
          </p>
        </div>

        {card.url && (
          <a
            href={card.url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            aria-label={`Abrir ${card.title} em nova aba`}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--text-secondary)] transition-colors hover:border-[var(--border-hover)] hover:text-[var(--text-primary)]"
          >
            <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
        )}
      </div>
    </CardShell>
  );
}
