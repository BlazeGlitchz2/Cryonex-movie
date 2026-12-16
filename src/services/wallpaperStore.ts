// Animated wallpapers (video, GIF) are too big for localStorage, so the
// bytes live in IndexedDB as a Blob and only a tiny metadata JSON sits
// in the WALLPAPER_KEY. Stills keep their legacy data URL form.

const DB_NAME = "cryonex";
const STORE = "wallpaper";
const KEY = "current";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error("IndexedDB open failed"));
  });
}

export async function saveWallpaperBlob(blob: Blob): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(blob, KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () =>
      reject(tx.error ?? new Error("wallpaper save failed"));
  });
  db.close();
}

export async function readWallpaperBlob(): Promise<Blob | null> {
  const db = await openDb();
  const blob = await new Promise<Blob | null>((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const request = tx.objectStore(STORE).get(KEY);
    request.onsuccess = () =>
      resolve(request.result instanceof Blob ? request.result : null);
    request.onerror = () =>
      reject(request.error ?? new Error("wallpaper read failed"));
  });
  db.close();
  return blob;
}

export async function clearWallpaperBlob(): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).delete(KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () =>
      reject(tx.error ?? new Error("wallpaper clear failed"));
  });
  db.close();
}

export type LocalWallpaperKind = "photo" | "gif" | "video";

export type LocalWallpaperMedia = { kind: LocalWallpaperKind; src: string; objectUrl?: boolean };

export function getLocalWallpaperKind(type: string): LocalWallpaperKind | null {
  if (type === "image/gif") return "gif";
  if (["image/jpeg", "image/png", "image/webp", "image/avif"].includes(type)) return "photo";
  if (["video/mp4", "video/webm", "video/quicktime", "video/ogg"].includes(type)) return "video";
  return null;
}

export function describeLocalWallpaper(key: string): LocalWallpaperKind | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    if (/^data:image\/(?:jpeg|png|webp|avif);base64,/i.test(raw)) return "photo";
    const { kind } = JSON.parse(raw) as { kind?: string };
    return kind === "gif" || kind === "video" ? kind : null;
  } catch { return null; }
}

export async function getLocalWallpaperMedia(key: string, still: boolean): Promise<LocalWallpaperMedia | null> {
  const kind = describeLocalWallpaper(key);
  if (!kind || (still && kind !== "photo")) return null;
  if (kind === "photo") return { kind, src: localStorage.getItem(key) ?? "" };
  try {
    const blob = await readWallpaperBlob();
    return blob?.size ? { kind, src: URL.createObjectURL(blob), objectUrl: true } : null;
  } catch { return null; }
}

function decodeWallpaperImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("This image could not be opened."));
    image.src = src;
  });
}

function validateWallpaperVideo(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const video = document.createElement("video");
    const complete = (error?: Error) => {
      window.clearTimeout(timeout);
      video.onloadeddata = null;
      video.onerror = null;
      video.removeAttribute("src");
      video.load();
      if (error) reject(error);
      else resolve();
    };
    const timeout = window.setTimeout(() => complete(new Error("This video took too long to open. Try a smaller MP4 or WebM.")), 7500);
    video.preload = "auto";
    video.onloadeddata = () => complete(video.videoWidth > 0 ? undefined : new Error("Choose a file with a video track."));
    video.onerror = () => complete(new Error("This browser could not play the video. Try an MP4 or WebM."));
    video.src = src;
  });
}

export async function writeLocalWallpaper(file: File, key: string): Promise<LocalWallpaperKind> {
  const kind = getLocalWallpaperKind(file.type);
  if (!kind) throw new Error("Choose a JPG, PNG, WebP, AVIF, GIF, MP4, WebM, MOV or OGV file.");
  if (!file.size || file.size > 40 * 1024 * 1024) throw new Error("Choose a non-empty file under 40 MB.");
  const src = URL.createObjectURL(file);
  try {
    if (kind === "video") {
      await validateWallpaperVideo(src);
    } else {
      const image = await decodeWallpaperImage(src);
      if (kind === "photo") {
        const scale = Math.min(1, 1500 / Math.max(image.naturalWidth, image.naturalHeight));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
        const context = canvas.getContext("2d");
        if (!context) throw new Error("This browser cannot prepare the image.");
        context.fillStyle = "#0c1019";
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        localStorage.setItem(key, canvas.toDataURL("image/jpeg", 0.79));
        await clearWallpaperBlob().catch(() => {});
        window.dispatchEvent(new StorageEvent("storage", { key }));
        return kind;
      }
    }
    await saveWallpaperBlob(file);
    localStorage.setItem(key, JSON.stringify({ kind, mime: file.type, v: Date.now() }));
    window.dispatchEvent(new StorageEvent("storage", { key }));
    return kind;
  } finally { URL.revokeObjectURL(src); }
}
