export type PdfToolMode = 'select' | 'draw_sig' | 'text' | 'symbol';

export interface NormalizedBox {
  x: number; // 0..1 fraction of page width from left
  y: number; // 0..1 fraction of page height from top
  w: number; // 0..1 fraction of page width
  h: number; // 0..1 fraction of page height
}

export interface PdfAnnotation extends NormalizedBox {
  id: string;
  kind: 'text' | 'symbol';
  pageNumber: number;
  content: string;
  color: string;
  fontSize: number; // relative px at ~680px page width
}

export const SYMBOL_PRESETS = ['✓', '✗', '○', '●', '/', '—'] as const;

export function renderAnnotationToPng(ann: PdfAnnotation): string {
  const scale = 3; // crisp high-DPI output for PDF embedding
  const baseW = Math.max(40, Math.round(ann.w * 680));
  const baseH = Math.max(24, Math.round(ann.h * 960));

  const canvas = document.createElement('canvas');
  canvas.width = baseW * scale;
  canvas.height = baseH * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.scale(scale, scale);
  ctx.clearRect(0, 0, baseW, baseH);
  ctx.fillStyle = ann.color || '#0f1114';
  ctx.textBaseline = 'middle';

  if (ann.kind === 'symbol') {
    const size = Math.max(14, Math.min(baseW, baseH) * 0.85);
    ctx.font = `700 ${size}px "Noto Sans Thai", "Segoe UI Symbol", Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(ann.content, baseW / 2, baseH / 2 + 1);
  } else {
    const size = Math.max(11, Math.min(ann.fontSize || 16, baseH * 0.72));
    ctx.font = `600 ${size}px "Noto Sans Thai", "Source Sans 3", Arial, sans-serif`;
    ctx.textAlign = 'left';
    const lines = ann.content.split('\n');
    const lineHeight = size * 1.25;
    const totalH = lines.length * lineHeight;
    let startY = (baseH - totalH) / 2 + lineHeight / 2;
    for (const line of lines) {
      ctx.fillText(line, 4, startY);
      startY += lineHeight;
    }
  }

  return canvas.toDataURL('image/png');
}
