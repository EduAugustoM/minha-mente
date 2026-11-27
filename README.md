# Minha Mente

Acervo visual minimalista e organizado para salvar **cenas 3D com prévia em movimento**, **links e pesquisas**, **prompts do X.com**, **vídeos do YouTube/Instagram/Facebook**, **imagens** e **notas rápidas** — combinando a estética editorial do MyMind com previews leves em vídeo (`thumb.webp` + `loop.mp4`).

## Recursos principais

- **Extensão Chrome ("Minha Mente Clipper"):** salve a aba atual em 1 clique (ou `Alt+S`), faça upload de imagens/links/textos pelo botão direito, salve backup de leitura de artigos e grave **prévias 3D de 5 segundos** direto da aba!
- **✦ Same Vibe:** conecta automaticamente imagens e cards com paleta de cores, tags e estética semelhantes.
- **Espaços Inteligentes & Serendipidade:** coleções dinâmicas sem pastas manuais e modo imersivo de descoberta aleatória.
- **Modo Leitura & Upload Direto:** backup de leitura editorial em artigos salvos pela extensão + suporte a colar imagem (`Ctrl+V`), arrastar imagem/PDF ou colar vários links (1 por linha) no card **Nova nota rápida**.
- **Prévias 3D otimizadas:** `thumb.webp` + `loop.mp4` gerenciado por `IntersectionObserver` (máx. 6 vídeos simultâneos) com botão global de pausa.

---

## Como instalar a Extensão no Chrome (20 segundos)

1. Abra `chrome://extensions` no Google Chrome.
2. Ative **Modo do desenvolvedor** (canto superior direito).
3. Clique em **Carregar sem compactação** e selecione a pasta [`extension/`](./extension).
4. Fixe o ícone **m** na barra do Chrome, clique nele, informe a URL do seu app na Vercel (ex: `https://<sua-url-na-vercel>.vercel.app`) e entre com seu e-mail e senha de administrador uma única vez.

> **Atalhos da extensão:** `Alt+S` salva a aba atual na hora; botão direito em qualquer imagem, link ou texto selecionado salva direto no Minha Mente.

---

## Como rodar localmente

```bash
npm install
npm run dev
```

Acesse `http://localhost:3000`.

---

## Configuração Supabase + Vercel

1. Execute [`supabase/migrations/001_init.sql`](./supabase/migrations/001_init.sql) e [`supabase/migrations/002_harden_rls.sql`](./supabase/migrations/002_harden_rls.sql) no **SQL Editor** do Supabase.
2. Em **Vercel → Settings → Environment Variables**, configure:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `ADMIN_EMAIL`
   - *(Opcional)* `SUPABASE_SERVICE_ROLE_KEY` — para rodar `npm run ingest` localmente subindo mídias direto para o Storage.
   - *(Opcional)* `GEMINI_API_KEY` — ativa auto-tagging de imagens, OCR e resumos automáticos via Gemini 2.5 Flash quando você salva pela extensão ou por upload.
