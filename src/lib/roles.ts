import type { RoleCode } from '@/types/database';

export const ROLE_LABELS: Record<RoleCode, string> = {
  parent: 'ผู้ปกครอง',
  teacher: 'ครู',
  homeroom_lead: 'หัวหน้าห้องเรียน',
  academic_head: 'หัวหน้าฝ่ายบริหารงานวิชาการ',
  deputy_academic: 'รองฝ่ายบริหารงานวิชาการ',
  director: 'ผู้อำนวยการ',
  admin: 'ผู้ดูแลระบบ (Admin)',
};

export const ROLE_DASHBOARD_PATH: Record<RoleCode, string> = {
  parent: '/dashboard/teacher',
  teacher: '/dashboard/teacher',
  homeroom_lead: '/dashboard/homeroom',
  academic_head: '/dashboard/academic-head',
  deputy_academic: '/dashboard/deputy',
  director: '/dashboard/director',
  admin: '/admin/dashboard',
};

export const ASSIGNABLE_WORKFLOW_ROLES: { code: RoleCode; label: string }[] = [
  { code: 'parent', label: 'ผู้ปกครอง' },
  { code: 'teacher', label: 'ครู' },
  { code: 'homeroom_lead', label: 'หัวหน้าห้องเรียน' },
  { code: 'academic_head', label: 'หัวหน้าฝ่ายบริหารงานวิชาการ' },
  { code: 'deputy_academic', label: 'รองฝ่ายบริหารงานวิชาการ' },
  { code: 'director', label: 'ผู้อำนวยการ' },
];

export const STAFF_ROLES: { code: RoleCode; label: string }[] = [
  { code: 'teacher', label: 'ครู' },
  { code: 'homeroom_lead', label: 'หัวหน้าห้องเรียน' },
  { code: 'academic_head', label: 'หัวหน้าฝ่ายบริหารงานวิชาการ' },
  { code: 'deputy_academic', label: 'รองฝ่ายบริหารงานวิชาการ' },
  { code: 'director', label: 'ผู้อำนวยการ' },
  { code: 'admin', label: 'ผู้ดูแลระบบ (Admin)' },
];

const THAI_MONTHS = [
  'ม.ค.',
  'ก.พ.',
  'มี.ค.',
  'เม.ย.',
  'พ.ค.',
  'มิ.ย.',
  'ก.ค.',
  'ส.ค.',
  'ก.ย.',
  'ต.ค.',
  'พ.ย.',
  'ธ.ค.',
];

export function formatThaiDateTime(isoString: string | null | undefined): string {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  const day = date.getDate();
  const month = THAI_MONTHS[date.getMonth()];
  const year = date.getFullYear() + 543;
  const hours = String(date.getHours()).padStart(2, '0');
  const mins = String(date.getMinutes()).padStart(2, '0');
  return `${day} ${month} ${year} • ${hours}:${mins} น.`;
}

export function formatThaiDateShort(isoString: string | null | undefined): string {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  const day = date.getDate();
  const month = THAI_MONTHS[date.getMonth()];
  const year = date.getFullYear() + 543;
  return `${day} ${month} ${year}`;
}

export function getInitials(fullName: string): string {
  const cleaned = fullName.replace(/^(ครู|นาย|นาง|นางสาว|น\.ส\.|ดร\.)\s*/u, '').trim();
  const parts = cleaned.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0].charAt(0)}${parts[1].charAt(0)}`;
  }
  return cleaned.slice(0, 2) || 'ผช';
}
