'use client';

import Link from 'next/link';
import { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  FileText,
  RotateCcw,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { formatThaiDateTime } from '@/lib/roles';
import type { DocumentRecord } from '@/types/database';

interface DocumentModalsProps {
  viewDoc: DocumentRecord | null;
  editDoc: DocumentRecord | null;
  deleteDoc: DocumentRecord | null;
  returnDoc: DocumentRecord | null;
  onCloseView: () => void;
  onCloseEdit: () => void;
  onCloseDelete: () => void;
  onCloseReturn: () => void;
  onSuccess: (message: string) => void;
}

export function DocumentModals({
  viewDoc,
  editDoc,
  deleteDoc,
  returnDoc,
  onCloseView,
  onCloseEdit,
  onCloseDelete,
  onCloseReturn,
  onSuccess,
}: DocumentModalsProps) {
  const [editTitle, setEditTitle] = useState<string | null>(null);
  const [editDepartment, setEditDepartment] = useState<string | null>(null);
  const [editFile, setEditFile] = useState<File | null>(null);
  const [returnReason, setReturnReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Sync local inputs when modal opens while still allowing full clearing
  const activeEditTitle = editTitle ?? editDoc?.title ?? '';
  const activeEditDept = editDepartment ?? editDoc?.department ?? '';

  function handleCloseEdit() {
    setError(null);
    setEditTitle(null);
    setEditDepartment(null);
    setEditFile(null);
    onCloseEdit();
  }

  function handleCloseDelete() {
    setError(null);
    onCloseDelete();
  }

  function handleCloseReturn() {
    setError(null);
    setReturnReason('');
    onCloseReturn();
  }

  async function handleSaveEdit() {
    if (!editDoc) return;
    if (!activeEditTitle.trim()) {
      setError('กรุณาระบุชื่อเอกสารวิชาการ');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append('title', activeEditTitle.trim());
      formData.append('department', activeEditDept.trim());
      if (editDoc.status === 'returned') {
        formData.append('resubmit', 'true');
      }
      if (editFile) {
        formData.append('file', editFile);
      }

      const res = await fetch(`/api/documents/${editDoc.id}`, {
        method: 'PATCH',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'ไม่สามารถบันทึกการแก้ไขได้');
      setEditTitle(null);
      setEditDepartment(null);
      setEditFile(null);
      onCloseEdit();
      onSuccess(
        editDoc.status === 'returned'
          ? `ส่งเอกสาร ${editDoc.doc_code} ฉบับแก้ไขเข้าคิวใหม่เรียบร้อยแล้ว`
          : `บันทึกการแก้ไขเอกสาร ${editDoc.doc_code} เรียบร้อยแล้ว`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาด');
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteDoc) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/documents/${deleteDoc.id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'ไม่สามารถลบเอกสารได้');
      onCloseDelete();
      onSuccess(`ลบเอกสาร ${deleteDoc.doc_code} ออกจากระบบเรียบร้อยแล้ว`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาด');
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmReturn() {
    if (!returnDoc) return;
    if (!returnReason.trim()) {
      setError('กรุณาระบุเหตุผลที่ต้องแก้ไข');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/documents/${returnDoc.id}/sign`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'return',
          reason: returnReason.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'ไม่สามารถส่งกลับแก้ไขได้');
      setReturnReason('');
      onCloseReturn();
      onSuccess(`ส่งกลับเอกสาร ${returnDoc.doc_code} ให้เจ้าของเอกสารแก้ไขแล้ว`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาด');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {/* View Modal */}
      {viewDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-gutter-lg bg-light-inverse-surface/60">
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-lg bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-2xl flex flex-col gap-gutter-lg max-h-[90vh] overflow-y-auto"
          >
            <header className="flex items-start justify-between gap-gutter-md pb-gutter-md border-b border-light-outline-variant">
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-mono text-mono-sm text-light-on-surface-variant">
                  {viewDoc.doc_code}
                </span>
                <h3 className="font-headline text-headline-md text-light-on-surface">
                  รายละเอียดเอกสารวิชาการ
                </h3>
              </div>
              <button
                type="button"
                onClick={onCloseView}
                aria-label="ปิดหน้าต่าง"
                className="inline-flex items-center justify-center w-9 h-9 rounded bg-light-surface-container-lowest text-light-on-surface-variant border border-light-outline-variant hover:bg-light-surface-container-low"
              >
                <X className="w-5 h-5" />
              </button>
            </header>

            <div className="flex flex-col gap-gutter-md">
              <div className="bg-light-surface-container-low border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-xs">
                <span className="font-title text-title-md text-light-on-surface">
                  {viewDoc.title}
                </span>
                <span className="font-body text-body-sm text-light-on-surface-variant">
                  {viewDoc.workflow_route?.name || viewDoc.document_type} • ขั้นตอนปัจจุบัน{' '}
                  {viewDoc.current_step_order}/{viewDoc.total_steps}
                </span>
                {viewDoc.owner && (
                  <span className="font-body text-body-sm text-light-on-surface-variant">
                    ผู้ยื่น: {viewDoc.owner.full_name} • {viewDoc.department}
                  </span>
                )}
              </div>

              {viewDoc.status === 'returned' && viewDoc.return_reason && (
                <div className="bg-light-error-container text-light-on-error-container border border-light-outline-variant rounded p-gutter-md flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md">
                    เหตุผลที่ส่งกลับ ({viewDoc.returned_by_name || 'ผู้ตรวจสอบ'})
                  </span>
                  <p className="font-body text-body-sm">{viewDoc.return_reason}</p>
                </div>
              )}

              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface-variant">
                  ลำดับการลงนาม
                </span>
                {[...(viewDoc.document_steps || [])]
                  .sort((a, b) => a.step_order - b.step_order)
                  .map((step) => (
                    <div
                      key={step.id}
                      className="flex items-center justify-between gap-gutter-sm px-gutter-md py-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-lowest"
                    >
                      <div className="flex items-center gap-gutter-sm">
                        <span className="font-mono text-mono-sm text-light-on-surface-variant">
                          {step.step_order}.
                        </span>
                        <span className="font-label text-label-md text-light-on-surface">
                          {step.role_name_th}
                        </span>
                      </div>
                      {step.status === 'approved' ? (
                        <span className="inline-flex items-center gap-1 font-label text-label-sm text-light-success">
                          <CheckCircle2 className="w-4 h-4" />
                          {step.actor_name || 'ลงนามแล้ว'} ({formatThaiDateTime(step.acted_at)})
                        </span>
                      ) : step.status === 'returned' ? (
                        <span className="inline-flex items-center gap-1 font-label text-label-sm text-light-error">
                          <RotateCcw className="w-4 h-4" /> ส่งกลับแก้ไข
                        </span>
                      ) : step.status === 'current' ? (
                        <span className="inline-flex items-center gap-1 font-label text-label-sm text-light-secondary">
                          <Clock className="w-4 h-4" /> รอดำเนินการ
                        </span>
                      ) : (
                        <span className="font-label text-label-sm text-light-on-surface-variant">
                          รอลำดับ
                        </span>
                      )}
                    </div>
                  ))}
              </div>
            </div>

            <footer className="flex items-center justify-end gap-gutter-sm pt-gutter-md border-t border-light-outline-variant">
              <button
                type="button"
                onClick={onCloseView}
                className="px-gutter-lg py-gutter-sm rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low"
              >
                <span className="font-label text-label-lg">ปิดหน้าต่าง</span>
              </button>
              <Link
                href={`/documents/${viewDoc.id}/sign`}
                className="inline-flex items-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container"
              >
                <FileText className="w-[18px] h-[18px]" />
                <span className="font-label text-label-lg">เปิดไฟล์ PDF เต็มจอ</span>
              </Link>
            </footer>
          </div>
        </div>
      )}

      {/* Edit / Re-upload Revision Modal */}
      {editDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-gutter-lg bg-light-inverse-surface/60">
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-lg bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-2xl flex flex-col gap-gutter-lg"
          >
            <header className="flex items-start justify-between gap-gutter-md pb-gutter-md border-b border-light-outline-variant">
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-mono text-mono-sm text-light-on-surface-variant">
                  {editDoc.doc_code}
                </span>
                <h3 className="font-headline text-headline-md text-light-on-surface">
                  {editDoc.status === 'returned'
                    ? 'แก้ไขและอัปโหลดไฟล์ PDF ฉบับปรับปรุง'
                    : 'แก้ไขข้อมูลและไฟล์เอกสาร'}
                </h3>
              </div>
              <button
                type="button"
                onClick={handleCloseEdit}
                aria-label="ปิดหน้าต่าง"
                className="inline-flex items-center justify-center w-9 h-9 rounded bg-light-surface-container-lowest text-light-on-surface-variant border border-light-outline-variant hover:bg-light-surface-container-low"
              >
                <X className="w-5 h-5" />
              </button>
            </header>

            {editDoc.status === 'returned' && editDoc.return_reason && (
              <div className="bg-light-error-container text-light-on-error-container border border-light-outline-variant rounded p-gutter-md font-body text-body-sm">
                <strong>เหตุผลที่ส่งกลับ:</strong> {editDoc.return_reason}
              </div>
            )}

            {error && (
              <div className="bg-light-error-container text-light-on-error-container rounded p-gutter-sm font-body text-body-sm">
                {error}
              </div>
            )}

            <div className="flex flex-col gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <label className="font-label text-label-lg text-light-on-surface">
                  ชื่อเอกสารวิชาการ
                </label>
                <input
                  type="text"
                  value={activeEditTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
                />
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <label className="font-label text-label-lg text-light-on-surface">
                  กลุ่มงาน / ระดับชั้น
                </label>
                <input
                  type="text"
                  value={activeEditDept}
                  onChange={(e) => setEditDepartment(e.target.value)}
                  className="px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
                />
              </div>

              <label className="border border-dashed border-light-outline rounded p-gutter-lg bg-light-surface-container-low flex items-center justify-between gap-gutter-md cursor-pointer hover:border-light-primary">
                <input
                  type="file"
                  accept="application/pdf"
                  onChange={(e) => setEditFile(e.target.files?.[0] ?? null)}
                  className="sr-only"
                />
                <div className="flex items-center gap-gutter-sm">
                  <Upload className="w-5 h-5 text-light-primary shrink-0" />
                  <span className="font-body text-body-sm text-light-on-surface">
                    {editFile
                      ? editFile.name
                      : 'อัปโหลดไฟล์ PDF ฉบับใหม่แทนที่ไฟล์เดิม (ถ้ามี)'}
                  </span>
                </div>
                <span className="font-label text-label-md text-light-primary shrink-0">
                  เลือกไฟล์
                </span>
              </label>
            </div>

            <footer className="flex items-center justify-end gap-gutter-sm pt-gutter-md border-t border-light-outline-variant">
              <button
                type="button"
                onClick={handleCloseEdit}
                className="px-gutter-lg py-gutter-sm rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low"
              >
                <span className="font-label text-label-lg">ยกเลิก</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleSaveEdit}
                className="inline-flex items-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-60"
              >
                <Save className="w-[18px] h-[18px]" />
                <span className="font-label text-label-lg">
                  {busy
                    ? 'กำลังบันทึก...'
                    : editDoc.status === 'returned'
                      ? 'บันทึกและส่งเข้าคิวใหม่'
                      : 'บันทึกการแก้ไข'}
                </span>
              </button>
            </footer>
          </div>
        </div>
      )}

      {/* Delete Modal */}
      {deleteDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-gutter-lg bg-light-inverse-surface/60">
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-md bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-2xl flex flex-col gap-gutter-lg"
          >
            <header className="flex items-start justify-between gap-gutter-md">
              <div className="flex items-center gap-gutter-sm text-light-error">
                <Trash2 className="w-6 h-6" />
                <h3 className="font-headline text-headline-md text-light-on-surface">
                  ยืนยันการลบเอกสาร
                </h3>
              </div>
              <button
                type="button"
                onClick={handleCloseDelete}
                aria-label="ปิดหน้าต่าง"
                className="inline-flex items-center justify-center w-9 h-9 rounded bg-light-surface-container-lowest text-light-on-surface-variant border border-light-outline-variant hover:bg-light-surface-container-low"
              >
                <X className="w-5 h-5" />
              </button>
            </header>
            <p className="font-body text-body-md text-light-on-surface-variant">
              คุณต้องการลบเอกสาร <span className="font-mono">{deleteDoc.doc_code}</span> ({deleteDoc.title}) ออกจากระบบใช่หรือไม่? การลบไม่สามารถกู้คืนได้
            </p>
            {error && (
              <div className="bg-light-error-container text-light-on-error-container rounded p-gutter-sm font-body text-body-sm">
                {error}
              </div>
            )}
            <footer className="flex items-center justify-end gap-gutter-sm pt-gutter-md border-t border-light-outline-variant">
              <button
                type="button"
                onClick={handleCloseDelete}
                className="px-gutter-lg py-gutter-sm rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low"
              >
                <span className="font-label text-label-lg">ยกเลิก</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleConfirmDelete}
                className="inline-flex items-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded bg-light-error text-light-on-error disabled:opacity-60"
              >
                <Trash2 className="w-[18px] h-[18px]" />
                <span className="font-label text-label-lg">
                  {busy ? 'กำลังลบ...' : 'ยืนยันการลบเอกสาร'}
                </span>
              </button>
            </footer>
          </div>
        </div>
      )}

      {/* Return with Reason Modal */}
      {returnDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-gutter-lg bg-light-inverse-surface/60">
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-lg bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-2xl flex flex-col gap-gutter-lg"
          >
            <header className="flex items-start justify-between gap-gutter-md pb-gutter-md border-b border-light-outline-variant">
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-mono text-mono-sm text-light-on-surface-variant">
                  {returnDoc.doc_code}
                </span>
                <h3 className="font-headline text-headline-md text-light-on-surface">
                  ส่งกลับให้เจ้าของเอกสารแก้ไข
                </h3>
              </div>
              <button
                type="button"
                onClick={handleCloseReturn}
                aria-label="ปิดหน้าต่าง"
                className="inline-flex items-center justify-center w-9 h-9 rounded bg-light-surface-container-lowest text-light-on-surface-variant border border-light-outline-variant hover:bg-light-surface-container-low"
              >
                <X className="w-5 h-5" />
              </button>
            </header>
            {error && (
              <div className="bg-light-error-container text-light-on-error-container rounded p-gutter-sm font-body text-body-sm">
                {error}
              </div>
            )}
            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor="modal-return-reason"
                className="font-label text-label-lg text-light-on-surface"
              >
                ระบุเหตุผลหรือจุดที่ต้องปรับปรุง
              </label>
              <textarea
                id="modal-return-reason"
                rows={3}
                value={returnReason}
                onChange={(e) => setReturnReason(e.target.value)}
                placeholder="เช่น กรุณาเพิ่มข้อมูลการประเมินทักษะด้านการสื่อสารในหน้า 2..."
                className="w-full p-gutter-md rounded bg-light-surface-container-lowest border border-light-outline-variant font-body text-body-md text-light-on-surface focus:border-light-error focus:outline-none"
              />
            </div>
            <footer className="flex items-center justify-end gap-gutter-sm pt-gutter-md border-t border-light-outline-variant">
              <button
                type="button"
                onClick={handleCloseReturn}
                className="px-gutter-lg py-gutter-sm rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low"
              >
                <span className="font-label text-label-lg">ยกเลิก</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleConfirmReturn}
                className="px-gutter-lg py-gutter-sm rounded bg-light-error text-light-on-error disabled:opacity-60"
              >
                <span className="font-label text-label-lg">
                  {busy ? 'กำลังส่งกลับ...' : 'ยืนยันส่งกลับแก้ไข'}
                </span>
              </button>
            </footer>
          </div>
        </div>
      )}
    </>
  );
}
