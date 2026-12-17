const multer = require("multer");

const maxFileSize = 5 * 1024 * 1024;
const allowedTypes = new Map([
  ["image/jpeg", "jpeg"],
  ["image/jpg", "jpeg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: maxFileSize, files: 1, fields: 12, parts: 14 },
  fileFilter(req, file, callback) {
    if (!allowedTypes.has(file.mimetype)) {
      const error = new Error("Only JPG, JPEG, PNG, and WebP images are allowed");
      error.status = 415;
      return callback(error);
    }
    return callback(null, true);
  },
});

function getImageFormat(buffer) {
  if (
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) return "jpeg";
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer.toString("ascii", 1, 4) === "PNG" &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) return "png";
  if (
    buffer.length >= 12 &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  ) return "webp";
  return null;
}

function uploadImage(req, res, next) {
  upload.single("image")(req, res, (error) => {
    if (error) {
      const status = error.code === "LIMIT_FILE_SIZE" ? 413 : error.status || 400;
      const message = error.code === "LIMIT_FILE_SIZE"
        ? "Image must be 5 MB or smaller"
        : error.code === "LIMIT_UNEXPECTED_FILE"
          ? "Upload one image using the image field"
          : error.message;
      return res.status(status).json({ message });
    }

    if (req.file) {
      const format = getImageFormat(req.file.buffer);
      if (!format || allowedTypes.get(req.file.mimetype) !== format) {
        return res.status(415).json({ message: "Image content does not match an allowed image format" });
      }
      req.imageFormat = format;
    }

    return next();
  });
}

module.exports = { uploadImage, maxFileSize };
