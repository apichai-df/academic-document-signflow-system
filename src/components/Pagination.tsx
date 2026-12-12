'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PaginationProps {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (nextPage: number) => void;
}

export function Pagination({
  page,
  pageSize,
  total,
  onPageChange,
}: PaginationProps) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  if (total <= pageSize) return null;

  const start = (page - 1) * pageSize + 1;
  const end = Math.min(total, page * pageSize);

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-gutter-md px-gutter-lg py-gutter-md border-t border-light-outline-variant bg-light-surface-container-low">
      <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
        แสดง {start}–{end} จากทั้งหมด {total} รายการ (หน้า {page}/{totalPages})
      </span>
      <div className="flex items-center gap-gutter-xs">
        <button
          type="button"
          onClick={() => onPageChange(Math.max(1, page - 1))}
          disabled={page <= 1}
          aria-label="หน้าก่อนหน้า"
          className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container disabled:opacity-40 transition-colors duration-state-change"
        >
          <ChevronLeft className="w-4 h-4" />
          <span className="font-label text-label-md">ก่อนหน้า</span>
        </button>
        <button
          type="button"
          onClick={() => onPageChange(Math.min(totalPages, page + 1))}
          disabled={page >= totalPages}
          aria-label="หน้าถัดไป"
          className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container disabled:opacity-40 transition-colors duration-state-change"
        >
          <span className="font-label text-label-md">ถัดไป</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
