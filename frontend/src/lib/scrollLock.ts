const activeLocks = new Set<string>();
let savedBodyOverflow: string | null = null;
let savedHtmlOverflow: string | null = null;

/**
 * Ref-counted scroll lock so mutually switching full-screen overlays
 * (e.g., Campus Live closing while Quick Hub Drawer opens) cannot
 * prematurely clear the remaining overlay's scroll lock.
 */
export function acquireScrollLock(lockId: string, lockHtml = false): void {
  if (typeof document === "undefined") return;
  if (activeLocks.size === 0) {
    savedBodyOverflow = document.body.style.overflow;
    savedHtmlOverflow = document.documentElement.style.overflow;
  }
  activeLocks.add(lockId);
  document.body.style.overflow = "hidden";
  if (lockHtml) {
    document.documentElement.style.overflow = "hidden";
  }
}

export function releaseScrollLock(lockId: string): void {
  if (typeof document === "undefined") return;
  if (!activeLocks.has(lockId)) return;
  activeLocks.delete(lockId);
  if (activeLocks.size === 0) {
    document.body.style.overflow = savedBodyOverflow ?? "";
    document.documentElement.style.overflow = savedHtmlOverflow ?? "";
    savedBodyOverflow = null;
    savedHtmlOverflow = null;
  }
}
