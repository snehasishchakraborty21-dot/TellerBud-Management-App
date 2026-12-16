/**
 * Live Executive tablet camera capture helpers.
 * Aligns with backend validateOnboardingImageBytes (JPEG/PNG/WebP, max 5 MB).
 */

/** Same limit as MAX_ONBOARDING_IMAGE_BYTES on the backend. */
export const MAX_EXECUTIVE_CAPTURE_BYTES = 5 * 1024 * 1024;

export type CameraCaptureEncodeResult =
  | { ok: true; dataUrl: string; byteSize: number }
  | { ok: false; message: string };

export function mapCameraAccessError(err: unknown): string {
  const name =
    err && typeof err === 'object' && 'name' in err
      ? String((err as { name?: unknown }).name || '')
      : '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return 'Camera permission was denied. Allow camera access for this site, then tap Retry.';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'No camera was found on this device. Connect a camera and tap Retry.';
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return 'The camera is in use by another app or could not start. Close other camera apps and tap Retry.';
  }
  if (name === 'OverconstrainedError' || name === 'ConstraintNotSatisfiedError') {
    return 'This tablet camera does not support the required capture settings. Tap Retry to try again.';
  }
  if (name === 'SecurityError') {
    return 'Camera access is blocked in this browsing context. Open the tablet over a secure connection and tap Retry.';
  }
  return 'Camera is unavailable right now. Tap Retry to try again.';
}

/** Approximate decoded byte size of a data:image/…;base64,… URL. */
export function estimateDataUrlByteSize(dataUrl: string): number {
  const comma = dataUrl.indexOf(',');
  const payload = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl;
  const padding = payload.endsWith('==') ? 2 : payload.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((payload.length * 3) / 4) - padding);
}

/**
 * Encode the current video frame as JPEG within the backend 5 MB limit.
 * Returns an error when the stream has no usable frame.
 */
export function encodeVideoFrameAsJpeg(
  video: HTMLVideoElement,
  initialQuality = 0.85
): CameraCaptureEncodeResult {
  const width = video.videoWidth;
  const height = video.videoHeight;
  if (!width || !height) {
    return {
      ok: false,
      message:
        'The camera frame is not ready yet. Wait a moment for the preview, then take the photo again.',
    };
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return {
      ok: false,
      message: 'Could not encode the camera frame on this tablet.',
    };
  }

  ctx.drawImage(video, 0, 0, width, height);

  let quality = initialQuality;
  let dataUrl = canvas.toDataURL('image/jpeg', quality);
  let byteSize = estimateDataUrlByteSize(dataUrl);

  while (byteSize > MAX_EXECUTIVE_CAPTURE_BYTES && quality > 0.45) {
    quality = Math.max(0.45, quality - 0.1);
    dataUrl = canvas.toDataURL('image/jpeg', quality);
    byteSize = estimateDataUrlByteSize(dataUrl);
  }

  if (!dataUrl.startsWith('data:image/jpeg')) {
    return {
      ok: false,
      message: 'Camera capture must be encoded as JPEG for Firebase upload.',
    };
  }

  if (byteSize <= 0 || byteSize > MAX_EXECUTIVE_CAPTURE_BYTES) {
    return {
      ok: false,
      message:
        'The capture exceeds the 5 MB upload limit. Move the camera or improve lighting, then retry.',
    };
  }

  return { ok: true, dataUrl, byteSize };
}
