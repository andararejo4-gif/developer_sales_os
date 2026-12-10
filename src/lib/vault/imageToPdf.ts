/**
 * Foto kamera -> PDF 1 halaman tanpa dependensi.
 * Dipakai Dokumen Vault: hasil jepretan langsung disimpan sebagai PDF resmi.
 */

export interface ImageToPdfResult {
  fileName: string;
  fileSize: string;
  mimeType: 'application/pdf';
  fileDataUrl: string;
}

function bytesOf(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
  return out;
}

function formatSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

async function loadBitmap(file: Blob): Promise<ImageBitmap | HTMLImageElement> {
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(file);
    } catch {
      /* fallback di bawah */
    }
  }
  const url = URL.createObjectURL(file);
  try {
    return await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Foto tidak dapat dibaca.'));
      img.src = url;
    });
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }
}

export async function imageFileToPdf(file: File, maxSide = 1600): Promise<ImageToPdfResult> {
  const bitmap = await loadBitmap(file);
  const srcW = 'width' in bitmap ? bitmap.width : 0;
  const srcH = 'height' in bitmap ? bitmap.height : 0;
  if (!srcW || !srcH) throw new Error('Ukuran foto tidak terbaca.');

  const scale = Math.min(1, maxSide / Math.max(srcW, srcH));
  const w = Math.max(1, Math.round(srcW * scale));
  const h = Math.max(1, Math.round(srcH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas tidak tersedia di perangkat ini.');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bitmap as CanvasImageSource, 0, 0, w, h);
  if ('close' in bitmap && typeof bitmap.close === 'function') bitmap.close();

  const jpegDataUrl = canvas.toDataURL('image/jpeg', 0.82);
  const jpeg = base64ToBytes(jpegDataUrl.split(',')[1] || '');

  // 96 dpi -> 72 pt
  const pw = Number((w * 0.75).toFixed(2));
  const ph = Number((h * 0.75).toFixed(2));
  const content = `q\n${pw} 0 0 ${ph} 0 0 cm\n/Im0 Do\nQ\n`;

  const chunks: Uint8Array[] = [];
  const offsets: number[] = [];
  let offset = 0;
  const push = (bytes: Uint8Array) => {
    chunks.push(bytes);
    offset += bytes.length;
  };
  const startObj = (n: number) => {
    offsets[n] = offset;
    push(bytesOf(`${n} 0 obj\n`));
  };
  const endObj = () => push(bytesOf('endobj\n'));

  push(bytesOf('%PDF-1.4\n'));
  startObj(1);
  push(bytesOf('<< /Type /Catalog /Pages 2 0 R >>\n'));
  endObj();
  startObj(2);
  push(bytesOf('<< /Type /Pages /Kids [3 0 R] /Count 1 >>\n'));
  endObj();
  startObj(3);
  push(
    bytesOf(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] /Resources << /XObject << /Im0 5 0 R >> >> /Contents 4 0 R >>\n`
    )
  );
  endObj();
  startObj(4);
  push(bytesOf(`<< /Length ${content.length} >>\nstream\n`));
  push(bytesOf(content));
  push(bytesOf('endstream\n'));
  endObj();
  startObj(5);
  push(
    bytesOf(
      `<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`
    )
  );
  push(jpeg);
  push(bytesOf('\nendstream\n'));
  endObj();

  const xrefPos = offset;
  let xref = 'xref\n0 6\n0000000000 65535 f \n';
  for (let i = 1; i <= 5; i += 1) xref += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  xref += `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
  push(bytesOf(xref));

  const total = chunks.reduce((n, c) => n + c.length, 0);
  const out = new Uint8Array(total);
  let pos = 0;
  for (const chunk of chunks) {
    out.set(chunk, pos);
    pos += chunk.length;
  }

  let binary = '';
  const step = 0x8000;
  for (let i = 0; i < out.length; i += step) {
    binary += String.fromCharCode.apply(null, Array.from(out.subarray(i, i + step)));
  }

  const baseName = (file.name || 'foto').replace(/\.[a-z0-9]+$/i, '');
  return {
    fileName: `${baseName}.pdf`,
    fileSize: formatSize(out.length),
    mimeType: 'application/pdf',
    fileDataUrl: `data:application/pdf;base64,${btoa(binary)}`,
  };
}
