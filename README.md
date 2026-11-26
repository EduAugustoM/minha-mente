# Minha Mente

Acervo visual minimalista e organizado para salvar **cenas 3D com prévia em movimento**, **links e pesquisas**, **prompts do X.com**, **vídeos do YouTube/Instagram**, **imagens** e **notas rápidas** — combinando a estética editorial do MyMind com o sistema leve de previews em loop (`thumb.webp` + `loop.mp4`).

## Recursos principais

- **Blocos separados + visão Tudo:** `Tudo`, `3D`, `Links`, `Prompts X`, `Vídeos`, `Imagens`, `Notas`.
- **Prévias 3D em movimento otimizadas:** cada cena 3D usa `thumb.webp` + `loop.mp4` curto controlado por `IntersectionObserver` (máximo de 6 vídeos reproduzindo simultaneamente na viewport) com toggle global de pausa.
- **Busca editorial & filtro por cores:** atalho `/` para buscar por título, notas, tags ou autor + 10 swatches de cor dominante.
- **Galeria pública com edição protegida:** qualquer visitante navega pelo acervo público; apenas o administrador autenticado cria, edita, favorita, torna privado ou exclui cards.
- **Modo Fallback Local automático:** funciona imediatamente sem chaves de API usando `src/data/local-cards.json` e `public/media/`.

---

## Como rodar localmente

```bash
npm install
npm run dev
```

Acesse `http://localhost:3000`.

---

## Pipeline de Ingestão (`npm run ingest`)

Envie URLs diretamente ou por arquivo `.txt` para extrair metadados, cores dominantes e gravar previews 3D em vídeo (`Playwright + Chrome + FFmpeg + Sharp`):

```bash
# Links individuais (detecção automática de YouTube, X, Instagram, 3D ou Link)
npm run ingest -- https://www.youtube.com/watch?v=... https://x.com/usuario/status/12345

# Forçar gravação de prévia 3D em movimento (loop.mp4 + thumb.webp)
npm run ingest -- type=3d tags=webgl,shader https://samg-coder.github.io/BakedVoxelLighting/

# Ou diretamente via Node (recomendado no PowerShell)
node scripts/ingest.mjs --type 3d --tags "webgl,shader" https://samg-coder.github.io/BakedVoxelLighting/

# Processar um lote a partir de um arquivo (1 URL por linha ou "URL | tipo | tag1,tag2")
npm run ingest -- file=links.txt
```

> **Pré-requisito local para 3D:** Google Chrome (ou Edge) e `ffmpeg` disponíveis no sistema.

---

## Configuração Supabase + Deploy na Vercel

1. Crie um projeto gratuito no **Supabase**.
2. No **SQL Editor** do Supabase, execute o conteúdo completo de [`supabase/migrations/001_init.sql`](./supabase/migrations/001_init.sql). Isso cria a tabela `public.cards`, índices de busca full-text, policies RLS e o bucket público `media`.
3. Em **Authentication → Users**, crie o seu usuário administrador (e-mail e senha).
4. Copie `.env.example` para `.env.local` (e cadastre as mesmas variáveis no painel da **Vercel → Settings → Environment Variables**):

```env
NEXT_PUBLIC_SUPABASE_URL=https://SEU-PROJETO.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=sua-anon-key
SUPABASE_SERVICE_ROLE_KEY=sua-service-role-key
ADMIN_EMAIL=seu-email-admin@dominio.com
```

5. Importe este repositório na **Vercel** e faça o deploy. Sempre que rodar `npm run ingest` localmente com `.env.local` preenchido, os cards e vídeos já sobem direto para o seu Supabase na nuvem!
