function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Falha ao ler vídeo gravado."));
    reader.readAsDataURL(blob);
  });
}

async function recordTabStream(streamId, durationMs = 5000) {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: {
      mandatory: {
        chromeMediaSource: "tab",
        chromeMediaSourceId: streamId,
        maxWidth: 960,
        maxHeight: 600,
        maxFrameRate: 24,
      },
    },
  });

  const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp8")
    ? "video/webm;codecs=vp8"
    : "video/webm";

  const recorder = new MediaRecorder(stream, {
    mimeType,
    videoBitsPerSecond: 900000,
  });

  const chunks = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  const done = new Promise((resolve) => {
    recorder.onstop = () => resolve();
  });

  recorder.start(250);
  await new Promise((r) => setTimeout(r, durationMs));
  recorder.stop();
  await done;

  for (const track of stream.getTracks()) {
    track.stop();
  }

  const blob = new Blob(chunks, { type: "video/webm" });
  const base64 = await blobToBase64(blob);
  return { videoBase64: base64, videoContentType: "video/webm" };
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== "START_RECORDING") return false;

  recordTabStream(message.streamId, message.durationMs || 5000)
    .then((result) => sendResponse({ ok: true, ...result }))
    .catch((err) =>
      sendResponse({
        ok: false,
        error: err instanceof Error ? err.message : String(err),
      })
    );

  return true;
});
