import fs from "fs";
import path from "path";
import { v2 as cloudinary } from "cloudinary";

function getCloudinaryConfig() {
  let cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  let apiKey = process.env.CLOUDINARY_API_KEY;
  let apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (!apiKey || apiKey === "your_api_key") {
    try {
      const envLocalPath = path.resolve(process.cwd(), ".env.local");
      if (fs.existsSync(envLocalPath)) {
        const content = fs.readFileSync(envLocalPath, "utf8");
        content.split("\n").forEach((line) => {
          const match = line.match(/^([^=]+)=(.*)$/);
          if (match) {
            const key = match[1].trim();
            const val = match[2].trim().replace(/^["']|["']$/g, "");
            if (key === "CLOUDINARY_CLOUD_NAME") cloudName = val;
            if (key === "CLOUDINARY_API_KEY") apiKey = val;
            if (key === "CLOUDINARY_API_SECRET") apiSecret = val;
          }
        });
      }
    } catch {
      // ignore fallback read errors
    }
  }

  return { cloudName, apiKey, apiSecret };
}

const config = getCloudinaryConfig();
cloudinary.config({
  cloud_name: config.cloudName,
  api_key: config.apiKey,
  api_secret: config.apiSecret,
  secure: true,
});

export interface CloudinaryUploadResult {
  secureUrl: string;
  publicId: string;
  width: number;
  height: number;
  bytes: number;
  format?: string;
  dominantColor: string | null;
}

export interface CloudinaryUploadOptions {
  type?: "upload" | "private";
  allowedFormats?: string[];
  maxBytes?: number;
}

/**
 * Uploads an image Buffer to Cloudinary server-side and returns dimensions + dominant color.
 */
export async function uploadImageToCloudinary(
  buffer: Buffer,
  folder: string = "sufra/products",
  options: CloudinaryUploadOptions = {}
): Promise<CloudinaryUploadResult> {
  const deliveryType = options.type || "upload";
  const allowedFormats = options.allowedFormats || ["jpg", "jpeg", "png", "webp"];

  const uploaded = await new Promise<CloudinaryUploadResult>((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: "image",
        type: deliveryType,
        colors: true,
        allowed_formats: allowedFormats,
      },
      (error, result) => {
        if (error || !result) {
          return reject(error || new Error("Failed to upload image to Cloudinary"));
        }
        const colors = (result as { colors?: Array<[string, number]> }).colors;
        const dominantColor =
          Array.isArray(colors) && colors.length > 0 && typeof colors[0][0] === "string"
            ? colors[0][0]
            : null;
        resolve({
          secureUrl: result.secure_url,
          publicId: result.public_id,
          width: Number(result.width || 0),
          height: Number(result.height || 0),
          bytes: Number(result.bytes || 0),
          format: result.format ? String(result.format) : undefined,
          dominantColor,
        });
      }
    );

    uploadStream.end(buffer);
  });

  if (options.maxBytes && uploaded.bytes > options.maxBytes) {
    await deleteImageFromCloudinary(uploaded.publicId, { type: deliveryType }).catch(() => {});
    throw new Error("FILE_TOO_LARGE");
  }

  return uploaded;
}

/**
 * Generates a short-lived signed download URL for private Cloudinary images.
 */
export function getPrivateSignedImageUrl(
  publicId: string,
  format: string = "jpg",
  expiresInSeconds: number = 600
): string {
  const expiresAt = Math.floor(Date.now() / 1000) + expiresInSeconds;
  return cloudinary.utils.private_download_url(publicId, format, {
    expires_at: expiresAt,
    attachment: false,
  });
}

/**
 * Deletes an image from Cloudinary using its public_id.
 */
export async function deleteImageFromCloudinary(
  publicId: string,
  options?: { type?: "upload" | "private" }
): Promise<boolean> {
  try {
    const result = await cloudinary.uploader.destroy(
      publicId,
      options?.type ? { type: options.type } : undefined
    );
    return result.result === "ok" || result.result === "not found";
  } catch (error) {
    console.error("Cloudinary destroy error:", error);
    return false;
  }
}
