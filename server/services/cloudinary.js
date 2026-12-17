const cloudinary = require("cloudinary").v2;

const safeErrorNames = new Set(["Error", "TypeError", "RangeError", "RequestError"]);
const safeErrorCodes = new Set([
  "ECONNABORTED",
  "ECONNREFUSED",
  "ECONNRESET",
  "EAI_AGAIN",
  "EHOSTUNREACH",
  "ENETUNREACH",
  "ENOTFOUND",
  "ETIMEDOUT",
  "EPIPE",
]);

function sanitizeProviderMessage(message) {
  if (typeof message !== "string") return "Unknown Cloudinary error";

  let sanitized = message.replace(/[\r\n]+/g, " ");
  for (const value of [
    process.env.CLOUDINARY_API_SECRET,
    process.env.CLOUDINARY_API_KEY,
    process.env.CLOUDINARY_CLOUD_NAME,
  ]) {
    if (value) sanitized = sanitized.split(value).join("[REDACTED]");
  }

  return sanitized
    .replace(/\bauthorization\s*[:=]\s*(?:bearer\s+)?(?:"[^"]*"|'[^']*'|[^,\s;&]+)/gi, "authorization=[REDACTED]")
    .replace(/\b(api[_-]?key|api[_-]?secret|signature|token)\s*[:=]\s*(?:"[^"]*"|'[^']*'|[^,\s;&]+)/gi, "$1=[REDACTED]")
    .replace(/https?:\/\/\S+/gi, "[URL]")
    .slice(0, 300);
}

function safeProviderField(value, allowedValues) {
  return typeof value === "string" && allowedValues.has(value) ? value : undefined;
}

function logUploadFailure(error) {
  const details = {
    event: "cloudinary_upload_failed",
    name: safeProviderField(error?.name, safeErrorNames),
    code: safeProviderField(error?.code, safeErrorCodes),
    httpCode: Number.isInteger(error?.http_code) ? error.http_code : undefined,
    message: sanitizeProviderMessage(error?.message),
  };
  console.error(JSON.stringify(details));
}

function assertConfigured() {
  const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = process.env;
  if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) {
    const error = new Error("Image uploads are not configured");
    error.code = "CLOUDINARY_NOT_CONFIGURED";
    throw error;
  }

  cloudinary.config({
    cloud_name: CLOUDINARY_CLOUD_NAME,
    api_key: CLOUDINARY_API_KEY,
    api_secret: CLOUDINARY_API_SECRET,
    secure: true,
  });
}

function uploadImage(buffer, format) {
  assertConfigured();
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: "campusfind/items", resource_type: "image", format },
      (error, result) => {
        if (error) {
          logUploadFailure(error);
          const uploadError = new Error("Image upload failed");
          uploadError.code = "CLOUDINARY_UPLOAD_FAILED";
          return reject(uploadError);
        }
        if (!result?.secure_url || !result.public_id) {
          logUploadFailure(new Error("Cloudinary upload response did not include image identifiers"));
          const uploadError = new Error("Image upload failed");
          uploadError.code = "CLOUDINARY_UPLOAD_FAILED";
          return reject(uploadError);
        }
        return resolve({ secureUrl: result.secure_url, publicId: result.public_id });
      }
    );
    stream.end(buffer);
  });
}

async function deleteImage(publicId) {
  if (!publicId) return;
  assertConfigured();
  try {
    const result = await cloudinary.uploader.destroy(publicId, { resource_type: "image", invalidate: true });
    if (result.result !== "ok" && result.result !== "not found") {
      const error = new Error("Unable to remove the stored image");
      error.code = "CLOUDINARY_DELETE_FAILED";
      throw error;
    }
  } catch {
    const error = new Error("Unable to remove the stored image");
    error.code = "CLOUDINARY_DELETE_FAILED";
    throw error;
  }
}

module.exports = { uploadImage, deleteImage };
