'use client';

import dynamic from 'next/dynamic';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Edit3,
  GripVertical,
  ImagePlus,
  PenTool,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { ROLE_DASHBOARD_PATH, ROLE_LABELS } from '@/lib/roles';
import type {
  DocumentRecord,
  DocumentStepRecord,
  SignatureRecord,
  UserProfile,
} from '@/types/database';
import {
  renderAnnotationToPng,
  type NormalizedBox,
  type PdfAnnotation,
} from '@/types/annotations';
import { DocumentModals } from '@/components/DocumentModals';

const PdfCanvasViewer = dynamic(
  () => import('@/components/PdfCanvasViewer').then((m) => m.PdfCanvasViewer),
  {
    ssr: false,
    loading: () => (
      <div className="min-h-[680px] rounded border border-light-outline-variant bg-light-surface-container-lowest flex items-center justify-center font-body text-body-md text-light-on-surface-variant">
        กำลังเตรียมตัวแสดงผลเอกสาร PDF...
      </div>
    ),
  }
);

const SignatureCanvasPad = dynamic(
  () => import('@/components/SignatureCanvasPad').then((m) => m.SignatureCanvasPad),
  {
    ssr: false,
    loading: () => (
      <div className="h-[140px] rounded border border-light-outline-variant bg-light-surface-container-low flex items-center justify-center font-body text-body-sm text-light-on-surface-variant">
        กำลังโหลดกระดานวาดลายเซ็น...
      </div>
    ),
  }
);

interface PdfSigningClientProps {
  profile: UserProfile;
  document: DocumentRecord;
  pdfUrl: string | null;
  vaultSignatures: SignatureRecord[];
}

export function PdfSigningClient({
  profile,
  document,
  pdfUrl,
  vaultSignatures,
}: PdfSigningClientProps) {
  const router = useRouter();
  const dashboardPath = ROLE_DASHBOARD_PATH[profile.role_code] || '/dashboard';

  const steps = [...((document.document_steps || []) as DocumentStepRecord[])].sort(
    (a, b) => a.step_order - b.step_order
  );
  const currentStep = steps.find((s) => s.step_order === document.current_step_order);

  const canSign =
    document.status === 'pending' &&
    Boolean(currentStep) &&
    (profile.role_code === currentStep?.role_code ||
      (currentStep?.role_code === 'parent' && document.owner_id === profile.id));

  const canEditMeta =
    profile.role_code === 'admin' ||
    (document.owner_id === profile.id && profile.can_update);
  const canDeleteDoc =
    profile.role_code === 'admin' ||
    (document.owner_id === profile.id && profile.can_delete);

  const defaultVault = vaultSignatures.find((s) => s.is_default) || vaultSignatures[0] || null;

  const [pageNumber, setPageNumber] = useState(1);
  const [sigBox, setSigBox] = useState<NormalizedBox>({
    x: 0.35,
    y: 0.72,
    w: 0.24,
    h: 0.08,
  });
  const [showDateStamp, setShowDateStamp] = useState(false);
  const [dateNormX, setDateNormX] = useState(0.35);
  const [dateNormY, setDateNormY] = useState(0.84);
  const [annotations, setAnnotations] = useState<PdfAnnotation[]>([]);

  const [sigMode, setSigMode] = useState<'vault' | 'draw' | 'upload'>(
    defaultVault ? 'vault' : 'draw'
  );
  const [selectedVaultId, setSelectedVaultId] = useState<string>(defaultVault?.id || '');
  const [drawnDataUrl, setDrawnDataUrl] = useState<string | null>(null);
  const [uploadedDataUrl, setUploadedDataUrl] = useState<string | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string>('');

  const [showRejectBox, setShowRejectBox] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const activeSignaturePreview =
    sigMode === 'vault'
      ? vaultSignatures.find((v) => v.id === selectedVaultId)?.signedUrl || null
      : sigMode === 'draw'
        ? drawnDataUrl
        : uploadedDataUrl;

  function handleUploadChange(file: File) {
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setError('รองรับเฉพาะไฟล์ PNG, JPG หรือ WebP เท่านั้น');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('ขนาดไฟล์รูปลายเซ็นต้องไม่เกิน 5 MB');
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      const rawDataUrl = String(ev.target?.result || '');
      const img = new window.Image();
      img.onload = () => {
        // Normalize any uploaded image (JPG/PNG/WebP/EXIF) to clean PNG for reliable pdf-lib embedding
        const maxWidth = 600;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = window.document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          setUploadedDataUrl(rawDataUrl);
          setUploadedFileName(file.name);
          setError(null);
          return;
        }
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        setUploadedDataUrl(canvas.toDataURL('image/png'));
        setUploadedFileName(file.name);
        setError(null);
      };
      img.onerror = () => {
        setError('ไม่สามารถอ่านไฟล์รูปภาพนี้ได้ กรุณาลองเลือกไฟล์ PNG หรือ JPG อื่น');
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  }

  async function handleApproveAndForward() {
    if (!canSign) return;
    setError(null);

    const renderedAnnotations = annotations
      .map((ann) => ({
        pageNumber: ann.pageNumber,
        normX: ann.x,
        normY: ann.y,
        normW: ann.w,
        normH: ann.h,
        dataUrl: renderAnnotationToPng(ann),
      }))
      .filter((a) => Boolean(a.dataUrl));

    const payload: Record<string, unknown> = {
      action: 'approve',
      pageNumber,
      normX: sigBox.x,
      normY: sigBox.y,
      normW: sigBox.w,
      normH: sigBox.h,
      includeDateStamp: showDateStamp,
      dateNormX,
      dateNormY,
      annotations: renderedAnnotations,
    };

    if (sigMode === 'vault') {
      if (!selectedVaultId) {
        setError('กรุณาเลือกลายเซ็นจากคลัง หรือเปลี่ยนไปวาดลายเซ็นใหม่');
        return;
      }
      payload.vaultSignatureId = selectedVaultId;
    } else if (sigMode === 'draw') {
      if (!drawnDataUrl) {
        setError('กรุณาวาดลายเซ็นลงในกรอบก่อนกดยืนยัน');
        return;
      }
      payload.signatureDataUrl = drawnDataUrl;
      payload.sourceType = 'draw';
    } else {
      if (!uploadedDataUrl) {
        setError('กรุณาเลือกไฟล์รูปลายเซ็นก่อนกดยืนยัน');
        return;
      }
      payload.signatureDataUrl = uploadedDataUrl;
      payload.sourceType = 'upload';
    }

    setBusy(true);
    try {
      const res = await fetch(`/api/documents/${document.id}/sign`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'ไม่สามารถบันทึกลายเซ็นได้');
      setToast(
        data.completed
          ? 'ลงนามอนุมัติขั้นสุดท้ายเสร็จสมบูรณ์แล้ว'
          : 'บันทึกลายเซ็นและส่งต่อขั้นตอนถัดไปเรียบร้อยแล้ว'
      );
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการลงนาม');
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmReturn() {
    if (!rejectReason.trim()) {
      setError('กรุณาระบุเหตุผลที่ต้องแก้ไข');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/documents/${document.id}/sign`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'return',
          reason: rejectReason.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'ไม่สามารถส่งกลับแก้ไขได้');
      setToast('ส่งกลับเอกสารให้เจ้าของเอกสารปรับปรุงเรียบร้อยแล้ว');
      setShowRejectBox(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาด');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-light-surface">
      {/* Contextual Task-Flow Header */}
      <header className="sticky top-0 z-30 bg-light-surface-container-lowest border-b border-light-outline-variant">
        <div className="max-w-[1360px] mx-auto px-gutter-lg sm:px-page-margin h-16 flex items-center justify-between gap-gutter-lg">
          <div className="flex items-center gap-gutter-md min-w-0">
            <Link
              href={dashboardPath}
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low transition-colors duration-state-change shrink-0"
            >
              <ArrowLeft className="w-[18px] h-[18px]" />
              <span className="font-label text-label-lg">กลับแดชบอร์ด</span>
            </Link>
            <div className="flex flex-col min-w-0">
              <div className="flex items-center gap-gutter-sm">
                <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                  {document.doc_code}
                </span>
                {document.status === 'completed' ? (
                  <span className="font-label text-label-md px-gutter-sm py-0.5 rounded-sm bg-light-success-container text-light-on-success-container">
                    อนุมัติครบถ้วน
                  </span>
                ) : document.status === 'returned' ? (
                  <span className="font-label text-label-md px-gutter-sm py-0.5 rounded-sm bg-light-error-container text-light-on-error-container">
                    ส่งกลับแก้ไข
                  </span>
                ) : (
                  <span className="font-label text-label-md px-gutter-sm py-0.5 rounded-sm bg-light-warning-container text-light-on-warning-container">
                    ขั้นตอนที่ {document.current_step_order}/{document.total_steps}:{' '}
                    {currentStep?.role_name_th || ROLE_LABELS[document.current_role_code]}
                  </span>
                )}
              </div>
              <h1 className="font-title text-title-md text-light-on-surface truncate">
                {document.title}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-gutter-sm shrink-0">
            <span className="hidden md:inline font-body text-body-sm text-light-on-surface-variant">
              ผู้ใช้งาน: {profile.full_name}
            </span>
            {canSign && (
              <button
                type="button"
                disabled={busy}
                onClick={handleApproveAndForward}
                className="inline-flex items-center justify-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-60 transition-colors duration-state-change"
              >
                <CheckCircle2 className="w-[18px] h-[18px]" />
                <span className="font-label text-label-lg">
                  {busy ? 'กำลังบันทึก...' : 'ยืนยันลายเซ็นและส่งต่อ'}
                </span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Feedback Banner */}
      {(toast || error) && (
        <div className="max-w-[1360px] w-full mx-auto px-gutter-lg sm:px-page-margin pt-gutter-lg">
          {toast && (
            <div className="px-gutter-lg py-gutter-md rounded border border-light-success bg-light-success-container text-light-on-success-container font-body text-body-md">
              {toast}
            </div>
          )}
          {error && (
            <div className="px-gutter-lg py-gutter-md rounded border border-light-error bg-light-error-container text-light-on-error-container font-body text-body-md">
              {error}
            </div>
          )}
        </div>
      )}

      {/* 3-Column PDF Signing Studio */}
      <main className="flex-1 w-full max-w-[1360px] mx-auto px-gutter-lg sm:px-page-margin py-gutter-2xl grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
        {/* Left Column: Field Palette & Vault Picker */}
        <aside className="lg:col-span-3 flex flex-col gap-gutter-lg">
          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md">
            <header className="flex flex-col gap-gutter-xs border-b border-light-outline-variant pb-gutter-sm">
              <h2 className="font-title text-title-md text-light-on-surface">
                จุดวางลายเซ็นบน PDF
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                ลากกล่องบนเอกสารเพื่อย้ายตำแหน่ง หรือเปิดใช้วันที่ลงนาม
              </p>
            </header>

            <div className="flex flex-col gap-gutter-sm">
              <div className="w-full flex items-center justify-between gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-light-surface-container-low border border-light-primary text-light-primary">
                <span className="flex items-center gap-gutter-xs">
                  <GripVertical className="w-[18px] h-[18px]" />
                  <span className="font-label text-label-lg">
                    ลายเซ็น{currentStep?.role_name_th || ''}
                  </span>
                </span>
                <span className="font-label text-label-md">
                  {canSign ? 'พร้อมวาง' : 'อ่านอย่างเดียว'}
                </span>
              </div>

              <button
                type="button"
                disabled={!canSign}
                onClick={() => setShowDateStamp((v) => !v)}
                className="w-full flex items-center justify-between gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low disabled:opacity-40 transition-colors duration-state-change"
              >
                <span className="flex items-center gap-gutter-xs">
                  <Calendar className="w-[18px] h-[18px] text-light-on-surface-variant" />
                  <span className="font-label text-label-lg">วันที่ลงนามอัตโนมัติ</span>
                </span>
                <span className="font-label text-label-md text-light-primary">
                  {showDateStamp ? 'ซ่อน' : '+ เพิ่ม'}
                </span>
              </button>
            </div>
          </section>

          {pdfUrl && (
            <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-sm">
              <h3 className="font-title text-title-md text-light-on-surface">ไฟล์เอกสาร PDF</h3>
              <a
                href={pdfUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center px-gutter-md py-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-low text-light-primary hover:bg-light-surface-container font-label text-label-md"
              >
                เปิดดาวน์โหลด / พิมพ์ PDF
              </a>
            </section>
          )}
        </aside>

        {/* Center Column: Interactive PDF Viewer */}
        <section aria-label="ตัวอย่างเอกสาร PDF" className="lg:col-span-6">
          <PdfCanvasViewer
            pdfUrl={pdfUrl}
            docCode={document.doc_code}
            docTitle={document.title}
            signerRoleLabel={currentStep?.role_name_th || ROLE_LABELS[profile.role_code]}
            signerName={profile.full_name}
            signaturePreviewUrl={activeSignaturePreview}
            canSign={canSign}
            pageNumber={pageNumber}
            onPageChange={setPageNumber}
            sigBox={sigBox}
            onChangeSigBox={setSigBox}
            showDateStamp={showDateStamp}
            dateNormX={dateNormX}
            dateNormY={dateNormY}
            onMoveDateStamp={(x, y) => {
              setDateNormX(x);
              setDateNormY(y);
            }}
            annotations={annotations}
            onAddAnnotation={(ann) => setAnnotations((prev) => [...prev, ann])}
            onUpdateAnnotation={(id, patch) =>
              setAnnotations((prev) =>
                prev.map((a) => (a.id === id ? { ...a, ...patch } : a))
              )
            }
            onDeleteAnnotation={(id) =>
              setAnnotations((prev) => prev.filter((a) => a.id !== id))
            }
          />
        </section>

        {/* Right Column: Workflow Chain, Signature Input & Actions */}
        <aside className="lg:col-span-3 flex flex-col gap-gutter-lg">
          {/* Workflow Steps */}
          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md">
            <header className="flex flex-col gap-gutter-xs border-b border-light-outline-variant pb-gutter-sm">
              <h2 className="font-title text-title-md text-light-on-surface">
                ลำดับการเซ็น ({steps.length} ขั้นตอน)
              </h2>
              <span className="font-body text-body-sm text-light-on-surface-variant">
                {document.workflow_route?.name || document.document_type}
              </span>
            </header>

            <ol className="flex flex-col gap-gutter-sm">
              {steps.map((s) => {
                if (s.status === 'approved') {
                  return (
                    <li
                      key={s.id}
                      className="flex items-center justify-between gap-gutter-sm p-gutter-sm rounded bg-light-success-container/40 border border-light-outline-variant"
                    >
                      <span className="font-label text-label-md text-light-on-surface">
                        {s.step_order}. {s.role_name_th}
                      </span>
                      <CheckCircle2 className="w-4 h-4 text-light-success shrink-0" />
                    </li>
                  );
                }
                if (s.status === 'current') {
                  return (
                    <li
                      key={s.id}
                      className="flex items-center justify-between gap-gutter-sm p-gutter-sm rounded bg-light-warning-container border border-light-secondary"
                    >
                      <span className="font-label text-label-md text-light-on-warning-container">
                        {s.step_order}. {s.role_name_th} {canSign ? '(คุณ)' : ''}
                      </span>
                      <PenTool className="w-4 h-4 text-light-secondary shrink-0" />
                    </li>
                  );
                }
                if (s.status === 'returned') {
                  return (
                    <li
                      key={s.id}
                      className="flex items-center justify-between gap-gutter-sm p-gutter-sm rounded bg-light-error-container border border-light-error"
                    >
                      <span className="font-label text-label-md text-light-on-error-container">
                        {s.step_order}. {s.role_name_th} (ส่งกลับ)
                      </span>
                      <RotateCcw className="w-4 h-4 text-light-error shrink-0" />
                    </li>
                  );
                }
                return (
                  <li
                    key={s.id}
                    className="flex items-center justify-between gap-gutter-sm p-gutter-sm rounded bg-light-surface-container-low border border-light-outline-variant text-light-on-surface-variant"
                  >
                    <span className="font-label text-label-md">
                      {s.step_order}. {s.role_name_th}
                    </span>
                    <Clock className="w-4 h-4 shrink-0" />
                  </li>
                );
              })}
            </ol>
          </section>

          {/* Signature Pad / Upload / Vault */}
          {canSign && (
            <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md">
              <h2 className="font-title text-title-md text-light-on-surface border-b border-light-outline-variant pb-gutter-sm">
                ลายเซ็นของคุณ
              </h2>

              <div
                role="tablist"
                aria-label="เลือกรูปแบบลายเซ็น"
                className="grid grid-cols-3 gap-gutter-xs bg-light-surface-container-low p-gutter-xs rounded border border-light-outline-variant"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={sigMode === 'vault'}
                  onClick={() => setSigMode('vault')}
                  className={
                    sigMode === 'vault'
                      ? 'px-gutter-xs py-gutter-xs rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant font-label text-label-sm'
                      : 'px-gutter-xs py-gutter-xs rounded text-light-on-surface-variant font-label text-label-sm'
                  }
                >
                  จากคลัง
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={sigMode === 'draw'}
                  onClick={() => setSigMode('draw')}
                  className={
                    sigMode === 'draw'
                      ? 'px-gutter-xs py-gutter-xs rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant font-label text-label-sm'
                      : 'px-gutter-xs py-gutter-xs rounded text-light-on-surface-variant font-label text-label-sm'
                  }
                >
                  วาดใหม่
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={sigMode === 'upload'}
                  onClick={() => setSigMode('upload')}
                  className={
                    sigMode === 'upload'
                      ? 'px-gutter-xs py-gutter-xs rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant font-label text-label-sm'
                      : 'px-gutter-xs py-gutter-xs rounded text-light-on-surface-variant font-label text-label-sm'
                  }
                >
                  อัปโหลดรูป
                </button>
              </div>

              {sigMode === 'vault' && (
                <div className="flex flex-col gap-gutter-sm">
                  {vaultSignatures.length === 0 ? (
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      ยังไม่มีลายเซ็นในคลังส่วนตัว กรุณาเลือก &ldquo;วาดใหม่&rdquo; หรือ &ldquo;อัปโหลดรูป&rdquo;
                    </p>
                  ) : (
                    vaultSignatures.map((sig) => (
                      <button
                        key={sig.id}
                        type="button"
                        onClick={() => setSelectedVaultId(sig.id)}
                        className={`p-gutter-sm rounded border flex items-center justify-between gap-gutter-sm ${
                          selectedVaultId === sig.id
                            ? 'border-light-primary bg-light-surface-container-low'
                            : 'border-light-outline-variant bg-light-surface-container-lowest'
                        }`}
                      >
                        <span className="font-label text-label-md text-light-on-surface truncate">
                          {sig.label}
                        </span>
                        {sig.signedUrl && (
                          <Image
                            src={sig.signedUrl}
                            alt={sig.label}
                            width={64}
                            height={28}
                            unoptimized
                            className="h-7 w-auto object-contain shrink-0"
                          />
                        )}
                      </button>
                    ))
                  )}
                </div>
              )}

              {sigMode === 'draw' && (
                <SignatureCanvasPad
                  width={260}
                  height={120}
                  className="w-full h-[120px]"
                  onChangeDataUrl={setDrawnDataUrl}
                />
              )}

              {sigMode === 'upload' && (
                <label className="border border-dashed border-light-outline rounded bg-light-surface-container-low p-gutter-md min-h-[120px] flex flex-col items-center justify-center gap-gutter-xs text-center cursor-pointer hover:bg-light-surface-container">
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleUploadChange(f);
                    }}
                    className="sr-only"
                  />
                  {uploadedDataUrl ? (
                    <Image
                      src={uploadedDataUrl}
                      alt="ตัวอย่างลายเซ็นที่อัปโหลด"
                      width={160}
                      height={64}
                      unoptimized
                      className="max-h-16 w-auto object-contain"
                    />
                  ) : (
                    <ImagePlus className="w-6 h-6 text-light-primary" />
                  )}
                  <span className="font-label text-label-md text-light-on-surface">
                    {uploadedFileName || 'เลือกรูปลายเซ็น (.png, .jpg)'}
                  </span>
                </label>
              )}
            </section>
          )}

          {/* Document Actions */}
          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md">
            <h2 className="font-title text-title-md text-light-on-surface">ดำเนินการเอกสาร</h2>

            {canSign && (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleApproveAndForward}
                  className="w-full inline-flex items-center justify-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-60 transition-colors duration-state-change"
                >
                  <CheckCircle2 className="w-[18px] h-[18px]" />
                  <span className="font-label text-label-lg">
                    {busy ? 'กำลังบันทึก...' : 'เซ็นอนุมัติและส่งต่อ'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowRejectBox((v) => !v)}
                  className="w-full inline-flex items-center justify-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded bg-light-surface-container-lowest text-light-error border border-light-outline-variant hover:bg-light-error-container transition-colors duration-state-change"
                >
                  <RotateCcw className="w-[18px] h-[18px]" />
                  <span className="font-label text-label-lg">ส่งกลับแก้ไขพร้อมเหตุผล</span>
                </button>

                {showRejectBox && (
                  <div className="flex flex-col gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
                    <label
                      htmlFor="reject-reason"
                      className="font-label text-label-md text-light-on-surface"
                    >
                      ระบุเหตุผลที่ต้องแก้ไข
                    </label>
                    <textarea
                      id="reject-reason"
                      rows={3}
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      placeholder="กรอกรายละเอียดจุดที่ต้องการให้ผู้ส่งปรับปรุง..."
                      className="w-full p-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant font-body text-body-sm text-light-on-surface focus:border-light-error focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleConfirmReturn}
                      className="w-full inline-flex items-center justify-center px-gutter-md py-gutter-sm rounded bg-light-error text-light-on-error disabled:opacity-60"
                    >
                      <span className="font-label text-label-lg">ยืนยันส่งกลับแก้ไข</span>
                    </button>
                  </div>
                )}
              </>
            )}

            {(canEditMeta || canDeleteDoc) && (
              <div className="grid grid-cols-2 gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
                {canEditMeta && (
                  <button
                    type="button"
                    onClick={() => setEditOpen(true)}
                    className="inline-flex items-center justify-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded bg-light-surface-container-lowest text-light-primary border border-light-outline-variant hover:bg-light-surface-container-low"
                  >
                    <Edit3 className="w-4 h-4" />
                    <span className="font-label text-label-md">แก้ไขข้อมูล</span>
                  </button>
                )}
                {canDeleteDoc && (
                  <button
                    type="button"
                    onClick={() => setDeleteOpen(true)}
                    className="inline-flex items-center justify-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded bg-light-surface-container-lowest text-light-error border border-light-outline-variant hover:bg-light-error-container"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span className="font-label text-label-md">ลบเอกสาร</span>
                  </button>
                )}
              </div>
            )}
          </section>
        </aside>
      </main>

      <DocumentModals
        viewDoc={null}
        editDoc={editOpen ? document : null}
        deleteDoc={deleteOpen ? document : null}
        returnDoc={null}
        onCloseView={() => {}}
        onCloseEdit={() => setEditOpen(false)}
        onCloseDelete={() => setDeleteOpen(false)}
        onCloseReturn={() => {}}
        onSuccess={(msg) => {
          setToast(msg);
          if (deleteOpen) {
            router.push(dashboardPath);
          } else {
            router.refresh();
          }
        }}
      />
    </div>
  );
}
