'use client';

import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  GripVertical,
  Minus,
  Plus,
} from 'lucide-react';
import { formatThaiDateShort } from '@/lib/roles';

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
  normX: number;
  normY: number;
  onMoveSignature: (x: number, y: number) => void;
  showDateStamp: boolean;
  dateNormX: number;
  dateNormY: number;
  onMoveDateStamp: (x: number, y: number) => void;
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
  normX,
  normY,
  onMoveSignature,
  showDateStamp,
  dateNormX,
  dateNormY,
  onMoveDateStamp,
}: PdfCanvasViewerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [totalPages, setTotalPages] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [loadingPdf, setLoadingPdf] = useState(Boolean(pdfUrl));
  const [pdfError, setPdfError] = useState<string | null>(null);

  const dragTargetRef = useRef<'sig' | 'date' | null>(null);
  const dragStartRef = useRef({ clientX: 0, clientY: 0, initX: 0, initY: 0 });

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
        const targetWidth = Math.min(680, containerRef.current?.clientWidth || 620) * zoom;
        const scale = targetWidth / baseViewport.width;
        const viewport = page.getViewport({ scale });

        const canvas = canvasRef.current;
        if (!canvas) return;
        const context = canvas.getContext('2d');
        if (!context) return;

        canvas.width = viewport.width;
        canvas.height = viewport.height;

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

  function startDrag(
    target: 'sig' | 'date',
    e: React.PointerEvent<HTMLDivElement>
  ) {
    if (!canSign) return;
    e.preventDefault();
    dragTargetRef.current = target;
    dragStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      initX: target === 'sig' ? normX : dateNormX,
      initY: target === 'sig' ? normY : dateNormY,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function moveDrag(e: React.PointerEvent<HTMLDivElement>) {
    const target = dragTargetRef.current;
    const container = containerRef.current;
    if (!target || !container) return;

    const dx = (e.clientX - dragStartRef.current.clientX) / container.clientWidth;
    const dy = (e.clientY - dragStartRef.current.clientY) / container.clientHeight;
    const nextX = Math.min(0.75, Math.max(0.02, dragStartRef.current.initX + dx));
    const nextY = Math.min(0.86, Math.max(0.02, dragStartRef.current.initY + dy));

    if (target === 'sig') {
      onMoveSignature(nextX, nextY);
    } else {
      onMoveDateStamp(nextX, nextY);
    }
  }

  function endDrag() {
    dragTargetRef.current = null;
  }

  return (
    <div className="flex flex-col gap-gutter-md">
      {/* Controls Bar */}
      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded px-gutter-lg py-gutter-sm flex items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-sm">
          <button
            type="button"
            disabled={pageNumber <= 1}
            onClick={() => onPageChange(Math.max(1, pageNumber - 1))}
            aria-label="หน้าก่อนหน้า"
            className="w-8 h-8 inline-flex items-center justify-center rounded border border-light-outline-variant text-light-on-surface-variant hover:bg-light-surface-container-low disabled:opacity-40"
          >
            <ChevronLeft className="w-[18px] h-[18px]" />
          </button>
          <span className="font-label text-label-md text-light-on-surface tabular-nums">
            หน้า {pageNumber} / {totalPages}
          </span>
          <button
            type="button"
            disabled={pageNumber >= totalPages}
            onClick={() => onPageChange(Math.min(totalPages, pageNumber + 1))}
            aria-label="หน้าถัดไป"
            className="w-8 h-8 inline-flex items-center justify-center rounded border border-light-outline-variant text-light-on-surface-variant hover:bg-light-surface-container-low disabled:opacity-40"
          >
            <ChevronRight className="w-[18px] h-[18px]" />
          </button>
        </div>

        <span className="hidden sm:inline font-body text-body-sm text-light-on-surface-variant">
          {canSign
            ? 'ลากกรอบลายเซ็นสีเขียวอมเทาเพื่อย้ายจุดวางได้อิสระ'
            : 'โหมดอ่านอย่างเดียว'}
        </span>

        <div className="flex items-center gap-gutter-xs">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.75, Math.round((z - 0.1) * 10) / 10))}
            aria-label="ย่อเอกสาร"
            className="w-8 h-8 inline-flex items-center justify-center rounded border border-light-outline-variant text-light-on-surface-variant hover:bg-light-surface-container-low"
          >
            <Minus className="w-[18px] h-[18px]" />
          </button>
          <span className="font-mono text-mono-sm text-light-on-surface px-gutter-xs tabular-nums">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.4, Math.round((z + 0.1) * 10) / 10))}
            aria-label="ขยายเอกสาร"
            className="w-8 h-8 inline-flex items-center justify-center rounded border border-light-outline-variant text-light-on-surface-variant hover:bg-light-surface-container-low"
          >
            <Plus className="w-[18px] h-[18px]" />
          </button>
        </div>
      </div>

      {/* PDF Page Canvas + Draggable Overlay */}
      <div className="bg-light-surface-container-low border border-light-outline-variant rounded p-gutter-md overflow-auto">
        <div
          ref={containerRef}
          className="relative mx-auto bg-light-surface-container-lowest border border-light-outline-variant rounded select-none overflow-hidden min-h-[680px]"
          style={{ maxWidth: `${Math.round(680 * zoom)}px` }}
        >
          {pdfUrl && !pdfError ? (
            <>
              {loadingPdf && (
                <div className="absolute inset-0 z-10 bg-light-surface-container-lowest/80 flex items-center justify-center font-body text-body-md text-light-on-surface-variant">
                  กำลังโหลดหน้า PDF...
                </div>
              )}
              <canvas ref={canvasRef} className="w-full h-auto block" />
            </>
          ) : (
            <div className="p-gutter-2xl min-h-[680px] flex flex-col justify-between gap-gutter-xl pointer-events-none">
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

          {/* Draggable Signature Box */}
          {canSign && (
            <div
              onPointerDown={(e) => startDrag('sig', e)}
              onPointerMove={moveDrag}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
              style={{
                left: `${Math.round(normX * 100)}%`,
                top: `${Math.round(normY * 100)}%`,
              }}
              className="absolute z-20 w-48 sm:w-52 bg-light-surface-container-lowest border-2 border-light-primary rounded p-gutter-sm cursor-move touch-none flex flex-col gap-gutter-xs"
            >
              <div className="flex items-center justify-between gap-gutter-xs border-b border-light-outline-variant pb-gutter-xs">
                <span className="inline-flex items-center gap-gutter-xs text-light-primary">
                  <GripVertical className="w-3.5 h-3.5" />
                  <span className="font-label text-label-sm truncate">
                    ลายเซ็น{signerRoleLabel}
                  </span>
                </span>
                <span className="font-mono text-label-sm text-light-on-surface-variant tabular-nums">
                  {Math.round(normX * 100)}%,{Math.round(normY * 100)}%
                </span>
              </div>
              <div className="h-12 flex items-center justify-center bg-light-surface-container-low rounded-sm overflow-hidden px-1">
                {signaturePreviewUrl ? (
                  <Image
                    src={signaturePreviewUrl}
                    alt="ตัวอย่างลายเซ็น"
                    width={180}
                    height={48}
                    unoptimized
                    className="max-h-11 w-auto object-contain pointer-events-none"
                  />
                ) : (
                  <span className="font-title text-title-md text-light-primary italic truncate">
                    {signerName}
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Optional Draggable Date Stamp */}
          {canSign && showDateStamp && (
            <div
              onPointerDown={(e) => startDrag('date', e)}
              onPointerMove={moveDrag}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
              style={{
                left: `${Math.round(dateNormX * 100)}%`,
                top: `${Math.round(dateNormY * 100)}%`,
              }}
              className="absolute z-20 px-gutter-md py-gutter-xs bg-light-surface-container-lowest border border-light-primary rounded cursor-move touch-none inline-flex items-center gap-1.5"
            >
              <Calendar className="w-3.5 h-3.5 text-light-primary" />
              <span className="font-mono text-mono-sm text-light-on-surface">
                {formatThaiDateShort(new Date().toISOString())}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
