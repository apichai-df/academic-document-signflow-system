'use client';

import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  Edit3,
  Eye,
  Folders,
  Network,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { ROLE_LABELS } from '@/lib/roles';
import type { DocumentRecord, RoleCode } from '@/types/database';
import { DocumentModals } from '@/components/DocumentModals';

interface AdminDashboardClientProps {
  documents: DocumentRecord[];
  totalUsers: number;
  activeWorkflowCount: number;
}

const TRACKED_ROLES: { code: RoleCode; label: string }[] = [
  { code: 'parent', label: '1. ผู้ปกครอง' },
  { code: 'teacher', label: '2. ครูผู้สอน' },
  { code: 'homeroom_lead', label: '3. หัวหน้าห้องเรียน' },
  { code: 'academic_head', label: '4. หัวหน้าฝ่ายบริหารงานวิชาการ' },
  { code: 'deputy_academic', label: '5. รองฝ่ายบริหารงานวิชาการ' },
  { code: 'director', label: '6. ผู้อำนวยการ' },
];

export function AdminDashboardClient({
  documents,
  totalUsers,
  activeWorkflowCount,
}: AdminDashboardClientProps) {
  const router = useRouter();
  const [semester, setSemester] = useState('2/2569');
  const [viewDoc, setViewDoc] = useState<DocumentRecord | null>(null);
  const [editDoc, setEditDoc] = useState<DocumentRecord | null>(null);
  const [deleteDoc, setDeleteDoc] = useState<DocumentRecord | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const termDocs = useMemo(
    () => documents.filter((d) => semester === 'all' || d.semester === semester),
    [documents, semester]
  );

  const completedDocs = useMemo(
    () => termDocs.filter((d) => d.status === 'completed'),
    [termDocs]
  );

  const pendingDocs = useMemo(
    () => termDocs.filter((d) => d.status === 'pending'),
    [termDocs]
  );

  const overdueDocs = useMemo(() => {
    const threeDaysAgo = Date.now() - 3 * 86400000;
    return pendingDocs.filter((d) => new Date(d.updated_at).getTime() < threeDaysAgo);
  }, [pendingDocs]);

  const completionPct =
    termDocs.length > 0
      ? ((completedDocs.length / termDocs.length) * 100).toFixed(1)
      : '0.0';

  const departmentStats = useMemo(() => {
    const map = new Map<string, { total: number; completed: number }>();
    for (const d of termDocs) {
      const dept = d.department || 'ศูนย์การศึกษาพิเศษ จ.ลำพูน';
      const entry = map.get(dept) || { total: 0, completed: 0 };
      entry.total += 1;
      if (d.status === 'completed') entry.completed += 1;
      map.set(dept, entry);
    }
    return Array.from(map.entries()).map(([name, val]) => ({
      name,
      total: val.total,
      completed: val.completed,
      pct: val.total > 0 ? Math.round((val.completed / val.total) * 100) : 0,
    }));
  }, [termDocs]);

  async function handleNotify(doc: DocumentRecord) {
    try {
      const res = await fetch('/api/admin/notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          documentId: doc.id,
          docCode: doc.doc_code,
          documentTitle: doc.title,
          targetRoleLabel: ROLE_LABELS[doc.current_role_code],
        }),
      });
      if (res.ok) {
        setToast(
          `ส่งแจ้งเตือนติดตามเอกสาร ${doc.doc_code} ไปยัง ${ROLE_LABELS[doc.current_role_code]} แล้ว`
        );
      } else {
        const data = await res.json().catch(() => null);
        setToast(data?.error || 'ไม่สามารถส่งแจ้งเตือนได้');
      }
    } catch {
      setToast('เกิดข้อผิดพลาดในการเชื่อมต่อเพื่อส่งแจ้งเตือน');
    }
  }

  return (
    <>
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-lg">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            แดชบอร์ดภาพรวมระบบเอกสารวิชาการ
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            ติดตามปริมาณเอกสารทั้งโรงเรียน จุดคอขวดในสายงานอนุมัติ และรายการที่ค้างดำเนินการเกินกำหนด
          </p>
        </div>
        <div className="flex items-center gap-gutter-sm">
          <select
            value={semester}
            onChange={(e) => setSemester(e.target.value)}
            aria-label="เลือกภาคเรียน"
            className="px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant font-label text-label-lg text-light-on-surface focus:border-light-primary focus:outline-none"
          >
            <option value="2/2569">ภาคเรียนที่ 2 ปีการศึกษา 2569</option>
            <option value="1/2569">ภาคเรียนที่ 1 ปีการศึกษา 2569</option>
            <option value="all">ทุกภาคเรียน</option>
          </select>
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

      {/* 4 KPI Cards */}
      <section aria-label="ตัวชี้วัดหลักทั้งระบบ" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-xl items-stretch">
        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-xl flex flex-col justify-between gap-gutter-sm">
          <header className="flex items-center justify-between gap-gutter-sm">
            <h2 className="font-label text-label-lg text-light-on-surface-variant">
              เอกสารทั้งหมดในระบบ
            </h2>
            <Folders className="w-5 h-5 text-light-primary" />
          </header>
          <div className="flex flex-col gap-gutter-xs">
            <p className="font-headline text-display-lg text-light-on-surface tabular-nums">
              {termDocs.length}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              ยื่นเข้าสายงานในภาคเรียนที่เลือก
            </p>
          </div>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-xl flex flex-col justify-between gap-gutter-sm">
          <header className="flex items-center justify-between gap-gutter-sm">
            <h2 className="font-label text-label-lg text-light-on-surface-variant">
              ค้างรออนุมัติเกิน 3 วัน
            </h2>
            <AlertTriangle className="w-5 h-5 text-light-error" />
          </header>
          <div className="flex flex-col gap-gutter-xs">
            <p className="font-headline text-display-lg text-light-error tabular-nums">
              {overdueDocs.length}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              ควรติดตามหรือแจ้งเตือนผู้เซ็น
            </p>
          </div>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-xl flex flex-col justify-between gap-gutter-sm">
          <header className="flex items-center justify-between gap-gutter-sm">
            <h2 className="font-label text-label-lg text-light-on-surface-variant">
              อนุมัติครบถ้วนแล้ว
            </h2>
            <ShieldCheck className="w-5 h-5 text-light-success" />
          </header>
          <div className="flex flex-col gap-gutter-xs">
            <p className="font-headline text-display-lg text-light-on-surface tabular-nums">
              {completedDocs.length}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
              คิดเป็นร้อยละ {completionPct} ของทั้งหมด
            </p>
          </div>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-xl flex flex-col justify-between gap-gutter-sm">
          <header className="flex items-center justify-between gap-gutter-sm">
            <h2 className="font-label text-label-lg text-light-on-surface-variant">
              ผู้ใช้งานและสายงาน
            </h2>
            <Network className="w-5 h-5 text-light-secondary" />
          </header>
          <div className="flex flex-col gap-gutter-xs">
            <p className="font-headline text-display-lg text-light-on-surface tabular-nums">
              {totalUsers}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              บัญชีผู้ใช้งาน • {activeWorkflowCount} สายงานเปิดใช้
            </p>
          </div>
        </article>
      </section>

      {/* Analytical Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-stretch">
        <section className="lg:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-xl flex flex-col gap-gutter-lg">
          <header className="flex items-center justify-between gap-gutter-md border-b border-light-outline-variant pb-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <h2 className="font-headline text-headline-md text-light-on-surface">
                เอกสารค้างลงนามแยกตามตำแหน่ง
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                ช่วยตรวจสอบว่าขั้นตอนใดมีเอกสารรอเซ็นสะสมมากที่สุด
              </p>
            </div>
            <span className="font-label text-label-md text-light-on-surface-variant tabular-nums">
              รวมค้าง {pendingDocs.length} ฉบับ
            </span>
          </header>

          <div className="flex flex-col gap-gutter-md">
            {TRACKED_ROLES.map((r) => {
              const count = pendingDocs.filter((d) => d.current_role_code === r.code).length;
              const pct =
                pendingDocs.length > 0 ? Math.round((count / pendingDocs.length) * 100) : 0;
              return (
                <div key={r.code} className="flex flex-col gap-gutter-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-label text-label-lg text-light-on-surface">
                      {r.label}
                    </span>
                    <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                      {count} ฉบับ ({pct}%)
                    </span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-light-surface-container overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        count >= 3
                          ? 'bg-light-secondary'
                          : r.code === 'director'
                            ? 'bg-light-success'
                            : 'bg-light-primary'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="lg:col-span-5 bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-xl flex flex-col gap-gutter-lg">
          <header className="border-b border-light-outline-variant pb-gutter-md flex flex-col gap-gutter-xs">
            <h2 className="font-headline text-headline-md text-light-on-surface">
              ความคืบหน้าแยกตามกลุ่มงาน
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              สัดส่วนเอกสารที่ลงนามครบถ้วนในภาคเรียนที่เลือก
            </p>
          </header>

          <div className="flex flex-col divide-y divide-light-outline-variant">
            {departmentStats.length === 0 ? (
              <p className="py-gutter-lg font-body text-body-sm text-light-on-surface-variant">
                ยังไม่มีเอกสารในภาคเรียนนี้
              </p>
            ) : (
              departmentStats.map((dept) => (
                <div
                  key={dept.name}
                  className="py-gutter-md flex items-center justify-between gap-gutter-md"
                >
                  <div className="flex flex-col">
                    <span className="font-label text-label-lg text-light-on-surface">
                      {dept.name}
                    </span>
                    <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                      อนุมัติแล้ว {dept.completed} / {dept.total} ฉบับ
                    </span>
                  </div>
                  <span
                    className={`font-label text-label-md px-gutter-sm py-gutter-xs rounded-sm tabular-nums ${
                      dept.pct >= 80
                        ? 'bg-light-success-container text-light-on-success-container'
                        : 'bg-light-warning-container text-light-on-warning-container'
                    }`}
                  >
                    {dept.pct}%
                  </span>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Overdue Documents Table */}
      <section aria-label="เอกสารที่ค้างเกินกำหนด" className="flex flex-col gap-gutter-md">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm">
          <h2 className="font-headline text-headline-md text-light-on-surface">
            รายการที่ค้างดำเนินการเกิน 3 วัน
          </h2>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            แอดมินสามารถกดส่งแจ้งเตือนผู้เซ็นคนปัจจุบันได้ทันที (แอดมินไม่สามารถส่งเอกสารเข้าคิวได้)
          </span>
        </div>

        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                <tr>
                  <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant">
                    รหัสเอกสาร
                  </th>
                  <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant">
                    ชื่อเอกสาร
                  </th>
                  <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant">
                    ค้างอยู่ที่ตำแหน่ง
                  </th>
                  <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant">
                    ระยะเวลาค้าง
                  </th>
                  <th className="px-gutter-lg py-gutter-md text-right font-label text-label-md text-light-on-surface-variant">
                    การดำเนินการ
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {overdueDocs.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-gutter-lg py-gutter-xl text-center font-body text-body-md text-light-on-surface-variant"
                    >
                      ไม่มีเอกสารที่ค้างดำเนินการเกิน 3 วัน
                    </td>
                  </tr>
                ) : (
                  overdueDocs.map((doc) => {
                    const days = Math.max(
                      3,
                      Math.floor((Date.now() - new Date(doc.updated_at).getTime()) / 86400000)
                    );
                    return (
                      <tr key={doc.id} className="hover:bg-light-surface-container-low">
                        <td className="px-gutter-lg py-gutter-md whitespace-nowrap">
                          <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                            {doc.doc_code}
                          </span>
                        </td>
                        <td className="px-gutter-lg py-gutter-md">
                          <span className="font-label text-label-lg text-light-on-surface">
                            {doc.title}
                          </span>
                        </td>
                        <td className="px-gutter-lg py-gutter-md whitespace-nowrap">
                          <span className="font-body text-body-sm text-light-on-surface">
                            {ROLE_LABELS[doc.current_role_code]} (ขั้นตอนที่ {doc.current_step_order}/
                            {doc.total_steps})
                          </span>
                        </td>
                        <td className="px-gutter-lg py-gutter-md whitespace-nowrap">
                          <span className="font-label text-label-md px-gutter-sm py-gutter-xs rounded-sm bg-light-error-container text-light-on-error-container tabular-nums">
                            ค้าง {days} วัน
                          </span>
                        </td>
                        <td className="px-gutter-lg py-gutter-md text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-gutter-xs">
                            <button
                              type="button"
                              onClick={() => handleNotify(doc)}
                              className="inline-flex items-center gap-1 px-gutter-sm py-gutter-xs rounded bg-light-surface-container-lowest text-light-primary border border-light-primary hover:bg-light-surface-container-low"
                            >
                              <BellRing className="w-4 h-4" />
                              <span className="font-label text-label-md">แจ้งเตือน</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setViewDoc(doc)}
                              className="inline-flex items-center gap-1 px-gutter-sm py-gutter-xs rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low"
                            >
                              <Eye className="w-4 h-4" />
                              <span className="font-label text-label-md">เปิดดู</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditDoc(doc)}
                              className="inline-flex items-center gap-1 px-gutter-sm py-gutter-xs rounded bg-light-surface-container-lowest text-light-primary border border-light-outline-variant hover:bg-light-surface-container-low"
                            >
                              <Edit3 className="w-4 h-4" />
                              <span className="font-label text-label-md">แก้ไข</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteDoc(doc)}
                              className="inline-flex items-center gap-1 px-gutter-sm py-gutter-xs rounded bg-light-surface-container-lowest text-light-error border border-light-outline-variant hover:bg-light-error-container"
                            >
                              <Trash2 className="w-4 h-4" />
                              <span className="font-label text-label-md">ลบ</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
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
        onSuccess={(msg) => {
          setToast(msg);
          router.refresh();
        }}
      />
    </>
  );
}
