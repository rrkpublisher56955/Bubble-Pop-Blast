export function isFullscreenActive(): boolean {
  if (typeof document === 'undefined') return false;
  return Boolean(
    document.fullscreenElement ||
      (document as unknown as { webkitFullscreenElement?: Element }).webkitFullscreenElement
  );
}

export async function toggleGameFullscreen(): Promise<boolean> {
  if (typeof document === 'undefined') return false;
  try {
    if (isFullscreenActive()) {
      if (document.exitFullscreen) {
        await document.exitFullscreen();
      } else if ((document as unknown as { webkitExitFullscreen?: () => Promise<void> }).webkitExitFullscreen) {
        await (document as unknown as { webkitExitFullscreen: () => Promise<void> }).webkitExitFullscreen();
      }
      return false;
    }
    const target = document.documentElement;
    if (target.requestFullscreen) {
      await target.requestFullscreen();
    } else if ((target as unknown as { webkitRequestFullscreen?: () => Promise<void> }).webkitRequestFullscreen) {
      await (target as unknown as { webkitRequestFullscreen: () => Promise<void> }).webkitRequestFullscreen();
    }
    return true;
  } catch {
    return isFullscreenActive();
  }
}
