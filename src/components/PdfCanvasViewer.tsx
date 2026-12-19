'use client';

import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Minus,
  MousePointer2,
  PenTool,
  Plus,
  SquareDashedMousePointer,
  Type,
  X,
} from 'lucide-react';
import { formatThaiDateShort } from '@/lib/roles';
import {
  SYMBOL_PRESETS,
  type NormalizedBox,
  type PdfAnnotation,
  type PdfToolMode,
} from '@/types/annotations';

interface PdfCanvasViewerProps {
  pdfUrl: string | null;
  docCode: string;
  docTitle: string;
  signerRoleLabel: string;
  signerName: string;
  signaturePreviewUrl: string | null;
  canSign: boolean;
  pageNumber: number;
  onPageChange: (page: number) => void;
  sigBox: NormalizedBox;
  onChangeSigBox: (box: NormalizedBox) => void;
  showDateStamp: boolean;
  dateNormX: number;
  dateNormY: number;
  onMoveDateStamp: (x: number, y: number) => void;
  annotations: PdfAnnotation[];
  onAddAnnotation: (ann: PdfAnnotation) => void;
  onUpdateAnnotation: (id: string, patch: Partial<PdfAnnotation>) => void;
  onDeleteAnnotation: (id: string) => void;
}

type DragState =
  | {
      kind: 'move';
      target: 'sig' | 'date' | string;
      startClientX: number;
      startClientY: number;
      initX: number;
      initY: number;
      w: number;
      h: number;
    }
  | {
      kind: 'resize';
      target: 'sig' | string;
      startClientX: number;
      startClientY: number;
      initX: number;
      initY: number;
      initW: number;
      initH: number;
    }
  | {
      kind: 'draw_sig';
      startX: number;
      startY: number;
      curX: number;
      curY: number;
    };

function clamp(val: number, min: number, max: number) {
  return Math.min(max, Math.max(min, val));
}

export function PdfCanvasViewer({
  pdfUrl,
  docCode,
  docTitle,
  signerRoleLabel,
  signerName,
  signaturePreviewUrl,
  canSign,
  pageNumber,
  onPageChange,
  sigBox,
  onChangeSigBox,
  showDateStamp,
  dateNormX,
  dateNormY,
  onMoveDateStamp,
  annotations,
  onAddAnnotation,
  onUpdateAnnotation,
  onDeleteAnnotation,
}: PdfCanvasViewerProps) {
  const scrollWrapRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [totalPages, setTotalPages] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [loadingPdf, setLoadingPdf] = useState(Boolean(pdfUrl));
  const [pdfError, setPdfError] = useState<string | null>(null);

  const [tool, setTool] = useState<PdfToolMode>('select');
  const [activeSymbol, setActiveSymbol] = useState<string>('✓');
  const [textDraft, setTextDraft] = useState<string>('');
  const [textColor, setTextColor] = useState<string>('#0f1114');
  const [selectedAnnId, setSelectedAnnId] = useState<string | null>(null);
  const [dragState, setDragState] = useState<DragState | null>(null);

  const pageAnnotations = annotations.filter((a) => a.pageNumber === pageNumber);

  useEffect(() => {
    if (!pdfUrl) {
      setLoadingPdf(false);
      return;
    }

    let cancelled = false;
    async function renderPage() {
      setLoadingPdf(true);
      setPdfError(null);
      try {
        const pdfjs = await import('pdfjs-dist');
        pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

        const loadingTask = pdfjs.getDocument(pdfUrl!);
        const pdf = await loadingTask.promise;
        if (cancelled) return;

        setTotalPages(pdf.numPages);
        const safePage = Math.min(Math.max(1, pageNumber), pdf.numPages);
        const page = await pdf.getPage(safePage);
        if (cancelled) return;

        const baseViewport = page.getViewport({ scale: 1 });
        const availW = Math.max(320, (scrollWrapRef.current?.clientWidth || 680) - 24);
        const targetWidth = Math.min(680, availW) * zoom;
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const scale = (targetWidth / baseViewport.width) * dpr;
        const viewport = page.getViewport({ scale });

        const canvas = canvasRef.current;
        if (!canvas) return;
        const context = canvas.getContext('2d');
        if (!context) return;

        canvas.width = viewport.width;
        canvas.height = viewport.height;
        canvas.style.width = `${Math.round(targetWidth)}px`;
        canvas.style.height = `${Math.round(viewport.height / dpr)}px`;

        await page.render({ canvasContext: context, viewport }).promise;
      } catch (err) {
        if (!cancelled) {
          setPdfError(
            err instanceof Error ? err.message : 'ไม่สามารถแสดงตัวอย่างไฟล์ PDF ได้'
          );
        }
      } finally {
        if (!cancelled) setLoadingPdf(false);
      }
    }

    renderPage();
    return () => {
      cancelled = true;
    };
  }, [pdfUrl, pageNumber, zoom]);

  function getStageRect(): DOMRect | null {
    return (canvasRef.current || stageRef.current)?.getBoundingClientRect() || null;
  }

  function handleStagePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (!canSign) return;
    if (e.target !== stageRef.current && e.target !== canvasRef.current) return;

    const rect = getStageRect();
    if (!rect) return;
    const relX = clamp((e.clientX - rect.left) / rect.width, 0, 1);
    const relY = clamp((e.clientY - rect.top) / rect.height, 0, 1);

    if (tool === 'draw_sig') {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      setDragState({
        kind: 'draw_sig',
        startX: relX,
        startY: relY,
        curX: relX,
        curY: relY,
      });
      return;
    }

    if (tool === 'symbol') {
      const w = 0.05;
      const h = 0.036;
      const id = `sym-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      onAddAnnotation({
        id,
        kind: 'symbol',
        pageNumber,
        x: clamp(relX - w / 2, 0, 1 - w),
        y: clamp(relY - h / 2, 0, 1 - h),
        w,
        h,
        content: activeSymbol,
        color: textColor,
        fontSize: 22,
      });
      setSelectedAnnId(id);
      setTool('select');
      return;
    }

    if (tool === 'text') {
      const label = textDraft.trim() || 'ข้อความ';
      const w = clamp(Math.max(0.14, label.length * 0.014), 0.12, 0.5);
      const h = 0.04;
      const id = `txt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      onAddAnnotation({
        id,
        kind: 'text',
        pageNumber,
        x: clamp(relX, 0, 1 - w),
        y: clamp(relY - h / 2, 0, 1 - h),
        w,
        h,
        content: label,
        color: textColor,
        fontSize: 15,
      });
      setSelectedAnnId(id);
      setTool('select');
      return;
    }

    setSelectedAnnId(null);
  }

  function startMove(
    target: 'sig' | 'date' | string,
    initX: number,
    initY: number,
    w: number,
    h: number,
    e: React.PointerEvent<HTMLElement>
  ) {
    if (!canSign || tool !== 'select') return;
    e.preventDefault();
    e.stopPropagation();
    if (target !== 'sig' && target !== 'date') {
      setSelectedAnnId(target);
    } else {
      setSelectedAnnId(null);
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragState({
      kind: 'move',
      target,
      startClientX: e.clientX,
      startClientY: e.clientY,
      initX,
      initY,
      w,
      h,
    });
  }

  function startResize(
    target: 'sig' | string,
    box: NormalizedBox,
    e: React.PointerEvent<HTMLElement>
  ) {
    if (!canSign) return;
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragState({
      kind: 'resize',
      target,
      startClientX: e.clientX,
      startClientY: e.clientY,
      initX: box.x,
      initY: box.y,
      initW: box.w,
      initH: box.h,
    });
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!dragState) return;
    const rect = getStageRect();
    if (!rect) return;

    if (dragState.kind === 'draw_sig') {
      const curX = clamp((e.clientX - rect.left) / rect.width, 0, 1);
      const curY = clamp((e.clientY - rect.top) / rect.height, 0, 1);
      setDragState({ ...dragState, curX, curY });
      return;
    }

    const dx = (e.clientX - dragState.startClientX) / rect.width;
    const dy = (e.clientY - dragState.startClientY) / rect.height;

    if (dragState.kind === 'move') {
      const nextX = clamp(dragState.initX + dx, 0, Math.max(0, 1 - dragState.w));
      const nextY = clamp(dragState.initY + dy, 0, Math.max(0, 1 - dragState.h));
      if (dragState.target === 'sig') {
        onChangeSigBox({ ...sigBox, x: nextX, y: nextY });
      } else if (dragState.target === 'date') {
        onMoveDateStamp(nextX, nextY);
      } else {
        onUpdateAnnotation(dragState.target, { x: nextX, y: nextY });
      }
      return;
    }

    if (dragState.kind === 'resize') {
      const minW = dragState.target === 'sig' ? 0.08 : 0.03;
      const minH = dragState.target === 'sig' ? 0.03 : 0.024;
      const nextW = clamp(dragState.initW + dx, minW, 1 - dragState.initX);
      const nextH = clamp(dragState.initH + dy, minH, 1 - dragState.initY);
      if (dragState.target === 'sig') {
        onChangeSigBox({ ...sigBox, w: nextW, h: nextH });
      } else {
        onUpdateAnnotation(dragState.target, { w: nextW, h: nextH });
      }
    }
  }

  function handlePointerUp() {
    if (!dragState) return;
    if (dragState.kind === 'draw_sig') {
      const x = Math.min(dragState.startX, dragState.curX);
      const y = Math.min(dragState.startY, dragState.curY);
      const w = Math.abs(dragState.curX - dragState.startX);
      const h = Math.abs(dragState.curY - dragState.startY);
      if (w > 0.03 && h > 0.02) {
        onChangeSigBox({ x, y, w, h });
      } else {
        // Single click places current-sized box centered on click point
        const nextW = sigBox.w;
        const nextH = sigBox.h;
        onChangeSigBox({
          x: clamp(x - nextW / 2, 0, 1 - nextW),
          y: clamp(y - nextH / 2, 0, 1 - nextH),
          w: nextW,
          h: nextH,
        });
      }
      setTool('select');
    }
    setDragState(null);
  }

  const drawPreview =
    dragState?.kind === 'draw_sig'
      ? {
          x: Math.min(dragState.startX, dragState.curX),
          y: Math.min(dragState.startY, dragState.curY),
          w: Math.abs(dragState.curX - dragState.startX),
          h: Math.abs(dragState.curY - dragState.startY),
        }
      : null;

  return (
    <div className="flex flex-col gap-gutter-sm">
      {/* Page & Zoom Controls Bar */}
      <div className="bg-light-surface border border-light-outline-variant rounded-md px-gutter-md py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-sm">
        <div className="flex items-center gap-gutter-xs">
          <button
            type="button"
            disabled={pageNumber <= 1}
            onClick={() => onPageChange(Math.max(1, pageNumber - 1))}
            aria-label="หน้าก่อนหน้า"
            className="w-8 h-8 inline-flex items-center justify-center rounded-md border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low disabled:opacity-40"
          >
            <ChevronLeft className="w-[18px] h-[18px]" />
          </button>
          <span className="font-label text-label-md text-light-on-surface tabular-nums px-1">
            หน้า {pageNumber} / {totalPages}
          </span>
          <button
            type="button"
            disabled={pageNumber >= totalPages}
            onClick={() => onPageChange(Math.min(totalPages, pageNumber + 1))}
            aria-label="หน้าถัดไป"
            className="w-8 h-8 inline-flex items-center justify-center rounded-md border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low disabled:opacity-40"
          >
            <ChevronRight className="w-[18px] h-[18px]" />
          </button>
        </div>

        <div className="flex items-center gap-gutter-xs">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.75, Math.round((z - 0.1) * 10) / 10))}
            aria-label="ย่อเอกสาร"
            className="w-8 h-8 inline-flex items-center justify-center rounded-md border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low"
          >
            <Minus className="w-[18px] h-[18px]" />
          </button>
          <span className="font-mono text-mono-sm text-light-on-surface px-1 tabular-nums">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.5, Math.round((z + 0.1) * 10) / 10))}
            aria-label="ขยายเอกสาร"
            className="w-8 h-8 inline-flex items-center justify-center rounded-md border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low"
          >
            <Plus className="w-[18px] h-[18px]" />
          </button>
        </div>
      </div>

      {/* Annotation & Box Tool Bar */}
      {canSign && (
        <div className="bg-light-surface border border-light-outline-variant rounded-md p-gutter-sm flex flex-col gap-gutter-sm">
          <div className="flex flex-wrap items-center gap-gutter-xs">
            <button
              type="button"
              onClick={() => setTool('select')}
              className={`inline-flex items-center gap-1.5 px-gutter-md py-1.5 rounded-md font-label text-label-md border ${
                tool === 'select'
                  ? 'bg-light-primary text-light-on-primary border-light-primary'
                  : 'bg-light-surface text-light-on-surface border-light-outline-variant hover:bg-light-surface-container-low'
              }`}
            >
              <MousePointer2 className="w-4 h-4" />
              <span>เลือก / ย้าย / ย่อขยาย</span>
            </button>

            <button
              type="button"
              onClick={() => setTool('draw_sig')}
              className={`inline-flex items-center gap-1.5 px-gutter-md py-1.5 rounded-md font-label text-label-md border ${
                tool === 'draw_sig'
                  ? 'bg-light-primary text-light-on-primary border-light-primary'
                  : 'bg-light-surface text-light-on-surface border-light-outline-variant hover:bg-light-surface-container-low'
              }`}
            >
              <SquareDashedMousePointer className="w-4 h-4" />
              <span>ลากสร้างกรอบเซ็น</span>
            </button>

            <button
              type="button"
              onClick={() => setTool('text')}
              className={`inline-flex items-center gap-1.5 px-gutter-md py-1.5 rounded-md font-label text-label-md border ${
                tool === 'text'
                  ? 'bg-light-primary text-light-on-primary border-light-primary'
                  : 'bg-light-surface text-light-on-surface border-light-outline-variant hover:bg-light-surface-container-low'
              }`}
            >
              <Type className="w-4 h-4" />
              <span>เพิ่มข้อความ</span>
            </button>

            <button
              type="button"
              onClick={() => setTool('symbol')}
              className={`inline-flex items-center gap-1.5 px-gutter-md py-1.5 rounded-md font-label text-label-md border ${
                tool === 'symbol'
                  ? 'bg-light-primary text-light-on-primary border-light-primary'
                  : 'bg-light-surface text-light-on-surface border-light-outline-variant hover:bg-light-surface-container-low'
              }`}
            >
              <PenTool className="w-4 h-4" />
              <span>เครื่องหมาย / ติ๊ก</span>
            </button>
          </div>

          {tool === 'draw_sig' && (
            <p className="font-body text-body-sm text-light-primary bg-light-surface-container-low px-gutter-sm py-1.5 rounded-sm">
              คลิกหรือลากคลุมพื้นที่บนเอกสารเพื่อกำหนดตำแหน่งและขนาดกรอบลายเซ็นได้ตรงจุด
            </p>
          )}

          {tool === 'text' && (
            <div className="flex flex-wrap items-center gap-gutter-xs bg-light-surface-container-low p-gutter-sm rounded-sm">
              <input
                type="text"
                value={textDraft}
                onChange={(e) => setTextDraft(e.target.value)}
                placeholder="พิมพ์ข้อความที่ต้องการวางบนเอกสาร..."
                className="flex-1 min-w-[180px] px-gutter-sm py-1.5 rounded-md border border-light-outline-variant bg-light-surface font-body text-body-sm text-light-on-surface focus:border-light-primary focus:outline-none"
              />
              <input
                type="color"
                aria-label="สีข้อความ"
                value={textColor}
                onChange={(e) => setTextColor(e.target.value)}
                className="w-8 h-8 rounded border border-light-outline-variant cursor-pointer"
              />
              <span className="font-body text-body-sm text-light-on-surface-variant">
                จากนั้นคลิกตำแหน่งบน PDF
              </span>
            </div>
          )}

          {tool === 'symbol' && (
            <div className="flex flex-wrap items-center gap-gutter-xs bg-light-surface-container-low p-gutter-sm rounded-sm">
              {SYMBOL_PRESETS.map((sym) => (
                <button
                  key={sym}
                  type="button"
                  onClick={() => setActiveSymbol(sym)}
                  className={`w-9 h-9 rounded-full border font-headline text-title-md flex items-center justify-center ${
                    activeSymbol === sym
                      ? 'bg-light-primary text-light-on-primary border-light-primary'
                      : 'bg-light-surface text-light-on-surface border-light-outline-variant hover:border-light-primary'
                  }`}
                >
                  {sym}
                </button>
              ))}
              <input
                type="color"
                aria-label="สีสัญลักษณ์"
                value={textColor}
                onChange={(e) => setTextColor(e.target.value)}
                className="w-8 h-8 rounded border border-light-outline-variant cursor-pointer ml-1"
              />
              <span className="font-body text-body-sm text-light-on-surface-variant ml-1">
                คลิกบนเอกสารเพื่อวาง &ldquo;{activeSymbol}&rdquo;
              </span>
            </div>
          )}
        </div>
      )}

      {/* PDF Page Canvas + Exact 1:1 Overlay */}
      <div
        ref={scrollWrapRef}
        className="bg-light-surface-container border border-light-outline-variant rounded-md p-gutter-sm overflow-auto flex justify-center"
      >
        <div
          ref={stageRef}
          onPointerDown={handleStagePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className={`relative inline-block bg-light-surface border border-light-outline-variant select-none touch-none ${
            tool === 'draw_sig' || tool === 'text' || tool === 'symbol'
              ? 'cursor-crosshair'
              : 'cursor-default'
          }`}
        >
          {pdfUrl && !pdfError ? (
            <>
              {loadingPdf && (
                <div className="absolute inset-0 z-30 bg-light-surface/80 flex items-center justify-center font-body text-body-md text-light-on-surface-variant">
                  กำลังโหลดหน้า PDF...
                </div>
              )}
              <canvas ref={canvasRef} className="block max-w-none" />
            </>
          ) : (
            <div className="p-gutter-2xl w-[620px] min-h-[780px] flex flex-col justify-between gap-gutter-xl pointer-events-none">
              <div className="flex flex-col gap-gutter-md">
                <div className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-md">
                  <div>
                    <p className="font-title text-title-md text-light-on-surface">
                      ศูนย์การศึกษาพิเศษ ประจำจังหวัดลำพูน
                    </p>
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      {docTitle}
                    </p>
                  </div>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant">
                    {docCode}
                  </span>
                </div>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  {pdfError || 'ยังไม่มีไฟล์ PDF ที่อัปโหลดไว้สำหรับแสดงตัวอย่าง'}
                </p>
              </div>
              <div className="border-t border-light-outline-variant pt-gutter-md font-body text-body-sm text-light-on-surface-variant">
                พื้นที่ลงนามเอกสารวิชาการ
              </div>
            </div>
          )}

          {/* Drag-to-create Signature Preview */}
          {drawPreview && (
            <div
              style={{
                left: `${drawPreview.x * 100}%`,
                top: `${drawPreview.y * 100}%`,
                width: `${drawPreview.w * 100}%`,
                height: `${drawPreview.h * 100}%`,
              }}
              className="absolute z-30 border-2 border-dashed border-light-primary bg-light-surface-container-low/60 pointer-events-none"
            />
          )}

          {/* Exact 1:1 Signature Box (No header offset inside the rectangle!) */}
          {canSign && (
            <div
              onPointerDown={(e) =>
                startMove('sig', sigBox.x, sigBox.y, sigBox.w, sigBox.h, e)
              }
              style={{
                left: `${sigBox.x * 100}%`,
                top: `${sigBox.y * 100}%`,
                width: `${sigBox.w * 100}%`,
                height: `${sigBox.h * 100}%`,
              }}
              className="absolute z-20 border-2 border-light-primary bg-light-primary/5 cursor-move touch-none flex items-center justify-center"
            >
              {/* Floating label outside above the exact box */}
              <div className="pointer-events-none absolute -top-5 left-[-2px] px-1.5 py-0.5 rounded-t-sm bg-light-primary text-light-on-primary font-label text-[10px] leading-tight whitespace-nowrap flex items-center gap-1">
                <span>ลายเซ็น{signerRoleLabel}</span>
              </div>

              {signaturePreviewUrl ? (
                <Image
                  src={signaturePreviewUrl}
                  alt="ตัวอย่างลายเซ็น"
                  width={300}
                  height={120}
                  unoptimized
                  className="w-full h-full object-contain pointer-events-none"
                />
              ) : (
                <span className="font-title text-title-md text-light-primary italic truncate px-1 pointer-events-none">
                  {signerName}
                </span>
              )}

              {/* Bottom-Right Resize Handle */}
              <button
                type="button"
                aria-label="ปรับขนาดลายเซ็น"
                onPointerDown={(e) => startResize('sig', sigBox, e)}
                className="absolute -right-2 -bottom-2 w-4 h-4 rounded-sm bg-light-primary border border-light-surface cursor-nwse-resize"
              />
            </div>
          )}

          {/* Text & Symbol Annotations on current page */}
          {canSign &&
            pageAnnotations.map((ann) => {
              const selected = selectedAnnId === ann.id;
              return (
                <div
                  key={ann.id}
                  onPointerDown={(e) =>
                    startMove(ann.id, ann.x, ann.y, ann.w, ann.h, e)
                  }
                  style={{
                    left: `${ann.x * 100}%`,
                    top: `${ann.y * 100}%`,
                    width: `${ann.w * 100}%`,
                    height: `${ann.h * 100}%`,
                  }}
                  className={`absolute z-20 cursor-move touch-none flex items-center ${
                    ann.kind === 'symbol' ? 'justify-center' : 'justify-start px-0.5'
                  } ${
                    selected
                      ? 'border border-dashed border-light-primary bg-light-surface-container-low/40'
                      : 'border border-transparent hover:border-dashed hover:border-light-outline'
                  }`}
                >
                  <span
                    style={{
                      color: ann.color,
                      fontSize:
                        ann.kind === 'symbol'
                          ? `${Math.max(14, Math.round(ann.h * 680))}px`
                          : `${ann.fontSize}px`,
                      lineHeight: 1.1,
                    }}
                    className={`pointer-events-none whitespace-pre font-body font-semibold`}
                  >
                    {ann.content}
                  </span>

                  {selected && (
                    <>
                      <button
                        type="button"
                        aria-label="ลบรายการนี้"
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          onDeleteAnnotation(ann.id);
                          setSelectedAnnId(null);
                        }}
                        className="absolute -top-3 -right-3 w-5 h-5 rounded-full bg-light-error text-light-on-error flex items-center justify-center"
                      >
                        <X className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        aria-label="ปรับขนาด"
                        onPointerDown={(e) => startResize(ann.id, ann, e)}
                        className="absolute -right-1.5 -bottom-1.5 w-3.5 h-3.5 rounded-sm bg-light-primary border border-light-surface cursor-nwse-resize"
                      />
                    </>
                  )}
                </div>
              );
            })}

          {/* Optional Draggable Date Stamp */}
          {canSign && showDateStamp && (
            <div
              onPointerDown={(e) => startMove('date', dateNormX, dateNormY, 0.18, 0.036, e)}
              style={{
                left: `${dateNormX * 100}%`,
                top: `${dateNormY * 100}%`,
              }}
              className="absolute z-20 px-2 py-0.5 bg-light-surface/90 border border-light-primary rounded-sm cursor-move touch-none inline-flex items-center gap-1"
            >
              <Calendar className="w-3 h-3 text-light-primary" />
              <span className="font-mono text-[11px] text-light-on-surface whitespace-nowrap">
                {formatThaiDateShort(new Date().toISOString())}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
