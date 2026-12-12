'use client';

import { useEffect, useState } from 'react';
import { CheckCircle2, Edit3, Search, UserPlus, X } from 'lucide-react';
import { useDebounce } from '@/hooks/useDebounce';
import { ROLE_LABELS, STAFF_ROLES } from '@/lib/roles';
import type { RoleCode, UserProfile } from '@/types/database';
import { Pagination } from '@/components/Pagination';

interface AdminUsersClientProps {
  initialUsers: UserProfile[];
  initialTotal: number;
}

export function AdminUsersClient({
  initialUsers,
  initialTotal,
}: AdminUsersClientProps) {
  const [users, setUsers] = useState<UserProfile[]>(initialUsers);
  const [total, setTotal] = useState(initialTotal);
  const [roleFilter, setRoleFilter] = useState('all');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null);
  const [formUsername, setFormUsername] = useState('');
  const [formFullName, setFormFullName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formPassword, setFormPassword] = useState('Password123!');
  const [formRole, setFormRole] = useState<RoleCode>('teacher');
  const [formDept, setFormDept] = useState('งานการศึกษาพิเศษ ระดับปฐมวัย');
  const [formClassroom, setFormClassroom] = useState('ห้องเรียน 1/2');
  const [permSubmit, setPermSubmit] = useState(true);
  const [permRead, setPermRead] = useState(true);
  const [permUpdate, setPermUpdate] = useState(true);
  const [permDelete, setPermDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    let ignore = false;
    async function fetchUsers() {
      const params = new URLSearchParams({
        q: debouncedSearch,
        role: roleFilter,
        page: String(page),
        pageSize: String(pageSize),
      });
      const res = await fetch(`/api/admin/users?${params.toString()}`);
      if (!res.ok) return;
      const data = await res.json();
      if (!ignore) {
        setUsers(data.users || []);
        setTotal(data.total || 0);
      }
    }
    fetchUsers();
    return () => {
      ignore = true;
    };
  }, [debouncedSearch, roleFilter, page]);

  function openAddModal() {
    setEditingUser(null);
    setFormUsername('');
    setFormFullName('');
    setFormEmail('');
    setFormPassword('Password123!');
    setFormRole('teacher');
    setFormDept('งานการศึกษาพิเศษ ระดับปฐมวัย');
    setFormClassroom('ห้องเรียน 1/2');
    setPermSubmit(true);
    setPermRead(true);
    setPermUpdate(true);
    setPermDelete(false);
    setError(null);
    setModalOpen(true);
  }

  function openEditModal(u: UserProfile) {
    setEditingUser(u);
    setFormUsername(u.username);
    setFormFullName(u.full_name);
    setFormEmail(u.email);
    setFormRole(u.role_code);
    setFormDept(u.department);
    setFormClassroom(u.classroom || '');
    setPermSubmit(u.role_code === 'admin' ? false : u.can_submit);
    setPermRead(u.can_read);
    setPermUpdate(u.can_update);
    setPermDelete(u.can_delete);
    setError(null);
    setModalOpen(true);
  }

  async function togglePermission(
    user: UserProfile,
    key: 'can_submit' | 'can_read' | 'can_update' | 'can_delete'
  ) {
    if (key === 'can_submit' && user.role_code === 'admin') {
      setToast('ผู้ดูแลระบบ (Admin) ไม่สามารถส่งเอกสารเข้าคิวได้');
      return;
    }

    const nextVal = !user[key];
    const res = await fetch(`/api/admin/users/${user.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ [key]: nextVal }),
    });
    if (!res.ok) return;
    const data = await res.json();
    setUsers((prev) => prev.map((u) => (u.id === user.id ? data.user : u)));
    setToast(`อัปเดตสิทธิ์ของ ${user.full_name} เรียบร้อยแล้ว`);
  }

  async function handleSaveUser() {
    setBusy(true);
    setError(null);
    try {
      const effectiveSubmit = formRole === 'admin' ? false : permSubmit;
      if (editingUser) {
        const res = await fetch(`/api/admin/users/${editingUser.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            full_name: formFullName,
            role_code: formRole,
            department: formDept,
            classroom: formClassroom,
            can_submit: effectiveSubmit,
            can_read: permRead,
            can_update: permUpdate,
            can_delete: permDelete,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'บันทึกไม่สำเร็จ');
        setUsers((prev) => prev.map((u) => (u.id === editingUser.id ? data.user : u)));
        setToast(`แก้ไขสิทธิ์ของ ${data.user.full_name} เรียบร้อยแล้ว`);
      } else {
        const res = await fetch('/api/admin/users', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            username: formUsername,
            full_name: formFullName,
            email: formEmail || `${formUsername}@lsec.ac.th`,
            password: formPassword,
            role_code: formRole,
            department: formDept,
            classroom: formClassroom,
            can_submit: effectiveSubmit,
            can_read: permRead,
            can_update: permUpdate,
            can_delete: permDelete,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'สร้างผู้ใช้งานไม่สำเร็จ');
        setUsers((prev) => [data.user, ...prev]);
        setTotal((t) => t + 1);
        setToast(`เพิ่มผู้ใช้งาน ${data.user.full_name} เรียบร้อยแล้ว`);
      }
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาด');
    } finally {
      setBusy(false);
    }
  }

  function permChip(
    u: UserProfile,
    key: 'can_submit' | 'can_read' | 'can_update' | 'can_delete',
    label: string
  ) {
    const enabled = u[key];
    const isAdminSubmit = key === 'can_submit' && u.role_code === 'admin';
    return (
      <button
        type="button"
        disabled={isAdminSubmit}
        onClick={() => togglePermission(u, key)}
        className={`px-gutter-xs py-0.5 rounded-sm border font-label text-label-md transition-colors duration-state-change disabled:opacity-40 ${
          enabled
            ? 'bg-light-success-container text-light-on-success-container border-light-outline-variant'
            : 'bg-light-surface-container-low text-light-on-surface-variant border-light-outline-variant line-through'
        }`}
      >
        {label}
      </button>
    );
  }

  return (
    <>
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-gutter-lg">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            จัดการผู้ใช้งานและสิทธิ์ตามบทบาท
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            กำหนดบทบาทในสายงานลงนาม และสิทธิ์การสร้าง/ส่ง/แก้ไข/ลบเอกสารสำหรับผู้ใช้งานแต่ละราย
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-state-change shrink-0"
        >
          <UserPlus className="w-[18px] h-[18px]" />
          <span className="font-label text-label-lg">เพิ่มผู้ใช้งานใหม่</span>
        </button>
      </div>

      {toast && (
        <div className="px-gutter-lg py-gutter-md rounded border border-light-success bg-light-success-container text-light-on-success-container flex items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-sm">
            <CheckCircle2 className="w-5 h-5" />
            <span className="font-body text-body-md">{toast}</span>
          </div>
          <button type="button" onClick={() => setToast(null)}>
            <X className="w-[18px] h-[18px]" />
          </button>
        </div>
      )}

      {/* Filter Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-gutter-md">
        <div
          role="tablist"
          aria-label="กรองตามบทบาท"
          className="flex flex-wrap items-center gap-gutter-xs bg-light-surface-container-low p-gutter-xs rounded border border-light-outline-variant"
        >
          {[
            { id: 'all', label: `ทั้งหมด (${total})` },
            { id: 'teacher', label: 'ครูผู้สอน' },
            { id: 'homeroom_lead', label: 'หัวหน้าห้องเรียน' },
            { id: 'executives', label: 'ฝ่ายบริหารงานวิชาการ / ผอ.' },
            { id: 'admin', label: 'ผู้ดูแลระบบ' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={roleFilter === t.id}
              onClick={() => {
                setRoleFilter(t.id);
                setPage(1);
              }}
              className={
                roleFilter === t.id
                  ? 'px-gutter-md py-gutter-xs rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant font-label text-label-lg'
                  : 'px-gutter-md py-gutter-xs rounded text-light-on-surface-variant hover:text-light-on-surface font-label text-label-lg'
              }
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="w-[18px] h-[18px] text-light-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="ค้นหาชื่อ username อีเมล หรือกลุ่มงาน..."
            className="w-full sm:w-72 pl-9 pr-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant font-body text-body-sm text-light-on-surface focus:border-light-primary focus:outline-none"
          />
        </div>
      </div>

      {/* Users Table */}
      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
              <tr>
                <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant">
                  ชื่อ-นามสกุล
                </th>
                <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant">
                  ชื่อผู้ใช้ / อีเมล
                </th>
                <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant">
                  บทบาทใน Workflow
                </th>
                <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant">
                  สิทธิ์เอกสาร (คลิกเพื่อสลับ)
                </th>
                <th className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant">
                  สถานะ
                </th>
                <th className="px-gutter-lg py-gutter-md text-right font-label text-label-md text-light-on-surface-variant">
                  จัดการสิทธิ์
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-light-surface-container-low">
                  <td className="px-gutter-lg py-gutter-md whitespace-nowrap">
                    <div className="flex flex-col">
                      <span className="font-label text-label-lg text-light-on-surface">
                        {u.full_name}
                      </span>
                      <span className="font-body text-body-sm text-light-on-surface-variant">
                        {u.department} {u.classroom ? `• ${u.classroom}` : ''}
                      </span>
                    </div>
                  </td>
                  <td className="px-gutter-lg py-gutter-md whitespace-nowrap">
                    <div className="flex flex-col">
                      <span className="font-mono text-mono-sm text-light-on-surface">
                        {u.username}
                      </span>
                      <span className="font-mono text-label-sm text-light-on-surface-variant">
                        {u.email}
                      </span>
                    </div>
                  </td>
                  <td className="px-gutter-lg py-gutter-md whitespace-nowrap">
                    <span className="font-label text-label-md px-gutter-sm py-gutter-xs rounded-sm bg-light-surface-container text-light-on-surface border border-light-outline-variant">
                      {ROLE_LABELS[u.role_code]}
                    </span>
                  </td>
                  <td className="px-gutter-lg py-gutter-md whitespace-nowrap">
                    <div className="inline-flex items-center gap-gutter-xs">
                      {permChip(u, 'can_submit', 'ส่ง')}
                      {permChip(u, 'can_read', 'ดู')}
                      {permChip(u, 'can_update', 'แก้ไข')}
                      {permChip(u, 'can_delete', 'ลบ')}
                    </div>
                  </td>
                  <td className="px-gutter-lg py-gutter-md whitespace-nowrap">
                    <span
                      className={`font-label text-label-md px-gutter-sm py-gutter-xs rounded-sm ${
                        u.is_active
                          ? 'bg-light-success-container text-light-on-success-container'
                          : 'bg-light-error-container text-light-on-error-container'
                      }`}
                    >
                      {u.is_active ? 'เปิดใช้งาน' : 'ระงับ'}
                    </span>
                  </td>
                  <td className="px-gutter-lg py-gutter-md text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => openEditModal(u)}
                      className="inline-flex items-center gap-1 px-gutter-sm py-gutter-xs rounded bg-light-surface-container-lowest text-light-primary border border-light-outline-variant hover:bg-light-surface-container-low"
                    >
                      <Edit3 className="w-4 h-4" />
                      <span className="font-label text-label-md">แก้ไขสิทธิ์</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination page={page} pageSize={pageSize} total={total} onPageChange={setPage} />
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-gutter-lg bg-light-inverse-surface/60">
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-lg bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-2xl flex flex-col gap-gutter-lg max-h-[92vh] overflow-y-auto"
          >
            <header className="flex items-start justify-between gap-gutter-md pb-gutter-md border-b border-light-outline-variant">
              <h3 className="font-headline text-headline-md text-light-on-surface">
                {editingUser ? 'แก้ไขสิทธิ์ผู้ใช้งาน' : 'เพิ่มผู้ใช้งานและกำหนดสิทธิ์'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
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

            <div className="flex flex-col gap-gutter-md">
              {!editingUser && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                  <div className="flex flex-col gap-gutter-xs">
                    <label className="font-label text-label-md text-light-on-surface">
                      ชื่อผู้ใช้งาน (Username) *
                    </label>
                    <input
                      type="text"
                      value={formUsername}
                      onChange={(e) => setFormUsername(e.target.value)}
                      placeholder="เช่น manop.j"
                      className="px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant font-mono text-mono-sm text-light-on-surface"
                    />
                  </div>
                  <div className="flex flex-col gap-gutter-xs">
                    <label className="font-label text-label-md text-light-on-surface">
                      รหัสผ่านเริ่มต้น *
                    </label>
                    <input
                      type="text"
                      value={formPassword}
                      onChange={(e) => setFormPassword(e.target.value)}
                      className="px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant font-mono text-mono-sm text-light-on-surface"
                    />
                  </div>
                </div>
              )}

              <div className="flex flex-col gap-gutter-xs">
                <label className="font-label text-label-md text-light-on-surface">
                  ชื่อ-นามสกุล *
                </label>
                <input
                  type="text"
                  value={formFullName}
                  onChange={(e) => setFormFullName(e.target.value)}
                  placeholder="เช่น ครูมานพ ใจดี"
                  className="px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant font-body text-body-md text-light-on-surface"
                />
              </div>

              {!editingUser && (
                <div className="flex flex-col gap-gutter-xs">
                  <label className="font-label text-label-md text-light-on-surface">
                    อีเมลหน่วยงาน
                  </label>
                  <input
                    type="email"
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    placeholder="เว้นว่างเพื่อสร้างอัตโนมัติจาก username@lsec.ac.th"
                    className="px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant font-body text-body-sm text-light-on-surface"
                  />
                </div>
              )}

              <div className="flex flex-col gap-gutter-xs">
                <label className="font-label text-label-md text-light-on-surface">
                  บทบาทในสายงานลงนาม
                </label>
                <select
                  value={formRole}
                  onChange={(e) => {
                    const next = e.target.value as RoleCode;
                    setFormRole(next);
                    if (next === 'admin') setPermSubmit(false);
                  }}
                  className="px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant font-body text-body-md text-light-on-surface"
                >
                  {STAFF_ROLES.map((r) => (
                    <option key={r.code} value={r.code}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                <div className="flex flex-col gap-gutter-xs">
                  <label className="font-label text-label-md text-light-on-surface">
                    กลุ่มงาน / สังกัด
                  </label>
                  <input
                    type="text"
                    value={formDept}
                    onChange={(e) => setFormDept(e.target.value)}
                    className="px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant font-body text-body-sm text-light-on-surface"
                  />
                </div>
                <div className="flex flex-col gap-gutter-xs">
                  <label className="font-label text-label-md text-light-on-surface">
                    ห้องเรียน (ถ้ามี)
                  </label>
                  <input
                    type="text"
                    value={formClassroom}
                    onChange={(e) => setFormClassroom(e.target.value)}
                    className="px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant font-body text-body-sm text-light-on-surface"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-gutter-sm pt-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface">
                  สิทธิ์การจัดการเอกสาร (CRUD &amp; ส่งเอกสาร)
                </span>
                <div className="grid grid-cols-2 gap-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded p-gutter-md">
                  <label className="inline-flex items-center gap-gutter-xs cursor-pointer">
                    <input
                      type="checkbox"
                      disabled={formRole === 'admin'}
                      checked={formRole === 'admin' ? false : permSubmit}
                      onChange={(e) => setPermSubmit(e.target.checked)}
                      className="rounded border-light-outline text-light-primary focus:ring-0 disabled:opacity-40"
                    />
                    <span className="font-body text-body-sm text-light-on-surface">
                      ส่งเอกสารใหม่
                    </span>
                  </label>
                  <label className="inline-flex items-center gap-gutter-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={permRead}
                      onChange={(e) => setPermRead(e.target.checked)}
                      className="rounded border-light-outline text-light-primary focus:ring-0"
                    />
                    <span className="font-body text-body-sm text-light-on-surface">
                      เปิดดูเอกสาร
                    </span>
                  </label>
                  <label className="inline-flex items-center gap-gutter-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={permUpdate}
                      onChange={(e) => setPermUpdate(e.target.checked)}
                      className="rounded border-light-outline text-light-primary focus:ring-0"
                    />
                    <span className="font-body text-body-sm text-light-on-surface">
                      แก้ไขข้อมูล/ไฟล์
                    </span>
                  </label>
                  <label className="inline-flex items-center gap-gutter-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={permDelete}
                      onChange={(e) => setPermDelete(e.target.checked)}
                      className="rounded border-light-outline text-light-primary focus:ring-0"
                    />
                    <span className="font-body text-body-sm text-light-on-surface">
                      ลบเอกสาร
                    </span>
                  </label>
                </div>
              </div>
            </div>

            <footer className="flex items-center justify-end gap-gutter-sm pt-gutter-md border-t border-light-outline-variant">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-gutter-lg py-gutter-sm rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low"
              >
                <span className="font-label text-label-lg">ยกเลิก</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleSaveUser}
                className="px-gutter-lg py-gutter-sm rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-60"
              >
                <span className="font-label text-label-lg">
                  {busy ? 'กำลังบันทึก...' : 'บันทึกผู้ใช้งานและสิทธิ์'}
                </span>
              </button>
            </footer>
          </div>
        </div>
      )}
    </>
  );
}
