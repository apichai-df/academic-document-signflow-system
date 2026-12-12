'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  Edit3,
  Eye,
  FileText,
  PenTool,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { useDebounce } from '@/hooks/useDebounce';
import { formatThaiDateShort } from '@/lib/roles';
import type { DocumentRecord, UserProfile, WorkflowRoute } from '@/types/database';
import { DocumentModals } from '@/components/DocumentModals';
import { Pagination } from '@/components/Pagination';

interface TeacherDashboardClientProps {
  profile: UserProfile;
  initialDocuments: DocumentRecord[];
  workflows: WorkflowRoute[];
}

export function TeacherDashboardClient({
  profile,
  initialDocuments,
  workflows,
}: TeacherDashboardClientProps) {
  const router = useRouter();
  const [statusFilter, setStatusFilter] = useState<'all' | 'returned' | 'pending' | 'completed'>('all');
  const [workflowFilter, setWorkflowFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [page, setPage] = useState(1);
  const pageSize = 8;

  const [viewDoc, setViewDoc] = useState<DocumentRecord | null>(null);
  const [editDoc, setEditDoc] = useState<DocumentRecord | null>(null);
  const [deleteDoc, setDeleteDoc] = useState<DocumentRecord | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const myDocs = useMemo(
    () => initialDocuments.filter((d) => d.owner_id === profile.id),
    [initialDocuments, profile.id]
  );

  const returnedDocs = useMemo(() => myDocs.filter((d) => d.status === 'returned'), [myDocs]);
  const pendingDocs = useMemo(() => myDocs.filter((d) => d.status === 'pending'), [myDocs]);
  const completedDocs = useMemo(() => myDocs.filter((d) => d.status === 'completed'), [myDocs]);
  const awaitingMyTurn = useMemo(
    () =>
      pendingDocs.filter(
        (d) => d.current_role_code === 'teacher' || d.current_role_code === 'parent'
      ),
    [pendingDocs]
  );

  const filteredDocs = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return myDocs.filter((d) => {
      if (statusFilter !== 'all' && d.status !== statusFilter) return false;
      if (workflowFilter !== 'all' && d.workflow_route_id !== workflowFilter) return false;
      if (
        q &&
        !d.doc_code.toLowerCase().includes(q) &&
        !d.title.toLowerCase().includes(q) &&
        !(d.student_name || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [myDocs, statusFilter, workflowFilter, debouncedSearch]);

  const paginatedDocs = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredDocs.slice(start, start + pageSize);
  }, [filteredDocs, page]);

  const priorityCount = returnedDocs.length + awaitingMyTurn.length;

  function handleSuccess(msg: string) {
    setToast(msg);
    router.refresh();
  }

  return (
    <>
      {/* Page Header & Academic Term */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-lg">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            ติดตามสถานะเอกสารของฉัน
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            อัปโหลดไฟล์ PDF เพื่อส่งเข้าสายงานอนุมัติที่แอดมินกำหนด ติดตามว่าเอกสารค้างอยู่ที่ขั้นตอนใด และแก้ไขรายการที่ถูกส่งกลับ
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-gutter-md">
          <span className="font-label text-label-md px-gutter-sm py-gutter-xs rounded-sm bg-light-surface-container-low text-light-on-surface-variant border border-light-outline-variant">
            สิทธิ์จากแอดมิน:{' '}
            {[
              profile.can_submit ? 'ส่งเอกสาร' : null,
              profile.can_read ? 'เปิดดู' : null,
              profile.can_update ? 'แก้ไข' : null,
              profile.can_delete ? 'ลบ' : null,
            ]
              .filter(Boolean)
              .join(' • ')}
          </span>
          <div className="flex items-center gap-gutter-sm text-light-on-surface-variant">
            <Calendar className="w-[18px] h-[18px]" />
            <span className="font-body text-body-sm tabular-nums">ภาคเรียนที่ 2 ปีการศึกษา 2569</span>
          </div>
        </div>
      </div>

      {toast && (
        <div className="px-gutter-lg py-gutter-md rounded border border-light-success bg-light-success-container text-light-on-success-container flex items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-sm">
            <CheckCircle2 className="w-5 h-5" />
            <span className="font-body text-body-md">{toast}</span>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="font-label text-label-md underline"
          >
            ปิด
          </button>
        </div>
      )}

      {/* 4-Column KPI Strip */}
      <section aria-label="สรุปสถานะเอกสารของฉัน" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-xl items-stretch">
        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-xl flex flex-col justify-between gap-gutter-sm">
          <header className="flex items-center justify-between gap-gutter-sm">
            <h2 className="font-label text-label-lg text-light-on-surface-variant">เอกสารที่ฉันส่งทั้งหมด</h2>
            <FileText className="w-5 h-5 text-light-primary" />
          </header>
          <div className="flex flex-col gap-gutter-xs">
            <p className="font-headline text-display-lg text-light-on-surface tabular-nums">
              {myDocs.length}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant">รายการในภาคเรียนที่ 2/2569</p>
          </div>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-xl flex flex-col justify-between gap-gutter-sm">
          <header className="flex items-center justify-between gap-gutter-sm">
            <h2 className="font-label text-label-lg text-light-on-surface-variant">ต้องแก้ไขและส่งใหม่</h2>
            <RotateCcw className="w-5 h-5 text-light-error" />
          </header>
          <div className="flex flex-col gap-gutter-xs">
            <p className="font-headline text-display-lg text-light-error tabular-nums">
              {returnedDocs.length}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant">ถูกส่งกลับจากผู้ตรวจสอบ</p>
          </div>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-xl flex flex-col justify-between gap-gutter-sm">
          <header className="flex items-center justify-between gap-gutter-sm">
            <h2 className="font-label text-label-lg text-light-on-surface-variant">กำลังรอผู้เซ็นตามขั้นตอน</h2>
            <Clock className="w-5 h-5 text-light-secondary" />
          </header>
          <div className="flex flex-col gap-gutter-xs">
            <p className="font-headline text-display-lg text-light-on-surface tabular-nums">
              {pendingDocs.length}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              รวมถึง {awaitingMyTurn.length} รายการที่รอคุณลงนาม
            </p>
          </div>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-xl flex flex-col justify-between gap-gutter-sm">
          <header className="flex items-center justify-between gap-gutter-sm">
            <h2 className="font-label text-label-lg text-light-on-surface-variant">อนุมัติครบถ้วนแล้ว</h2>
            <ShieldCheck className="w-5 h-5 text-light-success" />
          </header>
          <div className="flex flex-col gap-gutter-xs">
            <p className="font-headline text-display-lg text-light-on-surface tabular-nums">
              {completedDocs.length}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant">พร้อมดาวน์โหลดฉบับสมบูรณ์</p>
          </div>
        </article>
      </section>

      {/* Priority Action Queue */}
      {priorityCount > 0 && (
        <section aria-label="รายการที่ต้องดำเนินการของฉัน" className="flex flex-col gap-gutter-lg">
          <div className="flex flex-wrap items-center justify-between gap-gutter-md">
            <div className="flex items-center gap-gutter-sm">
              <h2 className="font-headline text-headline-md text-light-on-surface">
                รายการที่ต้องดำเนินการของฉัน
              </h2>
              <span className="inline-flex items-center justify-center min-w-[24px] h-6 px-gutter-sm rounded-full bg-light-surface-container text-light-on-surface border border-light-outline-variant font-label text-label-md tabular-nums">
                {priorityCount}
              </span>
            </div>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              เอกสารที่ถูกส่งกลับแก้ไข และเอกสารที่ถึงคิวของคุณลงนาม
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-xl items-stretch">
            {returnedDocs.slice(0, 2).map((doc) => (
              <article
                key={doc.id}
                className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-xl flex flex-col justify-between gap-gutter-lg"
              >
                <header className="flex flex-col gap-gutter-sm">
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                      {doc.doc_code}
                    </span>
                    <span className="font-label text-label-md px-gutter-sm py-gutter-xs rounded-sm bg-light-error-container text-light-on-error-container">
                      ส่งกลับแก้ไข (ขั้นตอนที่ {doc.current_step_order}/{doc.total_steps})
                    </span>
                  </div>
                  <h3 className="font-title text-title-md text-light-on-surface">{doc.title}</h3>
                  {doc.return_reason && (
                    <div className="bg-light-error-container text-light-on-error-container border border-light-outline-variant rounded p-gutter-md flex items-start gap-gutter-sm">
                      <RotateCcw className="w-[18px] h-[18px] shrink-0 mt-0.5" />
                      <p className="font-body text-body-sm">
                        {doc.returned_by_name || 'ผู้ตรวจสอบ'}: &ldquo;{doc.return_reason}&rdquo;
                      </p>
                    </div>
                  )}
                </header>
                <footer className="flex items-center justify-between gap-gutter-sm pt-gutter-md border-t border-light-outline-variant">
                  <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                    ส่งกลับเมื่อ {formatThaiDateShort(doc.returned_at || doc.updated_at)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setEditDoc(doc)}
                    className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-state-change"
                  >
                    <Upload className="w-[18px] h-[18px]" />
                    <span className="font-label text-label-lg">ดูรายละเอียดและอัปโหลดแก้ไข</span>
                  </button>
                </footer>
              </article>
            ))}

            {awaitingMyTurn.slice(0, 2).map((doc) => (
              <article
                key={doc.id}
                className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-xl flex flex-col justify-between gap-gutter-lg"
              >
                <header className="flex flex-col gap-gutter-sm">
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                      {doc.doc_code}
                    </span>
                    <span className="font-label text-label-md px-gutter-sm py-gutter-xs rounded-sm bg-light-warning-container text-light-on-warning-container">
                      รอคุณลงนาม (ขั้นตอนที่ {doc.current_step_order}/{doc.total_steps})
                    </span>
                  </div>
                  <h3 className="font-title text-title-md text-light-on-surface">{doc.title}</h3>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    {doc.workflow_route?.name || doc.document_type} • ถึงลำดับของครูผู้สอนเพื่อลากวางลายเซ็นและส่งต่อ
                  </p>
                </header>
                <footer className="flex items-center justify-between gap-gutter-sm pt-gutter-md border-t border-light-outline-variant">
                  <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                    ครบกำหนด {formatThaiDateShort(doc.due_date || doc.updated_at)}
                  </span>
                  <Link
                    href={`/documents/${doc.id}/sign`}
                    className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-state-change"
                  >
                    <PenTool className="w-[18px] h-[18px]" />
                    <span className="font-label text-label-lg">เปิดตรวจและวางลายเซ็น</span>
                  </Link>
                </footer>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Full Document Tracking Table */}
      <section aria-label="เอกสารที่ฉันยื่นเรื่องทั้งหมด" className="flex flex-col gap-gutter-lg">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-gutter-md">
          <div
            role="tablist"
            aria-label="กรองตามสถานะเอกสาร"
            className="flex flex-wrap items-center gap-gutter-xs bg-light-surface-container-low p-gutter-xs rounded border border-light-outline-variant"
          >
            {[
              { id: 'all', label: `ทั้งหมด (${myDocs.length})` },
              { id: 'returned', label: `ต้องแก้ไข (${returnedDocs.length})` },
              { id: 'pending', label: `กำลังรอเซ็น (${pendingDocs.length})` },
              { id: 'completed', label: `อนุมัติครบถ้วน (${completedDocs.length})` },
            ].map((tab) => {
              const active = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setStatusFilter(tab.id as typeof statusFilter);
                    setPage(1);
                  }}
                  className={
                    active
                      ? 'px-gutter-md py-gutter-xs rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant font-label text-label-lg'
                      : 'px-gutter-md py-gutter-xs rounded text-light-on-surface-variant hover:text-light-on-surface font-label text-label-lg transition-colors duration-state-change'
                  }
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-gutter-sm">
            <div className="relative">
              <Search className="w-[18px] h-[18px] text-light-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="ค้นหารหัส หรือชื่อเอกสาร..."
                className="w-full sm:w-72 pl-9 pr-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant font-body text-body-sm text-light-on-surface focus:border-light-primary focus:outline-none"
              />
            </div>

            <select
              value={workflowFilter}
              onChange={(e) => {
                setWorkflowFilter(e.target.value);
                setPage(1);
              }}
              className="px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant font-body text-body-sm text-light-on-surface focus:border-light-primary focus:outline-none"
            >
              <option value="all">ทุกสายงาน Workflow</option>
              {workflows.map((wf) => (
                <option key={wf.id} value={wf.id}>
                  {wf.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                <tr>
                  <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                    รหัสเอกสาร
                  </th>
                  <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant">
                    ชื่อเอกสารวิชาการและรายละเอียด
                  </th>
                  <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant">
                    ความคืบหน้าสายงานอนุมัติ
                  </th>
                  <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                    สถานะล่าสุด
                  </th>
                  <th className="px-gutter-lg py-gutter-md text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                    การดำเนินการ
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {paginatedDocs.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-gutter-lg py-gutter-2xl text-center font-body text-body-md text-light-on-surface-variant"
                    >
                      ไม่พบรายการเอกสารตามเงื่อนไขที่เลือก
                    </td>
                  </tr>
                ) : (
                  paginatedDocs.map((doc) => {
                    const steps = [...(doc.document_steps || [])].sort(
                      (a, b) => a.step_order - b.step_order
                    );
                    return (
                      <tr
                        key={doc.id}
                        className="hover:bg-light-surface-container-low transition-colors duration-state-change"
                      >
                        <td className="px-gutter-lg py-gutter-md whitespace-nowrap align-top">
                          <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                            {doc.doc_code}
                          </span>
                        </td>
                        <td className="px-gutter-lg py-gutter-md align-top">
                          <div className="flex flex-col gap-gutter-xs">
                            <span className="font-label text-label-lg text-light-on-surface">
                              {doc.title}
                            </span>
                            <span className="font-body text-body-sm text-light-on-surface-variant">
                              {doc.workflow_route?.name || doc.document_type} •{' '}
                              {formatThaiDateShort(doc.created_at)}
                            </span>
                          </div>
                        </td>
                        <td className="px-gutter-lg py-gutter-md align-top">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {steps.map((s) => (
                              <span
                                key={s.id}
                                title={`${s.step_order}. ${s.role_name_th}`}
                                className={
                                  s.status === 'approved'
                                    ? 'w-6 h-6 rounded-full bg-light-success-container text-light-on-success-container inline-flex items-center justify-center font-mono text-label-sm'
                                    : s.status === 'returned'
                                      ? 'w-6 h-6 rounded-full bg-light-error-container text-light-on-error-container inline-flex items-center justify-center font-mono text-label-sm'
                                      : s.status === 'current'
                                        ? 'w-6 h-6 rounded-full bg-light-warning-container text-light-on-warning-container border border-light-secondary inline-flex items-center justify-center font-mono text-label-sm'
                                        : 'w-6 h-6 rounded-full bg-light-surface-container text-light-on-surface-variant inline-flex items-center justify-center font-mono text-label-sm'
                                }
                              >
                                {s.step_order}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="px-gutter-lg py-gutter-md whitespace-nowrap align-top">
                          {doc.status === 'completed' ? (
                            <span className="font-label text-label-md px-gutter-sm py-gutter-xs rounded-sm bg-light-success-container text-light-on-success-container">
                              อนุมัติครบถ้วน
                            </span>
                          ) : doc.status === 'returned' ? (
                            <span className="font-label text-label-md px-gutter-sm py-gutter-xs rounded-sm bg-light-error-container text-light-on-error-container">
                              ส่งกลับแก้ไข
                            </span>
                          ) : (
                            <span className="font-label text-label-md px-gutter-sm py-gutter-xs rounded-sm bg-light-warning-container text-light-on-warning-container">
                              รอขั้นที่ {doc.current_step_order}/{doc.total_steps}
                            </span>
                          )}
                        </td>
                        <td className="px-gutter-lg py-gutter-md text-right whitespace-nowrap align-top">
                          <div className="inline-flex items-center justify-end gap-gutter-xs">
                            <button
                              type="button"
                              onClick={() => setViewDoc(doc)}
                              className="inline-flex items-center gap-1 px-gutter-sm py-gutter-xs rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low"
                            >
                              <Eye className="w-4 h-4" />
                              <span className="font-label text-label-md">เปิดดู</span>
                            </button>
                            <Link
                              href={`/documents/${doc.id}/sign`}
                              className="inline-flex items-center gap-1 px-gutter-sm py-gutter-xs rounded bg-light-surface-container-lowest text-light-primary border border-light-primary hover:bg-light-surface-container-low"
                            >
                              <PenTool className="w-4 h-4" />
                              <span className="font-label text-label-md">PDF</span>
                            </Link>
                            {profile.can_update && doc.status !== 'completed' && (
                              <button
                                type="button"
                                onClick={() => setEditDoc(doc)}
                                className="inline-flex items-center gap-1 px-gutter-sm py-gutter-xs rounded bg-light-surface-container-lowest text-light-primary border border-light-outline-variant hover:bg-light-surface-container-low"
                              >
                                <Edit3 className="w-4 h-4" />
                                <span className="font-label text-label-md">แก้ไข</span>
                              </button>
                            )}
                            {profile.can_delete && (
                              <button
                                type="button"
                                onClick={() => setDeleteDoc(doc)}
                                className="inline-flex items-center gap-1 px-gutter-sm py-gutter-xs rounded bg-light-surface-container-lowest text-light-error border border-light-outline-variant hover:bg-light-error-container"
                              >
                                <Trash2 className="w-4 h-4" />
                                <span className="font-label text-label-md">ลบ</span>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          <Pagination
            page={page}
            pageSize={pageSize}
            total={filteredDocs.length}
            onPageChange={setPage}
          />
        </div>
      </section>

      <DocumentModals
        viewDoc={viewDoc}
        editDoc={editDoc}
        deleteDoc={deleteDoc}
        returnDoc={null}
        onCloseView={() => setViewDoc(null)}
        onCloseEdit={() => setEditDoc(null)}
        onCloseDelete={() => setDeleteDoc(null)}
        onCloseReturn={() => {}}
        onSuccess={handleSuccess}
      />
    </>
  );
}
