"use client";

import React from "react";
import {
  Layers,
  Lock,
  Moon,
  Pause,
  Play,
  Sparkles,
  Sun,
  Unlock,
} from "lucide-react";
import { useMotion } from "@/components/MotionContext";

interface LeftRailProps {
  theme: "dark" | "light";
  onToggleTheme: () => void;
  onOpenSerendipity: () => void;
  onOpenSpaces: () => void;
  hasActiveSpace: boolean;
  isAdmin: boolean;
  mode: "supabase" | "local";
  onOpenAdmin: () => void;
}

export function LeftRail({
  theme,
  onToggleTheme,
  onOpenSerendipity,
  onOpenSpaces,
  hasActiveSpace,
  isAdmin,
  mode,
  onOpenAdmin,
}: LeftRailProps) {
  const { motionEnabled, toggleMotion } = useMotion();

  return (
    <>
      {/* Rail lateral desktop estilo MyMind */}
      <aside
        aria-label="Navegação lateral"
        className="fixed inset-y-0 left-0 z-30 hidden w-14 flex-col items-center justify-between border-r border-[var(--border-subtle)] bg-[var(--bg-rail)] py-6 md:flex"
      >
        {/* Marca vertical */}
        <a
          href="#top"
          className="group flex flex-col items-center gap-3 text-[var(--text-tertiary)] transition-colors hover:text-[var(--text-primary)]"
          title="Minha Mente"
        >
          <span className="flex h-6 w-6 items-center justify-center rounded-full border border-[var(--border-hover)] text-[11px] font-medium text-[var(--text-secondary)] group-hover:border-[var(--accent)] group-hover:text-[var(--accent)]">
            m
          </span>
          <span
            className="text-[11px] font-medium tracking-[0.18em] lowercase"
            style={{ writingMode: "vertical-rl", transform: "rotate(180deg)" }}
          >
            minha mente
          </span>
        </a>

        {/* Ações inferiores */}
        <div className="flex flex-col items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenSpaces}
            title="Espaços Inteligentes"
            aria-pressed={hasActiveSpace}
            className={`flex h-9 w-9 items-center justify-center rounded-full transition-colors ${
              hasActiveSpace
                ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                : "text-[var(--text-tertiary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Layers className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onOpenSerendipity}
            title="Serendipidade — redescobrir referências"
            className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--text-tertiary)] transition-colors hover:bg-[var(--bg-surface)] hover:text-[var(--accent)]"
          >
            <Sparkles className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={toggleMotion}
            title={
              motionEnabled
                ? "Pausar prévias 3D em movimento"
                : "Ativar prévias 3D em movimento"
            }
            aria-pressed={motionEnabled}
            className={`flex h-9 w-9 items-center justify-center rounded-full transition-colors ${
              motionEnabled
                ? "text-[var(--accent)] hover:bg-[var(--accent-soft)]"
                : "text-[var(--text-tertiary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
            }`}
          >
            {motionEnabled ? (
              <Pause className="h-4 w-4" />
            ) : (
              <Play className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            title={
              theme === "dark" ? "Mudar para modo claro" : "Mudar para modo escuro"
            }
            className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--text-tertiary)] transition-colors hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenAdmin}
            title={
              mode === "local"
                ? "Modo fallback local ativo"
                : isAdmin
                  ? "Administrador autenticado"
                  : "Entrar como administrador"
            }
            className={`flex h-9 w-9 items-center justify-center rounded-full transition-colors ${
              isAdmin
                ? "text-emerald-400 hover:bg-emerald-500/10"
                : "text-[var(--text-tertiary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
            }`}
          >
            {isAdmin ? (
              <Unlock className="h-4 w-4" />
            ) : (
              <Lock className="h-4 w-4" />
            )}
          </button>
        </div>
      </aside>

      {/* Barra compacta no mobile */}
      <div className="fixed inset-x-0 bottom-3 z-30 mx-auto flex w-fit items-center gap-1 rounded-full border border-[var(--border-hover)] bg-[var(--bg-elevated)] px-3 py-1.5 shadow-xl backdrop-blur-xl md:hidden">
        <button
          type="button"
          onClick={onOpenSpaces}
          aria-label="Espaços Inteligentes"
          className={`flex h-8 w-8 items-center justify-center rounded-full ${
            hasActiveSpace ? "text-[var(--accent)]" : "text-[var(--text-secondary)]"
          }`}
        >
          <Layers className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onOpenSerendipity}
          aria-label="Serendipidade"
          className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-secondary)]"
        >
          <Sparkles className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={toggleMotion}
          aria-label="Alternar prévias em movimento"
          className={`flex h-8 w-8 items-center justify-center rounded-full ${
            motionEnabled ? "text-[var(--accent)]" : "text-[var(--text-secondary)]"
          }`}
        >
          {motionEnabled ? (
            <Pause className="h-4 w-4" />
          ) : (
            <Play className="h-4 w-4" />
          )}
        </button>
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label="Alternar tema"
          className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-secondary)]"
        >
          {theme === "dark" ? (
            <Sun className="h-4 w-4" />
          ) : (
            <Moon className="h-4 w-4" />
          )}
        </button>
        <button
          type="button"
          onClick={onOpenAdmin}
          aria-label="Administração"
          className={`flex h-8 w-8 items-center justify-center rounded-full ${
            isAdmin ? "text-emerald-400" : "text-[var(--text-secondary)]"
          }`}
        >
          {isAdmin ? (
            <Unlock className="h-4 w-4" />
          ) : (
            <Lock className="h-4 w-4" />
          )}
        </button>
      </div>
    </>
  );
}
