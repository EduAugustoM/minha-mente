(() => {
  if (window.__minhaMenteInstalled) return;
  window.__minhaMenteInstalled = true;

  function getMeta(name) {
    const el = document.querySelector(
      `meta[property="${name}"], meta[name="${name}"]`
    );
    return el?.getAttribute("content")?.trim() || null;
  }

  function detectWebGL() {
    const url = location.href.toLowerCase();
    if (
      url.includes("threejs") ||
      url.includes("spline.design") ||
      url.includes("shadertoy") ||
      url.includes("sketchfab")
    ) {
      return true;
    }

    const canvases = Array.from(document.querySelectorAll("canvas"));
    const vw = window.innerWidth || 1280;
    const vh = window.innerHeight || 720;
    return canvases.some((c) => {
      const rect = c.getBoundingClientRect();
      return rect.width * rect.height > vw * vh * 0.35;
    });
  }

  function extractArticleText() {
    const container =
      document.querySelector("article") ||
      document.querySelector("main") ||
      document.body;
    if (!container) return null;

    const blocks = Array.from(
      container.querySelectorAll("h1, h2, h3, p, li, blockquote, pre")
    )
      .map((el) => el.textContent?.replace(/\s+/g, " ").trim() || "")
      .filter((txt) => txt.length > 25);

    if (blocks.length < 3) return null;
    const joined = blocks.join("\n\n").slice(0, 18000);
    return joined.length > 240 ? joined : null;
  }

  window.__minhaMenteExtract = function () {
    const url = location.href;
    const host = location.hostname.toLowerCase();
    const title =
      getMeta("og:title") ||
      getMeta("twitter:title") ||
      document.title ||
      host;
    const summary =
      getMeta("og:description") ||
      getMeta("description") ||
      getMeta("twitter:description") ||
      null;
    const ogImage =
      getMeta("og:image") || getMeta("twitter:image") || null;

    let content = null;
    let author = getMeta("author") || host.replace(/^www\./, "");
    let authorHandle = null;
    let blockType = "auto";

    if (
      (host.includes("x.com") || host.includes("twitter.com")) &&
      url.includes("/status/")
    ) {
      blockType = "prompt_x";
      const tweetTextEl = document.querySelector('[data-testid="tweetText"]');
      if (tweetTextEl?.textContent) {
        content = tweetTextEl.textContent.trim();
      }
      const userMatch = url.match(/(?:x\.com|twitter\.com)\/([^/]+)\/status\//i);
      if (userMatch?.[1]) {
        authorHandle = `@${userMatch[1]}`;
        author = authorHandle;
      }
    } else if (
      host.includes("youtube.com") ||
      host.includes("youtu.be") ||
      host.includes("instagram.com")
    ) {
      blockType = "video";
    } else if (detectWebGL()) {
      blockType = "3d";
    } else {
      content = extractArticleText();
    }

    return {
      url,
      title,
      summary,
      content,
      author,
      author_handle: authorHandle,
      ogImage,
      blockType,
      hasWebGL: blockType === "3d",
    };
  };

  window.__minhaMenteToast = function (message, isError = false) {
    const existing = document.getElementById("__minha_mente_toast");
    if (existing) existing.remove();

    const toast = document.createElement("div");
    toast.id = "__minha_mente_toast";
    toast.textContent = message;
    Object.assign(toast.style, {
      position: "fixed",
      top: "20px",
      right: "20px",
      zIndex: "2147483647",
      padding: "10px 16px",
      borderRadius: "9999px",
      background: isError ? "#3b171b" : "#131419",
      color: isError ? "#fca5a5" : "#f2f3f7",
      border: isError
        ? "1px solid rgba(248,113,113,0.45)"
        : "1px solid rgba(255,255,255,0.16)",
      boxShadow: "0 14px 36px rgba(0,0,0,0.45)",
      fontFamily: "system-ui, -apple-system, sans-serif",
      fontSize: "13px",
      fontWeight: "500",
      letterSpacing: "0.01em",
      transition: "opacity 220ms ease, transform 220ms ease",
      opacity: "0",
      transform: "translateY(-6px)",
    });

    document.body.appendChild(toast);
    requestAnimationFrame(() => {
      toast.style.opacity = "1";
      toast.style.transform = "translateY(0)";
    });

    setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transform = "translateY(-6px)";
      setTimeout(() => toast.remove(), 250);
    }, 2600);
  };
})();
