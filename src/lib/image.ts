/** فشرده‌سازی عکس فاکتور تا حداکثر ۱۶۰۰ پیکسل و حدود ۴۰۰ کیلوبایت (E18). */
export async function compressImage(file: File): Promise<{ bytes: Uint8Array; mime: string }> {
  if (!file.type.startsWith('image/')) throw new Error('فقط عکس قبول می‌شود.');
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bmp.width * scale); canvas.height = Math.round(bmp.height * scale);
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  let q = 0.82, blob: Blob | null = null;
  for (let i = 0; i < 6; i++) {
    blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', q));
    if (blob && blob.size <= 400 * 1024) break;
    q -= 0.12;
  }
  if (!blob) throw new Error('عکس خوانده نشد.');
  return { bytes: new Uint8Array(await blob.arrayBuffer()), mime: 'image/jpeg' };
}
export function bytesUrl(bytes: Uint8Array, mime: string) {
  return URL.createObjectURL(new Blob([bytes as BlobPart], { type: mime }));
}
/** فرستادن فایل با پنجره‌ی اشتراک گوشی؛ اگر نبود، دانلود. */
export async function shareOrDownload(blob: Blob, filename: string, text?: string) {
  const file = new File([blob], filename, { type: blob.type });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.canShare?.({ files: [file] })) {
    try { await nav.share({ files: [file], text }); return 'shared'; } catch { /* کاربر لغو کرد */ }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  return 'downloaded';
}
