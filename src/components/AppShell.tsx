'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  BarChart3,
  CheckSquare,
  FilePlus2,
  FolderKanban,
  GitBranch,
  History,
  LogOut,
  Menu,
  PenTool,
  ShieldCheck,
  User,
  Users,
  X,
} from 'lucide-react';
import { ROLE_DASHBOARD_PATH, ROLE_LABELS } from '@/lib/roles';
import { createClient } from '@/lib/supabase/client';
import type { UserProfile, WorkflowRoute } from '@/types/database';
import { NewDocumentModal } from '@/components/NewDocumentModal';

interface AppShellProps {
  profile: UserProfile;
  workflows?: WorkflowRoute[];
  children: React.ReactNode;
}

export function AppShell({ profile, workflows = [], children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [newDocOpen, setNewDocOpen] = useState(false);

  const isAdmin = profile.role_code === 'admin';
  const canSubmit = !isAdmin && profile.can_submit;
  const dashboardPath = ROLE_DASHBOARD_PATH[profile.role_code] || '/dashboard';

  const navItems = isAdmin
    ? [
        { href: '/admin/dashboard', label: 'แดชบอร์ดภาพรวม', icon: BarChart3 },
        { href: '/admin/workflows', label: 'จัดการ Workflow', icon: GitBranch },
        { href: '/admin/users', label: 'ผู้ใช้งานและสิทธิ์', icon: Users },
        { href: '/history', label: 'ประวัติเอกสาร', icon: History },
        { href: '/settings', label: 'ตั้งค่าบัญชีและลายเซ็น', icon: PenTool },
      ]
    : [
        {
          href: dashboardPath,
          label:
            profile.role_code === 'teacher' || profile.role_code === 'parent'
              ? 'เอกสารของฉัน'
              : profile.role_code === 'homeroom_lead'
                ? 'คิวตรวจหัวหน้าห้องเรียน'
                : profile.role_code === 'academic_head'
                  ? 'คิวกลั่นกรองวิชาการ'
                  : profile.role_code === 'deputy_academic'
                    ? 'คิวพิจารณาเห็นชอบ'
                    : 'คิวอนุมัติขั้นสุดท้าย',
          icon:
            profile.role_code === 'teacher' || profile.role_code === 'parent'
              ? FolderKanban
              : CheckSquare,
        },
        { href: '/history', label: 'ประวัติและแฟ้มเอกสาร', icon: History },
        { href: '/settings', label: 'ตั้งค่าบัญชีและลายเซ็น', icon: PenTool },
      ];

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  }

  return (
    <div className="min-h-screen flex flex-col bg-light-surface">
      <header className="sticky top-0 z-30 bg-light-surface border-b border-light-outline-variant">
        <div className="max-w-[1360px] mx-auto px-gutter-lg sm:px-page-margin h-[72px] flex items-center justify-between gap-gutter-md">
          <Link href={dashboardPath} className="flex items-center gap-gutter-md min-w-0">
            <Image
              src="/images/lsec-logo.png"
              alt="ตราสัญลักษณ์ศูนย์การศึกษาพิเศษ ประจำจังหวัดลำพูน"
              width={40}
              height={40}
              className="w-10 h-10 object-contain shrink-0"
              priority
            />
            <div className="flex flex-col min-w-0">
              <span className="font-title text-title-md text-light-on-surface leading-tight truncate">
                ระบบตรวจสอบและลงนามเอกสารวิชาการ
              </span>
              <span className="font-label text-label-md text-light-on-surface-variant truncate">
                ศูนย์การศึกษาพิเศษ ประจำจังหวัดลำพูน
              </span>
            </div>
          </Link>

          <nav aria-label="เมนูหลัก" className="hidden xl:flex items-center gap-gutter-xs">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch={true}
                  aria-current={active ? 'page' : undefined}
                  className={
                    active
                      ? 'inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-md bg-light-surface-container-low text-light-primary border border-light-outline-variant'
                      : 'inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-md text-light-on-surface hover:bg-light-surface-container-low hover:text-light-primary transition-colors duration-state-change'
                  }
                >
                  <Icon className="w-[18px] h-[18px]" />
                  <span className="font-label text-label-lg whitespace-nowrap">{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-gutter-sm shrink-0">
            <div className="hidden lg:flex items-center gap-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded px-gutter-md py-gutter-xs">
              {isAdmin ? (
                <ShieldCheck className="w-[18px] h-[18px] text-light-primary shrink-0" />
              ) : (
                <User className="w-[18px] h-[18px] text-light-primary shrink-0" />
              )}
              <div className="flex flex-col">
                <span className="font-label text-label-md text-light-on-surface leading-tight">
                  {profile.full_name}
                </span>
                <span className="font-label text-label-sm text-light-on-surface-variant leading-tight">
                  {ROLE_LABELS[profile.role_code]}
                </span>
              </div>
            </div>

            {canSubmit && workflows.length > 0 && (
              <button
                type="button"
                onClick={() => setNewDocOpen(true)}
                className="hidden sm:inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-state-change"
              >
                <FilePlus2 className="w-[18px] h-[18px]" />
                <span className="font-label text-label-lg whitespace-nowrap">ส่งเอกสารใหม่</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleLogout}
              title="ออกจากระบบ"
              className="hidden sm:inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low transition-colors duration-state-change"
            >
              <LogOut className="w-[18px] h-[18px]" />
              <span className="font-label text-label-md hidden md:inline">ออกจากระบบ</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="เปิดเมนู"
              className="xl:hidden inline-flex items-center justify-center w-10 h-10 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="xl:hidden border-t border-light-outline-variant bg-light-surface-container-lowest px-gutter-lg py-gutter-md flex flex-col gap-gutter-xs">
            <div className="pb-gutter-sm mb-gutter-xs border-b border-light-outline-variant flex items-center justify-between">
              <div>
                <p className="font-label text-label-lg text-light-on-surface">{profile.full_name}</p>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  {ROLE_LABELS[profile.role_code]}
                </p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded border border-light-outline-variant text-light-on-surface"
              >
                <LogOut className="w-4 h-4" />
                <span className="font-label text-label-md">ออกจากระบบ</span>
              </button>
            </div>

            {navItems.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={
                    active
                      ? 'flex items-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-light-surface-container-low text-light-primary border border-light-outline-variant'
                      : 'flex items-center gap-gutter-sm px-gutter-md py-gutter-sm rounded text-light-on-surface-variant hover:bg-light-surface-container-low'
                  }
                >
                  <Icon className="w-[18px] h-[18px]" />
                  <span className="font-label text-label-lg">{item.label}</span>
                </Link>
              );
            })}

            {canSubmit && workflows.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setNewDocOpen(true);
                }}
                className="mt-gutter-xs flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary"
              >
                <FilePlus2 className="w-[18px] h-[18px]" />
                <span className="font-label text-label-lg">ส่งเอกสารใหม่</span>
              </button>
            )}
          </div>
        )}
      </header>

      <main className="flex-1 w-full max-w-[1360px] mx-auto px-gutter-lg sm:px-page-margin py-gutter-2xl sm:py-section flex flex-col gap-gutter-xl sm:gap-section">
        {children}
      </main>

      <NewDocumentModal
        open={newDocOpen}
        onClose={() => setNewDocOpen(false)}
        workflows={workflows}
        defaultDepartment={profile.department || 'งานการศึกษาพิเศษ ระดับปฐมวัย'}
        defaultClassroom={profile.classroom || 'ห้องเรียน 1/2'}
      />
    </div>
  );
}
