"use client";

export interface InAppBrowserInfo {
  isInApp: boolean;
  name: string;
  isAndroid: boolean;
  isIOS: boolean;
}

/**
 * Detects embedded social / messaging WebViews (Facebook Messenger, FB, Instagram, WhatsApp, etc.)
 * where third-party OAuth popups (accounts.google.com) are blocked or open a blank white screen.
 */
export function detectInAppBrowser(): InAppBrowserInfo {
  if (typeof navigator === "undefined") {
    return { isInApp: false, name: "", isAndroid: false, isIOS: false };
  }

  const ua = navigator.userAgent || "";
  const isAndroid = /Android/i.test(ua);
  const isIOS = /iPhone|iPad|iPod/i.test(ua);

  if (/Messenger|Orca-Android/i.test(ua)) {
    return { isInApp: true, name: "Messenger", isAndroid, isIOS };
  }
  if (/Instagram/i.test(ua)) {
    return { isInApp: true, name: "Instagram", isAndroid, isIOS };
  }
  if (/FBAN|FBAV|FB_IAB|FBIOS|FB4A/i.test(ua)) {
    return { isInApp: true, name: "Facebook", isAndroid, isIOS };
  }
  if (/WhatsApp/i.test(ua)) {
    return { isInApp: true, name: "WhatsApp", isAndroid, isIOS };
  }
  if (/Line\//i.test(ua)) {
    return { isInApp: true, name: "LINE", isAndroid, isIOS };
  }
  if (/MicroMessenger/i.test(ua)) {
    return { isInApp: true, name: "WeChat", isAndroid, isIOS };
  }
  if (/;\s*wv\)/i.test(ua) || (isIOS && !/Safari/i.test(ua) && /AppleWebKit/i.test(ua))) {
    return { isInApp: true, name: "In-App Browser", isAndroid, isIOS };
  }

  return { isInApp: false, name: "", isAndroid, isIOS };
}

/**
 * Builds an Android Chrome Intent URI so Messenger/Facebook users can jump to Chrome in 1 tap.
 */
export function buildAndroidChromeIntentUrl(targetUrl?: string): string {
  const url =
    targetUrl ||
    (typeof window !== "undefined" ? window.location.href : "https://note-lagbe-sandy.vercel.app");
  const stripped = url.replace(/^https?:\/\//i, "");
  return `intent://${stripped}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(url)};end`;
}

export function safeStorageGet(kind: "local" | "session", key: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    const store = kind === "local" ? window.localStorage : window.sessionStorage;
    return store.getItem(key);
  } catch {
    return null;
  }
}

export function safeStorageSet(kind: "local" | "session", key: string, value: string): void {
  if (typeof window === "undefined") return;
  try {
    const store = kind === "local" ? window.localStorage : window.sessionStorage;
    store.setItem(key, value);
  } catch {
    // Ignore storage quota or WebView sandbox restrictions gracefully
  }
}

export function safeStorageRemove(kind: "local" | "session", key: string): void {
  if (typeof window === "undefined") return;
  try {
    const store = kind === "local" ? window.localStorage : window.sessionStorage;
    store.removeItem(key);
  } catch {
    // Ignore storage restriction errors
  }
}
