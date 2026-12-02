export function sanitizeSvg(rawSvg?: string): string {
  if (!rawSvg || typeof rawSvg !== 'string') return '';
  let trimmed = rawSvg.trim();
  if (!trimmed.includes('<svg') && trimmed.includes('&lt;svg')) {
    trimmed = trimmed
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&amp;/g, '&');
  }
  trimmed = trimmed.replace(/\\n/g, '\n');
  if (!trimmed.includes('<svg')) return '';
  const match = trimmed.match(/<svg[\s\S]*?<\/svg>/i);
  if (!match) return '';
  let clean = match[0];
  clean = clean.replace(/<script[\s\S]*?<\/script>/gi, '');
  clean = clean.replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '');
  clean = clean.replace(/\son[a-z]+\s*=\s*(['"])[\s\S]*?\1/gi, '');
  clean = clean.replace(/javascript:/gi, '');
  if (!/xmlns=/i.test(clean)) {
    clean = clean.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  if (!/viewBox=/i.test(clean)) {
    clean = clean.replace('<svg', '<svg viewBox="0 0 320 180"');
  }
  const vbMatch = clean.match(/viewBox=["']\s*[\d.-]+\s+[\d.-]+\s+([\d.]+)\s+([\d.]+)\s*["']/i);
  const vbW = vbMatch ? Math.round(Number(vbMatch[1])) || 320 : 320;
  const vbH = vbMatch ? Math.round(Number(vbMatch[2])) || 180 : 180;
  const openTagMatch = clean.match(/<svg[^>]*>/i);
  if (openTagMatch) {
    let openTag = openTagMatch[0];
    if (!/\swidth=/i.test(openTag)) {
      openTag = openTag.replace('<svg', `<svg width="${vbW}"`);
    }
    if (!/\sheight=/i.test(openTag)) {
      openTag = openTag.replace('<svg', `<svg height="${vbH}"`);
    }
    clean = openTag + clean.slice(openTagMatch[0].length);
  }
  return clean;
}

export async function dataUrlToPngBytes(
  dataUrl: string
): Promise<{ bytes: Uint8Array; width: number; height: number } | null> {
  if (!dataUrl || !dataUrl.startsWith('data:image/')) return null;

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const w = img.naturalWidth || 320;
        const h = img.naturalHeight || 200;
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        canvas.toBlob((blob) => {
          if (!blob) {
            resolve(null);
            return;
          }
          blob.arrayBuffer().then((buf) => {
            resolve({ bytes: new Uint8Array(buf), width: w, height: h });
          });
        }, 'image/png');
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

export async function svgToPngBytes(
  rawSvg: string,
  targetWidth = 480
): Promise<{ bytes: Uint8Array; width: number; height: number } | null> {
  const clean = sanitizeSvg(rawSvg);
  if (!clean) return null;

  const vbMatch = clean.match(/viewBox=["']\s*[\d.-]+\s+[\d.-]+\s+([\d.]+)\s+([\d.]+)\s*["']/i);
  const vbW = vbMatch ? Number(vbMatch[1]) || 320 : 320;
  const vbH = vbMatch ? Number(vbMatch[2]) || 180 : 180;
  const ratio = vbH / vbW;
  const width = targetWidth;
  const height = Math.max(80, Math.round(targetWidth * ratio));

  let svgWithSize = clean;
  if (!/\swidth=/.test(svgWithSize)) {
    svgWithSize = svgWithSize.replace('<svg', `<svg width="${width}" height="${height}"`);
  }

  return new Promise((resolve) => {
    const blob = new Blob([svgWithSize], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(url);
          resolve(null);
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob((pngBlob) => {
          URL.revokeObjectURL(url);
          if (!pngBlob) {
            resolve(null);
            return;
          }
          pngBlob.arrayBuffer().then((buf) => {
            resolve({ bytes: new Uint8Array(buf), width, height });
          });
        }, 'image/png');
      } catch {
        URL.revokeObjectURL(url);
        resolve(null);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    img.src = url;
  });
}

export function sanitizeFilename(name: string): string {
  return name
    .replace(/[\\/:*?"<>|]/g, '_')
    .replace(/\s+/g, '_')
    .slice(0, 80);
}
