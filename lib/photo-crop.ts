const maxPhotoBytes = 640 * 1024;
const cropOutputSize = 512;

export type CropOffset = { x: number; y: number };
export type ImageDimensions = { width: number; height: number };

export function constrainOffset(
  offset: CropOffset,
  dimensions: ImageDimensions,
  frameSize: number,
  zoom: number,
): CropOffset {
  const scale =
    (Math.max(frameSize / dimensions.width, frameSize / dimensions.height) *
      zoom);
  const maxX = Math.max(0, (dimensions.width * scale - frameSize) / 2);
  const maxY = Math.max(0, (dimensions.height * scale - frameSize) / 2);
  return {
    x: Math.max(-maxX, Math.min(maxX, offset.x)),
    y: Math.max(-maxY, Math.min(maxY, offset.y)),
  };
}

export function createCroppedPhoto(
  image: HTMLImageElement,
  dimensions: ImageDimensions,
  offset: CropOffset,
  frameSize: number,
  zoom: number,
  logStage: (stage: string, details?: Record<string, number | string>) => void,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const scale =
      Math.max(frameSize / dimensions.width, frameSize / dimensions.height) *
      zoom;
    const sourceSize = frameSize / scale;
    const centerX = dimensions.width / 2 - offset.x / scale;
    const centerY = dimensions.height / 2 - offset.y / scale;
    const sourceX = Math.max(
      0,
      Math.min(dimensions.width - sourceSize, centerX - sourceSize / 2),
    );
    const sourceY = Math.max(
      0,
      Math.min(dimensions.height - sourceSize, centerY - sourceSize / 2),
    );
    const canvas = document.createElement("canvas");
    canvas.width = cropOutputSize;
    canvas.height = cropOutputSize;
    const context = canvas.getContext("2d");
    if (!context) {
      reject(new Error("Photo cropping is unavailable in this browser."));
      return;
    }

    logStage("resize started", {
      sourceWidth: dimensions.width,
      sourceHeight: dimensions.height,
      outputWidth: cropOutputSize,
      outputHeight: cropOutputSize,
    });
    context.drawImage(
      image,
      sourceX,
      sourceY,
      sourceSize,
      sourceSize,
      0,
      0,
      cropOutputSize,
      cropOutputSize,
    );
    logStage("resize completed");
    const readBlob = (blob: Blob) => {
      logStage("encoded image read started", { sizeBytes: blob.size });
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          logStage("encoded image read completed");
          resolve(reader.result);
        } else {
          reject(new Error("The cropped photo could not be read."));
        }
      };
      reader.onerror = () =>
        reject(new Error("The cropped photo could not be read."));
      reader.readAsDataURL(blob);
    };

    const encodeJpeg = (quality: number) => {
      logStage("JPEG encoding started", { quality });
      canvas.toBlob(
        (blob) => {
          logStage("JPEG encoding completed", { sizeBytes: blob?.size ?? 0 });
          if (!blob || blob.type !== "image/jpeg") {
            reject(new Error("This browser could not prepare the cropped photo."));
            return;
          }
          if (blob.size <= maxPhotoBytes) {
            readBlob(blob);
          } else if (quality > 0.3) {
            encodeJpeg(Math.max(0.3, quality - 0.1));
          } else {
            reject(new Error("This photo is too large to save."));
          }
        },
        "image/jpeg",
        quality,
      );
    };

    const encodeWebp = (quality: number) => {
      logStage("WebP encoding started", { quality });
      canvas.toBlob(
        (blob) => {
          logStage("WebP encoding completed", {
            sizeBytes: blob?.size ?? 0,
            type: blob?.type ?? "none",
          });
          if (!blob) {
            reject(new Error("The cropped photo could not be prepared."));
            return;
          }
          if (blob.type !== "image/webp") {
            encodeJpeg(0.85);
          } else if (blob.size <= maxPhotoBytes) {
            readBlob(blob);
          } else if (quality > 0.45) {
            encodeWebp(quality - 0.1);
          } else {
            encodeJpeg(0.85);
          }
        },
        "image/webp",
        quality,
      );
    };

    encodeWebp(0.85);
  });
}
