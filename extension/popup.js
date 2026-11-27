const loginView = document.getElementById("login-view");
const clipView = document.getElementById("clip-view");
const openAppBtn = document.getElementById("open-app-btn");
const loginForm = document.getElementById("login-form");
const appUrlInput = document.getElementById("app-url");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const loginError = document.getElementById("login-error");
const loginBtn = document.getElementById("login-btn");

const previewImg = document.getElementById("preview-img");
const detectedPill = document.getElementById("detected-pill");
const clipTitleInput = document.getElementById("clip-title");
const clipBlockSelect = document.getElementById("clip-block");
const clipTagsInput = document.getElementById("clip-tags");
const clipPrivateInput = document.getElementById("clip-private");
const clipStatus = document.getElementById("clip-status");
const saveBtn = document.getElementById("save-btn");
const record3DBtn = document.getElementById("record-3d-btn");
const userEmailEl = document.getElementById("user-email");
const logoutBtn = document.getElementById("logout-btn");

let currentAppUrl = "https://minha-mente.vercel.app";
let capturedScreenshot = null;

function showStatus(msg, isError = false) {
  clipStatus.textContent = msg;
  clipStatus.className = isError ? "status is-error" : "status";
  clipStatus.hidden = false;
}

function setBusy(busy) {
  saveBtn.disabled = busy;
  record3DBtn.disabled = busy;
}

async function initClipView(state) {
  loginView.hidden = true;
  clipView.hidden = false;
  userEmailEl.textContent = state.email || "Conectado";

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab?.id) {
    clipTitleInput.value = tab.title || "";
    try {
      capturedScreenshot = await chrome.tabs.captureVisibleTab(tab.windowId, {
        format: "jpeg",
        quality: 84,
      });
      previewImg.src = capturedScreenshot;
    } catch {
      previewImg.removeAttribute("src");
    }

    try {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ["content-extract.js"],
      });
      const [{ result }] = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () => window.__minhaMenteExtract?.(),
      });
      if (result) {
        if (result.title) clipTitleInput.value = result.title;
        const detected = result.blockType || "auto";
        clipBlockSelect.value = detected;
        detectedPill.textContent =
          detected === "3d"
            ? "3D WebGL detectado"
            : detected === "prompt_x"
              ? "Prompt X"
              : detected === "video"
                ? "Vídeo"
                : "Página / Link";
      }
    } catch {
      detectedPill.textContent = "Auto";
    }
  }
}

async function bootstrap() {
  const state = await chrome.runtime.sendMessage({ type: "GET_STATE" });
  currentAppUrl = state.appUrl || currentAppUrl;
  appUrlInput.value = currentAppUrl;

  if (state.accessToken) {
    await initClipView(state);
  } else {
    clipView.hidden = true;
    loginView.hidden = false;
  }
}

openAppBtn.addEventListener("click", () => {
  chrome.tabs.create({ url: currentAppUrl });
});

loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  loginError.hidden = true;
  loginBtn.disabled = true;
  loginBtn.textContent = "Conectando...";

  try {
    const res = await chrome.runtime.sendMessage({
      type: "LOGIN",
      appUrl: appUrlInput.value.trim(),
      email: emailInput.value.trim(),
      password: passwordInput.value,
    });

    if (!res?.ok) {
      throw new Error(res?.error || "Falha ao conectar.");
    }

    currentAppUrl = res.appUrl;
    await initClipView(res);
  } catch (err) {
    loginError.textContent = err instanceof Error ? err.message : "Erro ao entrar.";
    loginError.hidden = false;
  } finally {
    loginBtn.disabled = false;
    loginBtn.textContent = "Conectar extensão";
  }
});

saveBtn.addEventListener("click", async () => {
  setBusy(true);
  clipStatus.hidden = true;
  saveBtn.textContent = "Salvando...";

  try {
    const tags = clipTagsInput.value
      .split(",")
      .map((s) => s.trim().toLowerCase().replace(/^#/, ""))
      .filter(Boolean);

    const res = await chrome.runtime.sendMessage({
      type: "CLIP_ACTIVE_TAB",
      payload: {
        title: clipTitleInput.value.trim(),
        block_type: clipBlockSelect.value,
        tags,
        is_private: clipPrivateInput.checked,
        thumbBase64: capturedScreenshot,
      },
    });

    if (!res?.ok) {
      throw new Error(res?.error || "Falha ao salvar.");
    }

    showStatus("Salvo no Minha Mente ✓");
    setTimeout(() => window.close(), 900);
  } catch (err) {
    showStatus(err instanceof Error ? err.message : "Erro ao salvar.", true);
  } finally {
    saveBtn.textContent = "Salvar no Minha Mente";
    setBusy(false);
  }
});

record3DBtn.addEventListener("click", async () => {
  setBusy(true);
  clipStatus.hidden = true;
  record3DBtn.textContent = "Gravando 5s... não feche a aba";

  try {
    const tags = clipTagsInput.value
      .split(",")
      .map((s) => s.trim().toLowerCase().replace(/^#/, ""))
      .filter(Boolean);

    const res = await chrome.runtime.sendMessage({
      type: "RECORD_3D_TAB",
      payload: {
        title: clipTitleInput.value.trim(),
        tags,
        is_private: clipPrivateInput.checked,
      },
    });

    if (!res?.ok) {
      throw new Error(res?.error || "Erro ao gravar 3D.");
    }

    showStatus("Prévia 3D salva no Minha Mente ✓");
    setTimeout(() => window.close(), 900);
  } catch (err) {
    showStatus(err instanceof Error ? err.message : "Erro na gravação 3D.", true);
  } finally {
    record3DBtn.textContent = "Gravar prévia 3D (5s)";
    setBusy(false);
  }
});

logoutBtn.addEventListener("click", async () => {
  await chrome.runtime.sendMessage({ type: "LOGOUT" });
  clipView.hidden = true;
  loginView.hidden = false;
});

bootstrap();
