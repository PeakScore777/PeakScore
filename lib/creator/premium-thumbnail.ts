export async function createBlurredPremiumThumbnail(source: Blob): Promise<File> {
  if (!source.type.startsWith("image/") || source.size === 0) {
    throw new Error("No se pudo preparar la vista previa Premium.");
  }

  const bitmap = await createImageBitmap(source);
  const width = 640;
  const height = 360;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const context = canvas.getContext("2d");
  if (!context) {
    bitmap.close();
    throw new Error("No se pudo procesar la miniatura Premium.");
  }

  const scale = Math.max(width / bitmap.width, height / bitmap.height);
  const drawWidth = bitmap.width * scale;
  const drawHeight = bitmap.height * scale;
  const x = (width - drawWidth) / 2;
  const y = (height - drawHeight) / 2;

  context.fillStyle = "#111111";
  context.fillRect(0, 0, width, height);
  context.filter = "blur(24px)";
  context.drawImage(bitmap, x - 34, y - 34, drawWidth + 68, drawHeight + 68);
  context.filter = "none";
  context.fillStyle = "rgba(0,0,0,0.26)";
  context.fillRect(0, 0, width, height);
  bitmap.close();

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (result) => result ? resolve(result) : reject(new Error("No se pudo generar la miniatura desenfocada.")),
      "image/webp",
      0.82,
    );
  });

  return new File([blob], "premium-preview.webp", {
    type: "image/webp",
    lastModified: Date.now(),
  });
}
