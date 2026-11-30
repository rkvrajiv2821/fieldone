// src/lib/cloudinary.ts
// Unsigned upload to Cloudinary using Upload Preset

export interface CloudinaryUploadResult {
  secure_url: string;
  public_id: string;
  width: number;
  height: number;
}

// Shrink big phone photos in the browser before uploading (max 1600px, JPEG 80%).
// Falls back to the original file if the browser can't decode/encode it.
async function compressImage(file: File, maxDim = 1600, quality = 0.8): Promise<File> {
  try {
    if (file.type === "image/gif" || file.type === "image/svg+xml") return file;
    const bitmap = await createImageBitmap(file);
    const scale  = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width  = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", quality));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch {
    return file;
  }
}

export async function uploadToCloudinary(
  file: File,
  folder = "marketing_crm"
): Promise<CloudinaryUploadResult> {
  // Prefer build-time values; otherwise fetch from the server at runtime
  let cloudName    = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
  let uploadPreset = process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET;

  if (!cloudName || !uploadPreset) {
    try {
      const cfg = await fetch("/api/cloudinary-config", { cache: "no-store" }).then((r) => r.json());
      cloudName    = cloudName    || cfg.cloudName;
      uploadPreset = uploadPreset || cfg.uploadPreset;
    } catch { /* handled below */ }
  }

  if (!cloudName || !uploadPreset) {
    throw new Error("Photo upload is not set up yet. Please contact the admin.");
  }

  const upload = await compressImage(file);
  const formData = new FormData();
  formData.append("file",           upload);
  formData.append("upload_preset",  uploadPreset);
  formData.append("folder",         folder);

  let res: Response;
  try {
    res = await fetch(
      `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
      { method: "POST", body: formData }
    );
  } catch {
    throw new Error("Network error. Check your internet and try again.");
  }

  if (!res.ok) {
    const err = await res.json().catch(() => null);
    throw new Error(err?.error?.message || `Upload failed (${res.status}). Please try again.`);
  }

  return res.json();
}