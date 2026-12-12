'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, FileText, Upload, X } from 'lucide-react';
import type { WorkflowRoute } from '@/types/database';

interface NewDocumentModalProps {
  open: boolean;
  onClose: () => void;
  workflows: WorkflowRoute[];
  defaultDepartment?: string;
  defaultClassroom?: string;
  onCreated?: (docId: string) => void;
}

export function NewDocumentModal({
  open,
  onClose,
  workflows,
  defaultDepartment = 'งานการศึกษาพิเศษ ระดับปฐมวัย',
  defaultClassroom = 'ห้องเรียน 1/2',
  onCreated,
}: NewDocumentModalProps) {
  const router = useRouter();
  const [title, setTitle] = useState('');
  const [studentName, setStudentName] = useState('');
  const [department, setDepartment] = useState(defaultDepartment);
  const [classroom, setClassroom] = useState(defaultClassroom);
  const [workflowId, setWorkflowId] = useState(workflows[0]?.id ?? '');
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const activeWorkflowId = workflowId || workflows[0]?.id || '';

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!title.trim()) {
      setError('กรุณาระบุชื่อเอกสารวิชาการ');
      return;
    }
    if (!activeWorkflowId) {
      setError('กรุณาเลือกเส้นทางอนุมัติ (Workflow)');
      return;
    }
    if (!file) {
      setError('กรุณาเลือกไฟล์ PDF ที่ต้องการส่งเข้าสายงานอนุมัติ');
      return;
    }
    if (file.type !== 'application/pdf') {
      setError('รองรับเฉพาะไฟล์นามสกุล .pdf เท่านั้น');
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      setError('ไฟล์ PDF ต้องมีขนาดไม่เกิน 20 MB');
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('title', title.trim());
      formData.append('student_name', studentName.trim());
      formData.append('department', department.trim());
      formData.append('classroom', classroom.trim());
      formData.append('workflow_route_id', activeWorkflowId);
      formData.append('file', file);

      const res = await fetch('/api/documents', {
        method: 'POST',
        body: formData,
      });

      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload.error || 'ไม่สามารถส่งเอกสารได้');
      }

      setTitle('');
      setStudentName('');
      setFile(null);
      onClose();
      if (onCreated) {
        onCreated(payload.document.id);
      } else {
        router.push(`/documents/${payload.document.id}/sign`);
        router.refresh();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการอัปโหลด');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-gutter-lg bg-light-inverse-surface/60">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="new-doc-title"
        className="w-full max-w-lg bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-2xl flex flex-col gap-gutter-lg max-h-[92vh] overflow-y-auto"
      >
        <header className="flex items-start justify-between gap-gutter-md pb-gutter-md border-b border-light-outline-variant">
          <div className="flex flex-col gap-gutter-xs">
            <h3 id="new-doc-title" className="font-headline text-headline-md text-light-on-surface">
              ส่งเอกสารวิชาการใหม่เข้าสู่ระบบ
            </h3>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              เลือกสายงาน Workflow ที่แอดมินกำหนดไว้ล่วงหน้า และแนบไฟล์ PDF
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="inline-flex items-center justify-center w-9 h-9 rounded bg-light-surface-container-lowest text-light-on-surface-variant border border-light-outline-variant hover:bg-light-surface-container-low"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        {error && (
          <div className="px-gutter-md py-gutter-sm rounded border border-light-error bg-light-error-container text-light-on-error-container font-body text-body-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="input-doc-title" className="font-label text-label-lg text-light-on-surface">
              ชื่อเอกสารวิชาการ *
            </label>
            <input
              id="input-doc-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="เช่น แผนการจัดการศึกษาเฉพาะบุคคล (IEP) ด.ช...."
              className="px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="input-student-name" className="font-label text-label-md text-light-on-surface">
                ชื่อนักเรียน (ถ้ามี)
              </label>
              <input
                id="input-student-name"
                type="text"
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                placeholder="เช่น ด.ช.ธนกฤต วงศ์คำ"
                className="px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant font-body text-body-sm text-light-on-surface focus:border-light-primary focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="input-classroom" className="font-label text-label-md text-light-on-surface">
                ห้องเรียน / หน่วยบริการ
              </label>
              <input
                id="input-classroom"
                type="text"
                value={classroom}
                onChange={(e) => setClassroom(e.target.value)}
                className="px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant font-body text-body-sm text-light-on-surface focus:border-light-primary focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="input-department" className="font-label text-label-md text-light-on-surface">
              กลุ่มงาน / ระดับชั้น
            </label>
            <select
              id="input-department"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant font-body text-body-sm text-light-on-surface focus:border-light-primary focus:outline-none"
            >
              <option value="งานการศึกษาพิเศษ ระดับปฐมวัย">งานการศึกษาพิเศษ ระดับปฐมวัย</option>
              <option value="งานการศึกษาพิเศษ ระดับประถม">งานการศึกษาพิเศษ ระดับประถม</option>
              <option value="งานกิจกรรมบำบัดและฟื้นฟู">งานกิจกรรมบำบัดและฟื้นฟู</option>
              <option value="หน่วยบริการอำเภอแม่ทา">หน่วยบริการอำเภอแม่ทา</option>
              <option value="กลุ่มบริหารงานวิชาการ">กลุ่มบริหารงานวิชาการ</option>
            </select>
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="select-admin-workflow" className="font-label text-label-lg text-light-on-surface">
              สายงานการลงนาม (กำหนดโดยแอดมิน) *
            </label>
            <select
              id="select-admin-workflow"
              value={activeWorkflowId}
              onChange={(e) => setWorkflowId(e.target.value)}
              className="px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant font-body text-body-sm text-light-on-surface focus:border-light-primary focus:outline-none"
            >
              {workflows.map((wf) => (
                <option key={wf.id} value={wf.id}>
                  {wf.name} ({wf.steps.map((s) => s.role_name_th).join(' → ')})
                </option>
              ))}
            </select>
          </div>

          <label
            htmlFor="new-doc-pdf-input"
            className="border border-dashed border-light-outline rounded p-gutter-xl bg-light-surface-container-low flex flex-col items-center justify-center gap-gutter-xs text-center cursor-pointer hover:border-light-primary transition-colors duration-state-change"
          >
            <input
              id="new-doc-pdf-input"
              type="file"
              accept="application/pdf"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="sr-only"
            />
            {file ? (
              <>
                <FileText className="w-7 h-7 text-light-primary" />
                <span className="font-label text-label-lg text-light-on-surface">{file.name}</span>
                <span className="font-body text-body-sm text-light-on-surface-variant">
                  ขนาด {(file.size / 1024 / 1024).toFixed(2)} MB • คลิกเพื่อเปลี่ยนไฟล์
                </span>
              </>
            ) : (
              <>
                <Upload className="w-7 h-7 text-light-primary" />
                <span className="font-label text-label-lg text-light-on-surface">
                  เลือกไฟล์ PDF จากเครื่องของคุณ
                </span>
                <span className="font-body text-body-sm text-light-on-surface-variant">
                  รองรับเฉพาะไฟล์ .pdf ขนาดไม่เกิน 20 MB
                </span>
              </>
            )}
          </label>

          <footer className="flex items-center justify-end gap-gutter-sm pt-gutter-md border-t border-light-outline-variant">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center justify-center px-gutter-lg py-gutter-sm rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low"
            >
              <span className="font-label text-label-lg">ยกเลิก</span>
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-60 transition-colors duration-state-change"
            >
              <span className="font-label text-label-lg">
                {submitting ? 'กำลังอัปโหลด...' : 'ถัดไป: กำหนดจุดวางลายเซ็นบน PDF'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </footer>
        </form>
      </div>
    </div>
  );
}
