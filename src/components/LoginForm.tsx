'use client';

import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  History,
  LogIn,
  PenTool,
  ShieldCheck,
} from 'lucide-react';

interface LoginFormProps {
  supabaseReady: boolean;
}

export function LoginForm({ supabaseReady }: LoginFormProps) {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (!username.trim() || !password) {
      setError('กรุณากรอกชื่อผู้ใช้งานและรหัสผ่าน');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password, remember }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'ชื่อผู้ใช้งานหรือรหัสผ่านไม่ถูกต้อง');
        return;
      }

      setSuccessMsg('เข้าสู่ระบบสำเร็จ กำลังพาไปยังแดชบอร์ดตามบทบาทของคุณ...');
      router.push(data.redirectTo || '/dashboard');
      router.refresh();
    } catch {
      setError('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col justify-between bg-light-surface">
      <main className="flex-1 flex items-center justify-center px-gutter-lg sm:px-page-margin py-gutter-2xl">
        <div className="w-full max-w-[960px] bg-light-surface-container-lowest border border-light-outline-variant rounded grid grid-cols-1 md:grid-cols-12 overflow-hidden">
          {/* Left Institutional Panel */}
          <aside className="md:col-span-5 bg-light-primary text-light-on-primary p-gutter-2xl flex flex-col justify-between gap-gutter-2xl">
            <div className="flex flex-col gap-gutter-lg">
              <div className="w-16 h-16 rounded bg-light-surface-container-lowest p-gutter-sm flex items-center justify-center">
                <Image
                  src="/images/lsec-logo.png"
                  alt="ตราสัญลักษณ์ศูนย์การศึกษาพิเศษ ประจำจังหวัดลำพูน"
                  width={56}
                  height={56}
                  className="w-full h-full object-contain"
                  priority
                />
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-inverse-primary">
                  LSEC ACADEMIC DOCFLOW
                </span>
                <h1 className="font-headline text-headline-lg text-light-on-primary">
                  ศูนย์การศึกษาพิเศษ ประจำจังหวัดลำพูน
                </h1>
                <p className="font-body text-body-md text-light-inverse-on-surface">
                  ระบบตรวจสอบและลงนามเอกสารวิชาการอิเล็กทรอนิกส์ (IEP, IIP, นิเทศ และเยี่ยมบ้าน)
                </p>
              </div>
            </div>

            <ul className="flex flex-col gap-gutter-md border-t border-light-primary-container pt-gutter-lg">
              <li className="flex items-start gap-gutter-sm">
                <ShieldCheck className="w-5 h-5 text-light-inverse-primary shrink-0 mt-0.5" />
                <span className="font-body text-body-sm text-light-inverse-on-surface">
                  ยืนยันสิทธิ์การเข้าถึงและลงนามแยกตามบทบาทที่ผู้ดูแลระบบกำหนด
                </span>
              </li>
              <li className="flex items-start gap-gutter-sm">
                <PenTool className="w-5 h-5 text-light-inverse-primary shrink-0 mt-0.5" />
                <span className="font-body text-body-sm text-light-inverse-on-surface">
                  รองรับการวาดลายเซ็น อัปโหลดรูปลายเซ็น และติดตามลำดับการอนุมัติแบบเรียลไทม์
                </span>
              </li>
              <li className="flex items-start gap-gutter-sm">
                <History className="w-5 h-5 text-light-inverse-primary shrink-0 mt-0.5" />
                <span className="font-body text-body-sm text-light-inverse-on-surface">
                  บันทึกประวัติการตรวจรับรองเอกสารทุกขั้นตอนเพื่อความโปร่งใสตรวจสอบได้
                </span>
              </li>
            </ul>
          </aside>

          {/* Right Login Form Panel */}
          <section className="md:col-span-7 p-gutter-2xl flex flex-col justify-center gap-gutter-xl">
            <header className="flex flex-col gap-gutter-xs">
              <h2 className="font-headline text-headline-lg text-light-on-surface">
                เข้าสู่ระบบใช้งาน
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant">
                กรอกชื่อผู้ใช้งานและรหัสผ่านเพื่อเข้าสู่ระบบจัดการเอกสาร
              </p>
            </header>

            {!supabaseReady && (
              <div className="px-gutter-md py-gutter-sm rounded border border-light-warning bg-light-warning-container text-light-on-warning-container font-body text-body-sm">
                ยังไม่ได้ตั้งค่า <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> และ{' '}
                <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> ใน{' '}
                <code className="font-mono">.env.local</code>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="px-gutter-md py-gutter-sm rounded border border-light-error bg-light-error-container text-light-on-error-container flex items-center gap-gutter-sm"
              >
                <AlertCircle className="w-[18px] h-[18px] shrink-0" />
                <span className="font-body text-body-sm">{error}</span>
              </div>
            )}

            {successMsg && (
              <div
                role="status"
                className="px-gutter-md py-gutter-sm rounded border border-light-success bg-light-success-container text-light-on-success-container flex items-center gap-gutter-sm"
              >
                <CheckCircle2 className="w-[18px] h-[18px] shrink-0" />
                <span className="font-body text-body-sm">{successMsg}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-lg" noValidate>
              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="staff-username"
                  className="font-label text-label-lg text-light-on-surface"
                >
                  ชื่อผู้ใช้งาน
                </label>
                <input
                  type="text"
                  id="staff-username"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="กรอกชื่อผู้ใช้งาน (เช่น somying.j)"
                  className="w-full px-gutter-md py-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-body-md focus:border-light-primary focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-gutter-xs">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="staff-password"
                    className="font-label text-label-lg text-light-on-surface"
                  >
                    รหัสผ่าน
                  </label>
                </div>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    id="staff-password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="กรอกรหัสผ่าน"
                    className="w-full pl-gutter-md pr-10 py-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-body-md focus:border-light-primary focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label="แสดงหรือซ่อนรหัสผ่าน"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-gutter-xs text-light-on-surface-variant hover:text-light-on-surface"
                  >
                    {showPassword ? (
                      <EyeOff className="w-[18px] h-[18px]" />
                    ) : (
                      <Eye className="w-[18px] h-[18px]" />
                    )}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <label className="inline-flex items-center gap-gutter-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={(e) => setRemember(e.target.checked)}
                    className="rounded border-light-outline text-light-primary focus:ring-light-primary"
                  />
                  <span className="font-body text-body-sm text-light-on-surface-variant">
                    จดจำการเข้าสู่ระบบในเครื่องนี้
                  </span>
                </label>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-gutter-md px-gutter-lg rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-60 font-label text-label-lg flex items-center justify-center gap-gutter-xs transition-colors duration-state-change"
              >
                <LogIn className="w-[18px] h-[18px]" />
                <span>{loading ? 'กำลังตรวจสอบสิทธิ์...' : 'เข้าสู่ระบบจัดการเอกสาร'}</span>
              </button>
            </form>

            <p className="font-body text-body-sm text-light-on-surface-variant border-t border-light-outline-variant pt-gutter-md">
              หากพบปัญหาการเข้าสู่ระบบหรือต้องการขอสิทธิ์ส่งเอกสาร กรุณาติดต่อผู้ดูแลระบบงานวิชาการ
            </p>
          </section>
        </div>
      </main>

      <footer className="py-gutter-lg px-page-margin text-center">
        <span className="font-body text-body-sm text-light-on-surface-variant">
          © 2569 ศูนย์การศึกษาพิเศษ ประจำจังหวัดลำพูน • ระบบเอกสารวิชาการอิเล็กทรอนิกส์
        </span>
      </footer>
    </div>
  );
}
