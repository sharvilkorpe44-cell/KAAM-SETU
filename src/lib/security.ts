import crypto from "node:crypto";

// Simple sliding-window in-memory rate limiter for API routes
const rateBucket = new Map<string, number[]>();

export function checkRateLimit(identifier: string): { allowed: boolean; remaining: number } {
  const maxRequests = Number(process.env.RATE_LIMIT_MAX_REQUESTS || 80);
  const windowMs = Number(process.env.RATE_LIMIT_WINDOW_MS || 60000);
  const now = Date.now();
  const timestamps = (rateBucket.get(identifier) || []).filter((ts) => now - ts < windowMs);

  if (timestamps.length >= maxRequests) {
    rateBucket.set(identifier, timestamps);
    return { allowed: false, remaining: 0 };
  }

  timestamps.push(now);
  rateBucket.set(identifier, timestamps);
  return { allowed: true, remaining: maxRequests - timestamps.length };
}

export function sanitizeText(input: string, maxLen = 1000): string {
  return input
    .replace(/[<>]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

export function computeImageSha256(base64OrUrl: string): string {
  return crypto.createHash("sha256").update(base64OrUrl).digest("hex").slice(0, 32);
}

const ALLOWED_IMAGE_MIME = new Set(["image/jpeg", "image/png", "image/webp", "image/svg+xml"]);
const ALLOWED_VIDEO_MIME = new Set(["video/mp4", "video/webm", "video/quicktime"]);

export function validateUploadedVideoDataUrl(dataUrl: string): {
  valid: boolean;
  mime?: string;
  sizeBytes?: number;
  error?: string;
} {
  if (dataUrl.startsWith("data:video/")) {
    const match = dataUrl.match(/^data:(video\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
    if (!match) return { valid: false, error: "Invalid video encoding." };
    const mime = match[1].toLowerCase();
    if (!ALLOWED_VIDEO_MIME.has(mime)) {
      return { valid: false, error: `Unsupported video type ${mime}. Use MP4 or WebM.` };
    }
    const approxBytes = Math.ceil((match[2].length * 3) / 4);
    if (approxBytes > 8 * 1024 * 1024) {
      return { valid: false, error: "Video exceeds 8 MB upload limit." };
    }
    return { valid: true, mime, sizeBytes: approxBytes };
  }
  return { valid: false, error: "Only valid MP4 or WebM video uploads are allowed." };
}

export function validateUploadedImageDataUrl(dataUrl: string): {
  valid: boolean;
  mime?: string;
  sizeBytes?: number;
  error?: string;
} {
  if (dataUrl.startsWith("data:image/")) {
    const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
    if (!match) {
      return { valid: false, error: "Invalid image data encoding." };
    }
    const mime = match[1].toLowerCase();
    if (!ALLOWED_IMAGE_MIME.has(mime)) {
      return { valid: false, error: `Unsupported image type ${mime}. Use JPEG, PNG, or WebP.` };
    }
    const approxBytes = Math.ceil((match[2].length * 3) / 4);
    const maxBytes = 4 * 1024 * 1024; // 4 MB limit
    if (approxBytes > maxBytes) {
      return { valid: false, error: "Image exceeds 4 MB upload limit." };
    }
    return { valid: true, mime, sizeBytes: approxBytes };
  }
  return { valid: false, error: "Only valid image uploads are allowed." };
}

export function maskPhoneNumber(phone: string): string {
  const digits = phone.replace(/\D/g, "").slice(-10);
  if (digits.length < 10) return "+91 98XXX •••XX";
  return `+91 ${digits.slice(0, 5)} •••${digits.slice(-2)}`;
}

export function maskEmailAddress(email: string): string {
  const clean = email.trim().toLowerCase();
  const [local, domain] = clean.split("@");
  if (!local || !domain) return "w***@kaam-setu.in";
  const prefix = local.slice(0, 2);
  return `${prefix}•••@${domain}`;
}
