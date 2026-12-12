'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ChevronRight, Eye, Folder, FolderOpen, Search } from 'lucide-react';
import { useDebounce } from '@/hooks/useDebounce';
import { formatThaiDateTime } from '@/lib/roles';
import type { AuditLogRecord } from '@/types/database';
import { Pagination } from '@/components/Pagination';

interface StudentFolderSummary {
  studentName: string;
  count: number;
  completedCount: number;
}

interface HistoryClientProps {
  initialLogs: AuditLogRecord[];
  initialTotal: number;
  studentFolders: StudentFolderSummary[];
}

export function HistoryClient({
  initialLogs,
  initialTotal,
  studentFolders,
}: HistoryClientProps) {
  const [logs, setLogs] = useState<AuditLogRecord[]>(initialLogs);
  const [total, setTotal] = useState(initialTotal);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [academicYear, setAcademicYear] = useState('2569');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const pageSize = 10;

  useEffect(() => {
    let ignore = false;
    async function loadLogs() {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          q: debouncedSearch,
          year: academicYear,
          page: String(page),
          pageSize: String(pageSize),
        });
        const res = await fetch(`/api/audit-logs?${params.toString()}`);
        if (!res.ok) return;
        const data = await res.json();
        if (!ignore) {
          setLogs(data.logs || []);
          setTotal(data.total || 0);
        }
      } finally {
        if (!ignore) setLoading(false);
      }
    }
    loadLogs();
    return () => {
      ignore = true;
    };
  }, [debouncedSearch, academicYear, page]);

  function renderBadge(item: AuditLogRecord) {
    if (item.action_type === 'return') {
      return (
        <span className="font-label text-label-md px-gutter-sm py-gutter-xs rounded-sm bg-light-error-container text-light-on-error-container">
          {item.action_label}
        </span>
      );
    }
    if (item.action_type === 'complete') {
      return (
        <span className="font-label text-label-md px-gutter-sm py-gutter-xs rounded-sm bg-light-success-container text-light-on-success-container">
          {item.action_label}
        </span>
      );
    }
    return (
      <span className="font-label text-label-md px-gutter-sm py-gutter-xs rounded-sm bg-light-surface-container text-light-on-surface border border-light-outline-variant">
        {item.action_label}
      </span>
    );
  }

  return (
    <>
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-lg">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            ประวัติการตรวจสอบและแฟ้มเอกสารนักเรียน
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            ค้นหาเอกสารที่ลงนามเสร็จสมบูรณ์แยกตามรายชื่อนักเรียนและปีการศึกษา พร้อมตรวจสอบบันทึกการเซ็นและส่งกลับย้อนหลัง
          </p>
        </div>
        <div className="flex items-center gap-gutter-sm">
          <select
            value={academicYear}
            onChange={(e) => {
              setAcademicYear(e.target.value);
              setPage(1);
            }}
            aria-label="เลือกปีการศึกษา"
            className="px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant font-label text-label-lg text-light-on-surface focus:border-light-primary focus:outline-none"
          >
            <option value="2569">ปีการศึกษา 2569</option>
            <option value="2568">ปีการศึกษา 2568</option>
            <option value="all">ทุกปีการศึกษา</option>
          </select>
        </div>
      </div>

      {/* Student Archive Folders */}
      {studentFolders.length > 0 && (
        <section aria-label="แฟ้มเอกสารแยกตามรายชื่อนักเรียน" className="flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between gap-gutter-md">
            <h2 className="font-headline text-headline-md text-light-on-surface">
              แฟ้มจัดเก็บแยกรายชื่อนักเรียน
            </h2>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              คลิกแฟ้มเพื่อกรองดูประวัติของนักเรียน
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-xl items-stretch">
            {studentFolders.slice(0, 6).map((folder) => (
              <button
                key={folder.studentName}
                type="button"
                onClick={() => {
                  setSearch(folder.studentName);
                  setPage(1);
                }}
                className="text-left h-full bg-light-surface-container-lowest border border-light-outline-variant hover:border-light-primary rounded p-gutter-lg flex items-center justify-between gap-gutter-md transition-colors duration-state-change"
              >
                <div className="flex items-center gap-gutter-md min-w-0">
                  <span
                    className={`w-10 h-10 rounded bg-light-surface-container-low border border-light-outline-variant inline-flex items-center justify-center shrink-0 ${
                      folder.completedCount > 0 ? 'text-light-success' : 'text-light-primary'
                    }`}
                  >
                    {folder.completedCount > 0 ? (
                      <FolderOpen className="w-5 h-5" />
                    ) : (
                      <Folder className="w-5 h-5" />
                    )}
                  </span>
                  <div className="flex flex-col min-w-0">
                    <span className="font-title text-title-md text-light-on-surface truncate">
                      {folder.studentName}
                    </span>
                    <span className="font-body text-body-sm text-light-on-surface-variant">
                      {folder.count} เอกสาร • อนุมัติครบ {folder.completedCount} ฉบับ
                    </span>
                  </div>
                </div>
                <ChevronRight className="w-[18px] h-[18px] text-light-on-surface-variant shrink-0" />
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Audit Log Table */}
      <section aria-label="บันทึกการตรวจสอบย้อนหลัง" className="flex flex-col gap-gutter-lg">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-gutter-md">
          <h2 className="font-headline text-headline-md text-light-on-surface">
            บันทึกการดำเนินการย้อนหลัง
          </h2>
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
                placeholder="ค้นหารหัสเอกสาร ชื่อนักเรียน หรือผู้ดำเนินการ..."
                className="w-full sm:w-80 pl-9 pr-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant font-body text-body-sm text-light-on-surface focus:border-light-primary focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setAcademicYear('2569');
                setPage(1);
              }}
              className="px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface-variant hover:text-light-on-surface"
            >
              <span className="font-label text-label-lg">ล้างตัวกรอง</span>
            </button>
          </div>
        </div>

        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                <tr>
                  <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                    วัน-เวลา
                  </th>
                  <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                    รหัสเอกสาร
                  </th>
                  <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant">
                    เอกสารและรายละเอียด
                  </th>
                  <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant">
                    ผู้ดำเนินการ (ตำแหน่ง)
                  </th>
                  <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                    การดำเนินการ
                  </th>
                  <th className="px-gutter-lg py-gutter-md text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                    ดูเอกสาร
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {loading && logs.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-gutter-lg py-gutter-2xl text-center font-body text-body-md text-light-on-surface-variant"
                    >
                      กำลังโหลดข้อมูล...
                    </td>
                  </tr>
                ) : logs.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-gutter-lg py-gutter-2xl text-center font-body text-body-md text-light-on-surface-variant"
                    >
                      ไม่พบบันทึกประวัติการตรวจสอบ
                    </td>
                  </tr>
                ) : (
                  logs.map((item) => (
                    <tr
                      key={item.id}
                      className="hover:bg-light-surface-container-low transition-colors duration-state-change"
                    >
                      <td className="px-gutter-lg py-gutter-md whitespace-nowrap align-top">
                        <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                          {formatThaiDateTime(item.created_at)}
                        </span>
                      </td>
                      <td className="px-gutter-lg py-gutter-md whitespace-nowrap align-top">
                        <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                          {item.doc_code}
                        </span>
                      </td>
                      <td className="px-gutter-lg py-gutter-md align-top">
                        <div className="flex flex-col gap-gutter-xs">
                          <span className="font-label text-label-lg text-light-on-surface">
                            {item.document_title}
                          </span>
                          {item.note && (
                            <span className="font-body text-body-sm text-light-on-surface-variant">
                              {item.note}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-gutter-lg py-gutter-md align-top">
                        <span className="font-body text-body-sm text-light-on-surface">
                          {item.actor_name} ({item.actor_role})
                        </span>
                      </td>
                      <td className="px-gutter-lg py-gutter-md whitespace-nowrap align-top">
                        {renderBadge(item)}
                      </td>
                      <td className="px-gutter-lg py-gutter-md text-right whitespace-nowrap align-top">
                        {item.document_id ? (
                          <Link
                            href={`/documents/${item.document_id}/sign`}
                            className="inline-flex items-center gap-1 px-gutter-sm py-gutter-xs rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low"
                          >
                            <Eye className="w-4 h-4" />
                            <span className="font-label text-label-md">เปิดดู</span>
                          </Link>
                        ) : (
                          <span className="font-body text-body-sm text-light-on-surface-variant">
                            —
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <Pagination
            page={page}
            pageSize={pageSize}
            total={total}
            onPageChange={setPage}
          />
        </div>
      </section>
    </>
  );
}
