'use client';

import { useEffect, useRef, useState } from 'react';
import { Eraser } from 'lucide-react';

interface SignatureCanvasPadProps {
  width?: number;
  height?: number;
  className?: string;
  onChangeDataUrl?: (dataUrl: string | null) => void;
  clearTrigger?: number;
}

export function SignatureCanvasPad({
  width = 640,
  height = 180,
  className = 'w-full h-[180px]',
  onChangeDataUrl,
  clearTrigger = 0,
}: SignatureCanvasPadProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const [hasStroke, setHasStroke] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasStroke(false);
    onChangeDataUrl?.(null);
  }, [clearTrigger, onChangeDataUrl]);

  function getPoint(e: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  }

  function handlePointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.strokeStyle = '#0f1114';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const p = getPoint(e);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    drawingRef.current = true;
    canvas.setPointerCapture(e.pointerId);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current || !canvasRef.current) return;
    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return;
    const p = getPoint(e);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    if (!hasStroke) setHasStroke(true);
  }

  function handlePointerUp() {
    if (!drawingRef.current || !canvasRef.current) return;
    drawingRef.current = false;
    onChangeDataUrl?.(canvasRef.current.toDataURL('image/png'));
  }

  function handleClear() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasStroke(false);
    onChangeDataUrl?.(null);
  }

  return (
    <div className="flex flex-col gap-gutter-sm">
      <div className="border border-light-outline-variant rounded bg-light-surface-container-low p-gutter-xs">
        <canvas
          ref={canvasRef}
          width={width}
          height={height}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className={`${className} bg-light-surface-container-lowest rounded border border-dashed border-light-outline-variant cursor-crosshair touch-none block`}
        />
      </div>
      <div className="flex items-center justify-between">
        <span className="font-body text-body-sm text-light-on-surface-variant">
          {hasStroke ? 'วาดลายเซ็นเรียบร้อย' : 'วาดลายเซ็นในกรอบด้านบน'}
        </span>
        <button
          type="button"
          onClick={handleClear}
          className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low transition-colors duration-state-change"
        >
          <Eraser className="w-4 h-4" />
          <span className="font-label text-label-md">ล้างเส้นปากกา</span>
        </button>
      </div>
    </div>
  );
}
