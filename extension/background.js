const DEFAULT_APP_URL = "";
const WRONG_DEFAULT_URL = "https://minha-mente.vercel.app";

function normalizeAppUrl(raw) {
  const trimmed = String(raw || "").trim();
  if (!trimmed) return "";

  const withScheme = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : /^(localhost|127\.0\.0\.1)(:|\/|$)/i.test(trimmed)
      ? `http://${trimmed}`
      : `https://${trimmed}`;

  try {
    const parsed = new URL(withScheme);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      throw new Error("invalid protocol");
    }
    return parsed.origin;
  } catch {
    throw new Error(
      "URL do app inválida. Informe algo como https://seu-app.vercel.app ou http://localhost:3000."
    );
  }
}

function arrayBufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

async function getConfig() {
  const stored = await chrome.storage.local.get([
    "appUrl",
    "accessToken",
    "refreshToken",
    "expiresAt",
    "email",
    "mode",
  ]);
  let appUrl = DEFAULT_APP_URL;
  if (stored.appUrl) {
    try {
      const normalized = normalizeAppUrl(stored.appUrl);
      if (normalized === WRONG_DEFAULT_URL) {
        await chrome.storage.local.remove("appUrl");
        appUrl = "";
      } else {
        appUrl = normalized;
      }
    } catch {
      appUrl = "";
    }
  }
  return {
    appUrl,
    accessToken: stored.accessToken || null,
    refreshToken: stored.refreshToken || null,
    expiresAt: stored.expiresAt || 0,
    email: stored.email || null,
    mode: stored.mode || null,
  };
}

async function ensureToken() {
  const cfg = await getConfig();
  if (!cfg?.appUrl) {
    throw new Error("URL do app não configurada. Clique no ícone da extensão para conectar.");
  }
  if (!cfg.accessToken) return null;

  const nowSec = Math.floor(Date.now() / 1000);
  if (cfg.expiresAt && cfg.expiresAt - nowSec < 120 && cfg.refreshToken) {
    try {
      const res = await fetch(`${cfg.appUrl}/api/extension/auth`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "refresh",
          refresh_token: cfg.refreshToken,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        await chrome.storage.local.set({
          accessToken: data.access_token,
          refreshToken: data.refresh_token,
          expiresAt: data.expires_at,
          email: data.email,
          mode: data.mode,
        });
        return { ...cfg, accessToken: data.access_token };
      }
    } catch {
      // mantém token atual e tenta requisição
    }
  }

  return cfg;
}

async function extractFromTab(tabId) {
  try {
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ["content-extract.js"],
    });
    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId },
      func: () => window.__minhaMenteExtract?.(),
    });
    return result || {};
  } catch {
    return {};
  }
}

async function showToast(tabId, text, isError = false) {
  try {
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ["content-extract.js"],
    });
    await chrome.scripting.executeScript({
      target: { tabId },
      func: (msg, err) => window.__minhaMenteToast?.(msg, err),
      args: [text, isError],
    });
  } catch {
    // páginas protegidas (chrome://) não permitem scripts
  }
}

async function sendClip(payload) {
  const cfg = await ensureToken();
  if (!cfg?.appUrl) {
    throw new Error("URL do app não configurada. Clique no ícone da extensão para conectar.");
  }
  if (!cfg?.accessToken) {
    throw new Error("Extensão não conectada. Clique no ícone para entrar.");
  }

  const res = await fetch(`${cfg.appUrl}/api/extension/clip`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${cfg.accessToken}`,
    },
    body: JSON.stringify(payload),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Erro HTTP ${res.status}`);
  }
  return data.card;
}

async function captureTabImage(windowId) {
  try {
    return await chrome.tabs.captureVisibleTab(windowId, {
      format: "jpeg",
      quality: 84,
    });
  } catch {
    return null;
  }
}

async function clipActiveTab(overrides = {}) {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id || !tab.url) {
    throw new Error("Nenhuma aba ativa encontrada.");
  }

  const extracted = await extractFromTab(tab.id);
  const screenshot = overrides.skipScreenshot
    ? null
    : await captureTabImage(tab.windowId);

  const payload = {
    url: tab.url,
    title: overrides.title || extracted.title || tab.title,
    summary: extracted.summary || null,
    content: extracted.content || null,
    author: extracted.author || null,
    author_handle: extracted.author_handle || null,
    block_type:
      overrides.block_type && overrides.block_type !== "auto"
        ? overrides.block_type
        : extracted.blockType || "auto",
    hasWebGL: Boolean(extracted.hasWebGL),
    tags: overrides.tags || [],
    is_private: Boolean(overrides.is_private),
    thumbBase64: overrides.thumbBase64 ?? screenshot,
  };

  const card = await sendClip(payload);
  await showToast(tab.id, `Salvo no Minha Mente ✓`);
  return card;
}

async function ensureOffscreenDocument() {
  if (await chrome.offscreen.hasDocument()) return;
  await chrome.offscreen.createDocument({
    url: "offscreen.html",
    reasons: ["USER_MEDIA"],
    justification: "Gravar prévia em movimento de 5 segundos da cena 3D",
  });
}

async function record3DTab(overrides = {}) {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id || !tab.url) {
    throw new Error("Nenhuma aba ativa encontrada.");
  }

  const extracted = await extractFromTab(tab.id);
  const screenshot = await captureTabImage(tab.windowId);

  await ensureOffscreenDocument();
  const streamId = await chrome.tabCapture.getMediaStreamId({
    targetTabId: tab.id,
  });

  const rec = await chrome.runtime.sendMessage({
    type: "START_RECORDING",
    streamId,
    durationMs: 5000,
  });

  if (!rec?.ok || !rec.videoBase64) {
    throw new Error(rec?.error || "Falha ao gravar prévia 3D.");
  }

  const card = await sendClip({
    url: tab.url,
    title: overrides.title || extracted.title || tab.title,
    summary: extracted.summary || null,
    author: extracted.author || null,
    block_type: "3d",
    hasWebGL: true,
    tags: overrides.tags || [],
    is_private: Boolean(overrides.is_private),
    thumbBase64: screenshot,
    videoBase64: rec.videoBase64,
    videoContentType: rec.videoContentType,
  });

  await showToast(tab.id, "Prévia 3D salva no Minha Mente ✓");
  return card;
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: "save-image",
      title: "Salvar imagem no Minha Mente",
      contexts: ["image"],
    });
    chrome.contextMenus.create({
      id: "save-link",
      title: "Salvar link no Minha Mente",
      contexts: ["link"],
    });
    chrome.contextMenus.create({
      id: "save-selection",
      title: "Salvar seleção como nota no Minha Mente",
      contexts: ["selection"],
    });
  });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  try {
    if (info.menuItemId === "save-image" && info.srcUrl) {
      const res = await fetch(info.srcUrl);
      const buf = await res.arrayBuffer();
      const b64 = arrayBufferToBase64(buf);
      await sendClip({
        url: info.pageUrl || tab?.url || info.srcUrl,
        title: tab?.title ? `Imagem — ${tab.title}` : "Imagem salva",
        block_type: "image",
        thumbBase64: `data:${res.headers.get("content-type") || "image/png"};base64,${b64}`,
        tags: ["imagem"],
      });
      if (tab?.id) await showToast(tab.id, "Imagem salva no Minha Mente ✓");
    } else if (info.menuItemId === "save-link" && info.linkUrl) {
      await sendClip({
        url: info.linkUrl,
        title: info.selectionText?.trim() || undefined,
      });
      if (tab?.id) await showToast(tab.id, "Link salvo no Minha Mente ✓");
    } else if (info.menuItemId === "save-selection" && info.selectionText) {
      await sendClip({
        url: tab?.url || null,
        content: info.selectionText.trim(),
        block_type: "note",
        tags: ["nota", "recorte"],
      });
      if (tab?.id) await showToast(tab.id, "Nota salva no Minha Mente ✓");
    }
  } catch (err) {
    if (tab?.id) {
      await showToast(
        tab.id,
        err instanceof Error ? err.message : "Erro ao salvar.",
        true
      );
    }
  }
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== "quick-save") return;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  try {
    await clipActiveTab();
  } catch (err) {
    if (tab?.id) {
      await showToast(
        tab.id,
        err instanceof Error ? err.message : "Erro ao salvar.",
        true
      );
    }
  }
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  (async () => {
    if (message?.type === "GET_STATE") {
      const cfg = await getConfig();
      return { ok: true, ...cfg };
    }

    if (message?.type === "LOGIN") {
      const appUrl = normalizeAppUrl(message.appUrl);
      if (!appUrl) {
        throw new Error(
          "Informe a URL real do seu Minha Mente na Vercel (ou http://localhost:3000)."
        );
      }
      const res = await fetch(`${appUrl}/api/extension/auth`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "login",
          email: message.email,
          password: message.password,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 404) {
          throw new Error(
            `Rota /api/extension/auth não encontrada (404) em ${appUrl}. Confirme se esta é realmente a URL do seu deploy do Minha Mente na Vercel (ou http://localhost:3000).`
          );
        }
        throw new Error(data.error || `Erro HTTP ${res.status}`);
      }
      await chrome.storage.local.set({
        appUrl,
        accessToken: data.access_token,
        refreshToken: data.refresh_token,
        expiresAt: data.expires_at,
        email: data.email,
        mode: data.mode,
      });
      return { ok: true, appUrl, email: data.email, mode: data.mode };
    }

    if (message?.type === "LOGOUT") {
      await chrome.storage.local.remove([
        "accessToken",
        "refreshToken",
        "expiresAt",
        "email",
        "mode",
      ]);
      return { ok: true };
    }

    if (message?.type === "CLIP_ACTIVE_TAB") {
      const card = await clipActiveTab(message.payload || {});
      return { ok: true, card };
    }

    if (message?.type === "RECORD_3D_TAB") {
      const card = await record3DTab(message.payload || {});
      return { ok: true, card };
    }

    return { ok: false, error: "Ação desconhecida." };
  })()
    .then((result) => sendResponse(result))
    .catch((err) =>
      sendResponse({
        ok: false,
        error: err instanceof Error ? err.message : String(err),
      })
    );

  return true;
});
