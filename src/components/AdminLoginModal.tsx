"use client";

import React, { useState } from "react";
import { Loader2, Lock, LogOut, X } from "lucide-react";

interface AdminLoginModalProps {
  open: boolean;
  mode: "supabase" | "local";
  isAdmin: boolean;
  reason?: string | null;
  onClose: () => void;
  onSuccess: () => void | Promise<void>;
}

export function AdminLoginModal({
  open,
  mode,
  isAdmin,
  reason,
  onClose,
  onSuccess,
}: AdminLoginModalProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Falha ao entrar.");
        return;
      }
      onClose();
      await onSuccess();
    } catch {
      setError("Erro de rede ao tentar autenticar.");
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    setLoading(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      onSuccess();
      onClose();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-md"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Acesso administrativo"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md rounded-2xl border border-[var(--border-hover)] bg-[var(--bg-surface)] p-6 shadow-2xl"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar"
          className="absolute top-4 right-4 flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mb-4 flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent)]">
            <Lock className="h-4 w-4" />
          </span>
          <div>
            <h2 className="font-serif-editorial text-2xl text-[var(--text-primary)]">
              Minha Mente Admin
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              {mode === "local"
                ? "Modo fallback local ativo"
                : "Conectado ao Supabase"}
            </p>
          </div>
        </div>

        {mode === "local" ? (
          <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 text-xs leading-relaxed text-[var(--text-secondary)]">
            <p>
              As variáveis do Supabase ainda não foram configuradas em{" "}
              <code className="font-mono-code text-[var(--text-primary)]">
                .env.local
              </code>
              .
            </p>
            <p>
              Você já pode testar criação, edição e filtros localmente no
              catálogo de demonstração. Quando configurar o Supabase + Vercel, o
              login exigirá sua conta de administrador.
            </p>
          </div>
        ) : isAdmin ? (
          <div className="space-y-4">
            <p className="text-sm text-[var(--text-secondary)]">
              Você está autenticado como administrador. Pode criar, editar,
              favoritar, ocultar ou excluir cards.
            </p>
            <button
              type="button"
              disabled={loading}
              onClick={handleLogout}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[var(--border-hover)] px-4 py-2.5 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
            >
              <LogOut className="h-4 w-4" />
              <span>Sair da sessão</span>
            </button>
          </div>
        ) : (
          <form onSubmit={handleLogin} className="space-y-3">
            {reason && (
              <p className="rounded-xl border border-[var(--accent)]/30 bg-[var(--accent-soft)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--accent)]">
                {reason}
              </p>
            )}
            <div>
              <label className="mb-1 block text-xs text-[var(--text-secondary)]">
                E-mail
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="seu@email.com"
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--border-hover)] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[var(--text-secondary)]">
                Senha
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--border-hover)] focus:outline-none"
              />
            </div>

            {error && (
              <p className="rounded-lg bg-red-500/10 px-3 py-2 text-xs text-red-400">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--text-primary)] px-4 py-2.5 text-sm font-medium text-[var(--bg-canvas)] transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Entrar para editar</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
