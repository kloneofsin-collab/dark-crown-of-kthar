export function getSafeInsets() {
  const st = getComputedStyle(document.documentElement);
  const parse = (v) => {
    const n = parseFloat(v);
    return Number.isFinite(n) ? n : 0;
  };
  return {
    top: parse(st.getPropertyValue("--sat")),
    right: parse(st.getPropertyValue("--sar")),
    bottom: parse(st.getPropertyValue("--sab")),
    left: parse(st.getPropertyValue("--sal")),
  };
}

export function isFullscreen(scene) {
  return Boolean(scene.scale.isFullscreen || document.fullscreenElement || document.webkitFullscreenElement);
}

export async function toggleFullscreen(scene) {
  try {
    if (isFullscreen(scene)) {
      if (scene.scale.isFullscreen) {
        scene.scale.stopFullscreen();
      } else if (document.exitFullscreen) {
        await document.exitFullscreen();
      }
    } else {
      scene.scale.startFullscreen();
      try {
        if (screen.orientation && typeof screen.orientation.lock === "function") {
          await screen.orientation.lock("landscape");
        }
      } catch {
        // Orientation lock is best-effort on mobile browsers
      }
    }
  } catch {
    // Fullscreen API unavailable or blocked
  }
}
