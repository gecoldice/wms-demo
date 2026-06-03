const MAX_KB = 200;
const MAX_DIM = 1200;

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("无法读取图片"));
    };
    img.src = url;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
}

/** 压缩图片为 JPEG，目标 ≤ maxKb（默认 200KB） */
export async function compressImage(file: File, maxKb = MAX_KB): Promise<File> {
  if (!file.type.startsWith("image/")) {
    throw new Error("仅支持图片文件");
  }
  const img = await loadImage(file);
  let w = img.width;
  let h = img.height;
  let scale = Math.min(1, MAX_DIM / Math.max(w, h));

  for (let attempt = 0; attempt < 8; attempt++) {
    const cw = Math.max(1, Math.round(w * scale));
    const ch = Math.max(1, Math.round(h * scale));
    const canvas = document.createElement("canvas");
    canvas.width = cw;
    canvas.height = ch;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("浏览器不支持图片处理");
    ctx.drawImage(img, 0, 0, cw, ch);

    for (let q = 0.92; q >= 0.35; q -= 0.07) {
      const blob = await canvasToBlob(canvas, q);
      if (blob && blob.size <= maxKb * 1024) {
        const base = file.name.replace(/\.[^.]+$/, "") || "sku";
        return new File([blob], `${base}.jpg`, { type: "image/jpeg" });
      }
    }
    scale *= 0.75;
  }
  throw new Error(`图片压缩后仍超过 ${maxKb}KB，请换一张更小的图片`);
}
