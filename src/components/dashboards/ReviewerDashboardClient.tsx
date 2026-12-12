'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CheckSquare,
  Clock,
  Eye,
  PenTool,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { useDebounce } from '@/hooks/useDebounce';
import { formatThaiDateTime } from '@/lib/roles';
import type { DocumentRecord, RoleCode, UserProfile } from '@/types/database';
import { DocumentModals } from '@/components/DocumentModals';
import { Pagination } from '@/components/Pagination';

interface ReviewerDashboardClientProps {
  profile: UserProfile;
  roleVariant: Extract<
    RoleCode,
    'homeroom_lead' | 'academic_head' | 'deputy_academic' | 'director'
  >;
  initialDocuments: DocumentRecord[];
}

const VARIANT_CONFIG = {
  homeroom_lead: {
    badge: 'บทบาท: หัวหน้าห้องเรียน',
    title: 'ตรวจสอบเอกสารสำหรับหัวหน้าห้องเรียน',
    subtitle:
      'กลั่นกรองและลงนามเอกสารวิชาการในลำดับหัวหน้าห้องเรียน ก่อนส่งต่อให้หัวหน้าฝ่ายบริหารงานวิชาการ',
    kpi1Label: 'รอหัวหน้าห้องเรียนลงนาม',
    kpi1Hint: 'ถึงคิวตรวจสอบของคุณ',
    kpi2Label: 'เร่งด่วน / รอเกิน 48 ชม.',
    kpi2Hint: 'ควรตรวจภายในวันนี้',
    kpi3Label: 'ส่งต่อฝ่ายวิชาการแล้ว',
    kpi3Hint: 'อยู่ระหว่างผู้บริหารลงนาม',
    kpi4Label: 'ส่งกลับครูผู้สอนแก้ไข',
    kpi4Hint: 'รอครูอัปโหลดฉบับแก้ไข',
    allowBatch: false,
    batchLabel: '',
    showPriorityCards: true,
  },
  academic_head: {
    badge: 'บทบาท: หัวหน้าฝ่ายบริหารงานวิชาการ',
    title: 'แดชบอร์ดตรวจสอบและกลั่นกรองเอกสารวิชาการ',
    subtitle:
      'กลั่นกรองความถูกต้องตามมาตรฐานวิชาการของแผน IEP, IIP, นิเทศ IIP, เยี่ยมบ้าน และบันทึกข้อความจากทุกห้องเรียน',
    kpi1Label: 'รอฝ่ายวิชาการกลั่นกรอง',
    kpi1Hint: 'ผ่านหัวหน้าห้องเรียนแล้ว',
    kpi2Label: 'เร่งด่วน / รอเกิน 48 ชม.',
    kpi2Hint: 'ควรตรวจภายในวันนี้',
    kpi3Label: 'ผ่านกลั่นกรองแล้ว',
    kpi3Hint: 'ส่งต่อรองฯ / ปิดงานเยี่ยมบ้านแล้ว',
    kpi4Label: 'ส่งกลับให้ครูปรับแก้',
    kpi4Hint: 'รอครูเจ้าของเอกสารแก้ไข',
    allowBatch: false,
    batchLabel: '',
    showPriorityCards: false,
  },
  deputy_academic: {
    badge: 'บทบาท: รองฝ่ายบริหารงานวิชาการ',
    title: 'แดชบอร์ดตรวจสอบและพิจารณาเห็นชอบเอกสาร',
    subtitle:
      'พิจารณาเอกสารที่ผ่านการกลั่นกรองจากหัวหน้าฝ่ายบริหารงานวิชาการแล้ว เพื่อลงนามเห็นชอบส่งต่อผู้อำนวยการ หรืออนุมัติปิดงานนิเทศ IIP',
    kpi1Label: 'รอพิจารณาเห็นชอบ',
    kpi1Hint: 'ผ่านหัวหน้าฝ่ายวิชาการแล้ว',
    kpi2Label: 'เร่งด่วน / รอเกิน 48 ชม.',
    kpi2Hint: 'ควรพิจารณาภายในวันนี้',
    kpi3Label: 'ส่งต่อผู้อำนวยการ / ปิดงานแล้ว',
    kpi3Hint: 'ลงนามเห็นชอบแล้ว',
    kpi4Label: 'ส่งกลับแก้ไข',
    kpi4Hint: 'รอปรับแก้จากฝ่ายวิชาการ',
    allowBatch: true,
    batchLabel: 'ลงนามเห็นชอบพร้อมกัน',
    showPriorityCards: false,
  },
  director: {
    badge: 'บทบาท: ผู้อำนวยการสถานศึกษา',
    title: 'แดชบอร์ดตรวจสอบและลงนามอนุมัติขั้นสุดท้าย',
    subtitle:
      'เอกสารที่ผ่านการกลั่นกรองและเห็นชอบจากฝ่ายบริหารงานวิชาการครบถ้วนแล้ว พร้อมลงนามอนุมัติขั้นสุดท้าย',
    kpi1Label: 'รอลงนามอนุมัติขั้นสุดท้าย',
    kpi1Hint: 'ผ่านการกลั่นกรองครบทุกขั้นตอน',
    kpi2Label: 'เอกสารสำคัญเร่งด่วน',
    kpi2Hint: 'รอลงนามเกิน 48 ชั่วโมง',
    kpi3Label: 'อนุมัติเสร็จสมบูรณ์แล้ว',
    kpi3Hint: 'จัดเก็บในคลังเอกสารนักเรียนแล้ว',
    kpi4Label: 'ส่งกลับแก้ไข',
    kpi4Hint: 'ส่งกลับให้ผู้จัดทำปรับปรุง',
    allowBatch: true,
    batchLabel: 'ลงนามอนุมัติขั้นสุดท้ายพร้อมกัน',
    showPriorityCards: false,
  },
} as const;

export function ReviewerDashboardClient({
  profile,
  roleVariant,
  initialDocuments,
}: ReviewerDashboardClientProps) {
  const router = useRouter();
  const cfg = VARIANT_CONFIG[roleVariant];

  const [queueScope, setQueueScope] = useState<'my_turn' | 'all' | 'returned' | 'completed'>('my_turn');
  const [docTypeFilter, setDocTypeFilter] = useState('all');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [batchBusy, setBatchBusy] = useState(false);
  const [page, setPage] = useState(1);
  const pageSize = 8;

  const [viewDoc, setViewDoc] = useState<DocumentRecord | null>(null);
  const [returnDoc, setReturnDoc] = useState<DocumentRecord | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const myQueueDocs = useMemo(
    () =>
      initialDocuments.filter(
        (d) => d.status === 'pending' && d.current_role_code === roleVariant
      ),
    [initialDocuments, roleVariant]
  );

  const urgentDocs = useMemo(() => {
    const cutoff = Date.now() - 48 * 3600 * 1000;
    return myQueueDocs.filter((d) => new Date(d.updated_at).getTime() < cutoff);
  }, [myQueueDocs]);

  const forwardedOrCompletedDocs = useMemo(() => {
    return initialDocuments.filter((d) => {
      if (d.status === 'completed') return true;
      return (d.document_steps || []).some(
        (s) => s.role_code === roleVariant && s.status === 'approved'
      );
    });
  }, [initialDocuments, roleVariant]);

  const returnedDocs = useMemo(
    () => initialDocuments.filter((d) => d.status === 'returned'),
    [initialDocuments]
  );

  const filteredDocs = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    const base =
      queueScope === 'my_turn'
        ? myQueueDocs
        : queueScope === 'returned'
          ? returnedDocs
          : queueScope === 'completed'
            ? forwardedOrCompletedDocs
            : initialDocuments;

    return base.filter((d) => {
      if (docTypeFilter !== 'all' && d.document_type !== docTypeFilter) return false;
      if (
        q &&
        !d.doc_code.toLowerCase().includes(q) &&
        !d.title.toLowerCase().includes(q) &&
        !(d.owner?.full_name || '').toLowerCase().includes(q) &&
        !(d.student_name || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [
    queueScope,
    myQueueDocs,
    returnedDocs,
    forwardedOrCompletedDocs,
    initialDocuments,
    docTypeFilter,
    debouncedSearch,
  ]);

  const paginatedDocs = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredDocs.slice(start, start + pageSize);
  }, [filteredDocs, page]);

  function toggleSelect(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function toggleSelectAll() {
    const selectable = paginatedDocs
      .filter((d) => d.status === 'pending' && d.current_role_code === roleVariant)
      .map((d) => d.id);
    if (selectable.length === 0) return;
    const allChecked = selectable.every((id) => selectedIds.includes(id));
    setSelectedIds(allChecked ? [] : selectable);
  }

  async function handleBatchApprove() {
    if (selectedIds.length === 0) return;
    setBatchBusy(true);
    try {
      const res = await fetch('/api/documents/batch-approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ documentIds: selectedIds }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'ไม่สามารถลงนามแบบกลุ่มได้');
      setSelectedIds([]);
      setToast(`ลงนามอนุมัติเอกสารจำนวน ${data.approvedCount} ฉบับเรียบร้อยแล้ว`);
      router.refresh();
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'เกิดข้อผิดพลาด');
    } finally {
      setBatchBusy(false);
    }
  }

  return (
    <>
      {/* Page Header */}
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-lg">
        <div className="flex flex-col gap-gutter-xs">
          <div className="flex items-center gap-gutter-sm">
            <span className="font-label text-label-md px-gutter-sm py-0.5 rounded-sm bg-light-surface-container text-light-on-surface-variant">
              {cfg.badge}
            </span>
          </div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">{cfg.title}</h1>
          <p className="font-body text-body-md text-light-on-surface-variant">{cfg.subtitle}</p>
        </div>
        {profile.classroom && (
          <span className="font-body text-body-sm text-light-on-surface-variant">
            {profile.department} ({profile.classroom})
          </span>
        )}
      </section>

      {/* KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-lg">
        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-xl flex flex-col gap-gutter-sm">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-md text-light-on-surface-variant">
              {cfg.kpi1Label}
            </span>
            <Clock className="w-5 h-5 text-light-secondary" />
          </div>
          <div className="flex items-center gap-gutter-sm">
            <span className="font-display text-display-lg text-light-on-surface tabular-nums">
              {myQueueDocs.length}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">ฉบับ</span>
          </div>
          <span className="font-label text-label-sm text-light-secondary">{cfg.kpi1Hint}</span>
        </article>

        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-xl flex flex-col gap-gutter-sm">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-md text-light-on-surface-variant">
              {cfg.kpi2Label}
            </span>
            <AlertTriangle className="w-5 h-5 text-light-error" />
          </div>
          <div className="flex items-center gap-gutter-sm">
            <span className="font-display text-display-lg text-light-error tabular-nums">
              {urgentDocs.length}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">ฉบับ</span>
          </div>
          <span className="font-label text-label-sm text-light-on-surface-variant">
            {cfg.kpi2Hint}
          </span>
        </article>

        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-xl flex flex-col gap-gutter-sm">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-md text-light-on-surface-variant">
              {cfg.kpi3Label}
            </span>
            <Send className="w-5 h-5 text-light-success" />
          </div>
          <div className="flex items-center gap-gutter-sm">
            <span className="font-display text-display-lg text-light-on-surface tabular-nums">
              {forwardedOrCompletedDocs.length}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">ฉบับ</span>
          </div>
          <span className="font-label text-label-sm text-light-success">{cfg.kpi3Hint}</span>
        </article>

        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-xl flex flex-col gap-gutter-sm">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-md text-light-on-surface-variant">
              {cfg.kpi4Label}
            </span>
            <RotateCcw className="w-5 h-5 text-light-on-surface-variant" />
          </div>
          <div className="flex items-center gap-gutter-sm">
            <span className="font-display text-display-lg text-light-on-surface tabular-nums">
              {returnedDocs.length}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">ฉบับ</span>
          </div>
          <span className="font-label text-label-sm text-light-on-surface-variant">
            {cfg.kpi4Hint}
          </span>
        </article>
      </section>

      {/* Homeroom Priority Action Cards */}
      {cfg.showPriorityCards && myQueueDocs.length > 0 && (
        <section aria-label="คิวรอตรวจสอบ" className="flex flex-col gap-gutter-lg">
          <div className="flex items-center justify-between gap-gutter-md">
            <div className="flex items-center gap-gutter-sm">
              <h2 className="font-headline text-headline-md text-light-on-surface">
                คิวรอหัวหน้าห้องเรียนตรวจสอบ
              </h2>
              <span className="inline-flex items-center justify-center min-w-[24px] h-6 px-gutter-sm rounded-full bg-light-surface-container text-light-on-surface border border-light-outline-variant font-label text-label-md tabular-nums">
                {myQueueDocs.length}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-xl items-stretch">
            {myQueueDocs.slice(0, 2).map((doc) => (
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
                      ขั้นตอนที่ {doc.current_step_order}/{doc.total_steps}
                    </span>
                  </div>
                  <h3 className="font-title text-title-md text-light-on-surface">{doc.title}</h3>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    ครูผู้สอน: {doc.owner?.full_name || 'ครูผู้สอน'} • {doc.department}
                  </p>
                </header>
                <footer className="flex items-center justify-between gap-gutter-sm pt-gutter-md border-t border-light-outline-variant">
                  <button
                    type="button"
                    onClick={() => setReturnDoc(doc)}
                    className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest text-light-error border border-light-outline-variant hover:bg-light-error-container"
                  >
                    <RotateCcw className="w-[18px] h-[18px]" />
                    <span className="font-label text-label-lg">ส่งกลับแก้ไข</span>
                  </button>
                  <Link
                    href={`/documents/${doc.id}/sign`}
                    className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container"
                  >
                    <PenTool className="w-[18px] h-[18px]" />
                    <span className="font-label text-label-lg">เปิดตรวจและเซ็น PDF</span>
                  </Link>
                </footer>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Batch Approval Bar (Deputy & Director) */}
      {cfg.allowBatch && selectedIds.length > 0 && (
        <div className="bg-light-surface-container-low border border-light-primary rounded px-gutter-xl py-gutter-md flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-sm">
            <CheckSquare className="w-5 h-5 text-light-primary" />
            <span className="font-label text-label-lg text-light-on-surface">
              เลือกแล้ว {selectedIds.length} ฉบับ
            </span>
          </div>
          <div className="flex items-center gap-gutter-sm">
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="px-gutter-md py-gutter-xs rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container"
            >
              <span className="font-label text-label-md">ยกเลิก</span>
            </button>
            <button
              type="button"
              disabled={batchBusy}
              onClick={handleBatchApprove}
              className="inline-flex items-center gap-gutter-xs px-gutter-lg py-gutter-xs rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-60"
            >
              <ShieldCheck className="w-[18px] h-[18px]" />
              <span className="font-label text-label-lg">
                {batchBusy ? 'กำลังลงนาม...' : cfg.batchLabel}
              </span>
            </button>
          </div>
        </div>
      )}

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

      {/* Queue Table Card */}
      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded flex flex-col overflow-hidden">
        <div className="p-gutter-xl border-b border-light-outline-variant flex flex-col lg:flex-row lg:items-center justify-between gap-gutter-md">
          <div className="flex flex-wrap items-center gap-gutter-xs bg-light-surface-container-low p-gutter-xs rounded border border-light-outline-variant">
            {[
              { id: 'my_turn', label: `รอฉันลงนาม (${myQueueDocs.length})` },
              { id: 'all', label: `ทั้งหมด (${initialDocuments.length})` },
              { id: 'completed', label: `ดำเนินการแล้ว (${forwardedOrCompletedDocs.length})` },
              { id: 'returned', label: `ส่งกลับแก้ไข (${returnedDocs.length})` },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setQueueScope(t.id as typeof queueScope);
                  setPage(1);
                }}
                className={
                  queueScope === t.id
                    ? 'px-gutter-md py-gutter-xs rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant font-label text-label-md'
                    : 'px-gutter-md py-gutter-xs rounded text-light-on-surface-variant hover:text-light-on-surface font-label text-label-md'
                }
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-gutter-sm">
            <div className="relative">
              <Search className="w-[18px] h-[18px] text-light-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="ค้นหารหัสเอกสาร ชื่อเรื่อง หรือครูผู้ส่ง..."
                className="w-full sm:w-72 pl-9 pr-gutter-md py-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-body-sm focus:border-light-primary focus:outline-none"
              />
            </div>

            <select
              value={docTypeFilter}
              onChange={(e) => {
                setDocTypeFilter(e.target.value);
                setPage(1);
              }}
              className="px-gutter-md py-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-body-sm focus:border-light-primary focus:outline-none"
            >
              <option value="all">ทุกประเภทเอกสาร</option>
              <option value="IEP">เอกสาร IEP</option>
              <option value="IIP">เอกสาร IIP</option>
              <option value="นิเทศ IIP">เอกสารนิเทศ IIP</option>
              <option value="เยี่ยมบ้าน">เอกสารการเยี่ยมบ้าน</option>
              <option value="บันทึกข้อความ">บันทึกข้อความวิชาการ</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-light-outline-variant bg-light-surface-container-low">
                {cfg.allowBatch && (
                  <th className="py-gutter-md px-gutter-lg w-10">
                    <input
                      type="checkbox"
                      aria-label="เลือกทั้งหมดในหน้านี้"
                      onChange={toggleSelectAll}
                      checked={
                        paginatedDocs.some(
                          (d) => d.status === 'pending' && d.current_role_code === roleVariant
                        ) &&
                        paginatedDocs
                          .filter(
                            (d) => d.status === 'pending' && d.current_role_code === roleVariant
                          )
                          .every((d) => selectedIds.includes(d.id))
                      }
                      className="rounded border-light-outline text-light-primary focus:ring-light-primary"
                    />
                  </th>
                )}
                <th className="py-gutter-md px-gutter-lg font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  รหัสเอกสาร
                </th>
                <th className="py-gutter-md px-gutter-md font-label text-label-md text-light-on-surface-variant">
                  เรื่อง / นักเรียน / ผู้ส่ง
                </th>
                <th className="py-gutter-md px-gutter-md font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  ประเภท &amp; ลำดับ
                </th>
                <th className="py-gutter-md px-gutter-md font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  ขั้นตอนที่ผ่านแล้ว
                </th>
                <th className="py-gutter-md px-gutter-md font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  สถานะ
                </th>
                <th className="py-gutter-md px-gutter-lg font-label text-label-md text-light-on-surface-variant text-right whitespace-nowrap">
                  การดำเนินการ
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {paginatedDocs.length === 0 ? (
                <tr>
                  <td
                    colSpan={cfg.allowBatch ? 7 : 6}
                    className="py-gutter-2xl px-gutter-lg text-center font-body text-body-md text-light-on-surface-variant"
                  >
                    ไม่มีรายการเอกสารในคิวนี้
                  </td>
                </tr>
              ) : (
                paginatedDocs.map((d) => {
                  const steps = [...(d.document_steps || [])].sort(
                    (a, b) => a.step_order - b.step_order
                  );
                  const passed = steps.filter((s) => s.status === 'approved');
                  const isMyTurn = d.status === 'pending' && d.current_role_code === roleVariant;
                  return (
                    <tr
                      key={d.id}
                      className="hover:bg-light-surface-container-low transition-colors duration-state-change"
                    >
                      {cfg.allowBatch && (
                        <td className="py-gutter-md px-gutter-lg align-top">
                          <input
                            type="checkbox"
                            disabled={!isMyTurn}
                            checked={selectedIds.includes(d.id)}
                            onChange={() => toggleSelect(d.id)}
                            aria-label={`เลือก ${d.doc_code}`}
                            className="mt-1 rounded border-light-outline text-light-primary focus:ring-light-primary disabled:opacity-30"
                          />
                        </td>
                      )}
                      <td className="py-gutter-md px-gutter-lg align-top whitespace-nowrap">
                        <span className="font-mono text-mono-sm text-light-on-surface tabular-nums">
                          {d.doc_code}
                        </span>
                      </td>
                      <td className="py-gutter-md px-gutter-md align-top max-w-sm">
                        <div className="flex flex-col gap-gutter-xs">
                          <span className="font-label text-label-lg text-light-on-surface">
                            {d.title}
                          </span>
                          <span className="font-body text-body-sm text-light-on-surface-variant">
                            {d.owner?.full_name || 'ครูผู้สอน'} • {d.department}
                          </span>
                        </div>
                      </td>
                      <td className="py-gutter-md px-gutter-md align-top whitespace-nowrap">
                        <div className="flex flex-col gap-gutter-xs">
                          <span className="font-label text-label-md text-light-on-surface">
                            {d.document_type}
                          </span>
                          <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                            ขั้นตอน {d.current_step_order}/{d.total_steps}
                          </span>
                        </div>
                      </td>
                      <td className="py-gutter-md px-gutter-md align-top">
                        <span className="font-body text-body-sm text-light-on-surface-variant">
                          {passed.length > 0
                            ? passed.map((p) => `${p.role_name_th} ✓`).join(' → ')
                            : 'รอขั้นตอนแรก'}
                        </span>
                      </td>
                      <td className="py-gutter-md px-gutter-md align-top whitespace-nowrap">
                        {d.status === 'completed' ? (
                          <span className="font-label text-label-md px-gutter-sm py-gutter-xs rounded-sm bg-light-success-container text-light-on-success-container">
                            อนุมัติครบถ้วน
                          </span>
                        ) : d.status === 'returned' ? (
                          <span className="font-label text-label-md px-gutter-sm py-gutter-xs rounded-sm bg-light-error-container text-light-on-error-container">
                            ส่งกลับแก้ไข
                          </span>
                        ) : isMyTurn ? (
                          <span className="font-label text-label-md px-gutter-sm py-gutter-xs rounded-sm bg-light-warning-container text-light-on-warning-container">
                            รอคุณลงนาม
                          </span>
                        ) : (
                          <span className="font-label text-label-md px-gutter-sm py-gutter-xs rounded-sm bg-light-surface-container text-light-on-surface-variant">
                            อัปเดต {formatThaiDateTime(d.updated_at)}
                          </span>
                        )}
                      </td>
                      <td className="py-gutter-md px-gutter-lg align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-gutter-xs">
                          <button
                            type="button"
                            onClick={() => setViewDoc(d)}
                            className="inline-flex items-center gap-1 px-gutter-sm py-gutter-xs rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low"
                          >
                            <Eye className="w-4 h-4" />
                            <span className="font-label text-label-md">เปิดดู</span>
                          </button>
                          {isMyTurn && (
                            <>
                              <button
                                type="button"
                                onClick={() => setReturnDoc(d)}
                                className="inline-flex items-center gap-1 px-gutter-sm py-gutter-xs rounded bg-light-surface-container-lowest text-light-error border border-light-outline-variant hover:bg-light-error-container"
                              >
                                <RotateCcw className="w-4 h-4" />
                                <span className="font-label text-label-md">ส่งกลับ</span>
                              </button>
                              <Link
                                href={`/documents/${d.id}/sign`}
                                className="inline-flex items-center gap-1 px-gutter-md py-gutter-xs rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container"
                              >
                                <PenTool className="w-4 h-4" />
                                <span className="font-label text-label-md">ตรวจและเซ็น PDF</span>
                              </Link>
                            </>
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
      </section>

      <DocumentModals
        viewDoc={viewDoc}
        editDoc={null}
        deleteDoc={null}
        returnDoc={returnDoc}
        onCloseView={() => setViewDoc(null)}
        onCloseEdit={() => {}}
        onCloseDelete={() => {}}
        onCloseReturn={() => setReturnDoc(null)}
        onSuccess={(msg) => {
          setToast(msg);
          router.refresh();
        }}
      />
    </>
  );
}
