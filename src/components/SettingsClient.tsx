'use client';

import dynamic from 'next/dynamic';
import Image from 'next/image';
import { useState } from 'react';
import { CheckCircle2, ImagePlus, PlusCircle, Trash2, X } from 'lucide-react';
import { ROLE_LABELS, formatThaiDateShort, getInitials } from '@/lib/roles';
import type { SignatureRecord, UserProfile } from '@/types/database';

const SignatureCanvasPad = dynamic(
  () => import('@/components/SignatureCanvasPad').then((m) => m.SignatureCanvasPad),
  {
    ssr: false,
    loading: () => (
      <div className="h-[220px] rounded border border-light-outline-variant bg-light-surface-container-low flex items-center justify-center font-body text-body-sm text-light-on-surface-variant">
        กำลังโหลดกระดานวาดลายเซ็น...
      </div>
    ),
  }
);

interface SettingsClientProps {
  initialProfile: UserProfile;
  initialSignatures: SignatureRecord[];
}

export function SettingsClient({
  initialProfile,
  initialSignatures,
}: SettingsClientProps) {
  const [phone, setPhone] = useState(initialProfile.phone || '');
  const [notifyNewDoc, setNotifyNewDoc] = useState(initialProfile.notify_new_doc);
  const [notifyReturned, setNotifyReturned] = useState(initialProfile.notify_returned);
  const [notifyCompleted, setNotifyCompleted] = useState(initialProfile.notify_completed);
  const [savingProfile, setSavingProfile] = useState(false);

  const [sigTab, setSigTab] = useState<'draw' | 'upload'>('draw');
  const [sigLabel, setSigLabel] = useState('ลายเซ็นเต็ม (ทางการ)');
  const [drawnDataUrl, setDrawnDataUrl] = useState<string | null>(null);
  const [clearTrigger, setClearTrigger] = useState(0);
  const [savingSig, setSavingSig] = useState(false);

  const [signatures, setSignatures] = useState<SignatureRecord[]>(initialSignatures);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSaveProfile() {
    setSavingProfile(true);
    setError(null);
    try {
      const res = await fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone,
          notify_new_doc: notifyNewDoc,
          notify_returned: notifyReturned,
          notify_completed: notifyCompleted,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'บันทึกไม่สำเร็จ');
      setToast('บันทึกข้อมูลบัญชีและการแจ้งเตือนเรียบร้อยแล้ว');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาด');
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleSaveDrawnSignature() {
    if (!drawnDataUrl) {
      setError('กรุณาวาดลายเซ็นลงบนกรอบก่อนบันทึก');
      return;
    }
    setSavingSig(true);
    setError(null);
    try {
      const res = await fetch('/api/signatures', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          label: sigLabel.trim() || 'ลายเซ็นวาดด้วยมือ',
          dataUrl: drawnDataUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'บันทึกลายเซ็นไม่สำเร็จ');
      setSignatures((prev) => [data.signature, ...prev]);
      setClearTrigger((c) => c + 1);
      setToast('บันทึกลายเซ็นใหม่เข้าสู่คลังลายเซ็นส่วนตัวเรียบร้อยแล้ว');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาด');
    } finally {
      setSavingSig(false);
    }
  }

  async function handleUploadSignature(file: File) {
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setError('รองรับเฉพาะไฟล์ PNG, JPG หรือ WebP เท่านั้น');
      return;
    }
    setSavingSig(true);
    setError(null);
    try {
      // Normalize uploaded image to clean PNG to prevent embed errors in PDF signing
      const pngFile = await new Promise<File>((resolve) => {
        const reader = new FileReader();
        reader.onload = (ev) => {
          const img = new window.Image();
          img.onload = () => {
            const maxWidth = 600;
            const scale = img.width > maxWidth ? maxWidth / img.width : 1;
            const canvas = window.document.createElement('canvas');
            canvas.width = Math.max(1, Math.round(img.width * scale));
            canvas.height = Math.max(1, Math.round(img.height * scale));
            const ctx = canvas.getContext('2d');
            if (!ctx) return resolve(file);
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            canvas.toBlob((blob) => {
              if (!blob) return resolve(file);
              resolve(new File([blob], file.name.replace(/\.[^.]+$/, '.png'), { type: 'image/png' }));
            }, 'image/png');
          };
          img.onerror = () => resolve(file);
          img.src = String(ev.target?.result || '');
        };
        reader.onerror = () => resolve(file);
        reader.readAsDataURL(file);
      });

      const formData = new FormData();
      formData.append('file', pngFile);
      formData.append('label', sigLabel.trim() || file.name);
      const res = await fetch('/api/signatures', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'อัปโหลดรูปลายเซ็นไม่สำเร็จ');
      setSignatures((prev) => [data.signature, ...prev]);
      setToast(`อัปโหลดไฟล์ลายเซ็น "${file.name}" เข้าสู่คลังเรียบร้อยแล้ว`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาด');
    } finally {
      setSavingSig(false);
    }
  }

  async function handleSetDefault(id: string) {
    const res = await fetch(`/api/signatures/${id}`, { method: 'PATCH' });
    if (!res.ok) return;
    setSignatures((prev) =>
      prev.map((s) => ({ ...s, is_default: s.id === id }))
    );
    setToast('ตั้งค่าลายเซ็นเริ่มต้นเรียบร้อยแล้ว');
  }

  async function handleDeleteSignature(id: string) {
    const res = await fetch(`/api/signatures/${id}`, { method: 'DELETE' });
    if (!res.ok) return;
    setSignatures((prev) => prev.filter((s) => s.id !== id));
    setToast('ลบลายเซ็นออกจากคลังเรียบร้อยแล้ว');
  }

  return (
    <>
      <section className="flex flex-col gap-gutter-xs">
        <h1 className="font-headline text-headline-lg text-light-on-surface">
          ตั้งค่าบัญชีและคลังลายเซ็นส่วนตัว
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant">
          จัดการข้อมูลส่วนตัว สิทธิ์การใช้งาน และบันทึกรูปลายเซ็นมาตรฐานเพื่อใช้ลงนามในเอกสาร PDF ได้อย่างรวดเร็ว
        </p>
      </section>

      {toast && (
        <div className="px-gutter-lg py-gutter-md rounded border border-light-success bg-light-success-container text-light-on-success-container flex items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-sm">
            <CheckCircle2 className="w-5 h-5" />
            <span className="font-body text-body-md">{toast}</span>
          </div>
          <button type="button" onClick={() => setToast(null)} aria-label="ปิด">
            <X className="w-[18px] h-[18px]" />
          </button>
        </div>
      )}

      {error && (
        <div className="px-gutter-lg py-gutter-md rounded border border-light-error bg-light-error-container text-light-on-error-container flex items-center justify-between gap-gutter-md">
          <span className="font-body text-body-md">{error}</span>
          <button type="button" onClick={() => setError(null)} aria-label="ปิด">
            <X className="w-[18px] h-[18px]" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
        {/* Left Column: Account Info & Notifications */}
        <div className="lg:col-span-5 flex flex-col gap-gutter-xl">
          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-2xl flex flex-col gap-gutter-lg">
            <header className="flex items-center gap-gutter-md border-b border-light-outline-variant pb-gutter-md">
              <div className="w-12 h-12 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center font-headline text-headline-md shrink-0">
                {getInitials(initialProfile.full_name)}
              </div>
              <div className="flex flex-col min-w-0">
                <h2 className="font-title text-title-md text-light-on-surface truncate">
                  {initialProfile.full_name}
                </h2>
                <span className="font-body text-body-sm text-light-on-surface-variant">
                  {ROLE_LABELS[initialProfile.role_code]} • {initialProfile.department}
                </span>
              </div>
            </header>

            <div className="flex flex-col gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <label className="font-label text-label-md text-light-on-surface-variant">
                  ชื่อผู้ใช้งาน
                </label>
                <input
                  type="text"
                  value={initialProfile.username}
                  readOnly
                  className="w-full px-gutter-md py-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-low text-light-on-surface font-mono text-mono-sm"
                />
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <label className="font-label text-label-md text-light-on-surface-variant">
                  อีเมลหน่วยงาน
                </label>
                <input
                  type="email"
                  value={initialProfile.email}
                  readOnly
                  className="w-full px-gutter-md py-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-low text-light-on-surface font-body text-body-md"
                />
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="profile-phone"
                  className="font-label text-label-md text-light-on-surface-variant"
                >
                  เบอร์โทรศัพท์ติดต่อ
                </label>
                <input
                  id="profile-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-gutter-md py-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-body-md focus:border-light-primary focus:outline-none"
                />
              </div>
            </div>

            <div className="p-gutter-md rounded bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-gutter-sm">
              <span className="font-label text-label-md text-light-on-surface">
                สิทธิ์การใช้งานที่ได้รับจากแอดมิน
              </span>
              <div className="flex flex-wrap gap-gutter-xs">
                {initialProfile.role_code !== 'admin' && initialProfile.can_submit && (
                  <span className="font-label text-label-sm px-gutter-sm py-0.5 rounded-sm bg-light-success-container text-light-on-success-container">
                    สร้างและส่งเอกสารใหม่
                  </span>
                )}
                {initialProfile.can_read && (
                  <span className="font-label text-label-sm px-gutter-sm py-0.5 rounded-sm bg-light-success-container text-light-on-success-container">
                    เปิดดูเอกสารและประวัติ
                  </span>
                )}
                {initialProfile.can_update && (
                  <span className="font-label text-label-sm px-gutter-sm py-0.5 rounded-sm bg-light-success-container text-light-on-success-container">
                    แก้ไข / ลงนาม PDF
                  </span>
                )}
                {initialProfile.can_delete && (
                  <span className="font-label text-label-sm px-gutter-sm py-0.5 rounded-sm bg-light-surface-container text-light-on-surface-variant">
                    ลบเอกสารได้
                  </span>
                )}
              </div>
            </div>

            <button
              type="button"
              disabled={savingProfile}
              onClick={handleSaveProfile}
              className="w-full py-gutter-sm px-gutter-lg rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-60 font-label text-label-lg transition-colors duration-state-change"
            >
              {savingProfile ? 'กำลังบันทึก...' : 'บันทึกข้อมูลบัญชี'}
            </button>
          </section>

          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-2xl flex flex-col gap-gutter-md">
            <h2 className="font-title text-title-md text-light-on-surface border-b border-light-outline-variant pb-gutter-sm">
              การแจ้งเตือนเอกสาร
            </h2>

            <label className="flex items-start gap-gutter-md cursor-pointer">
              <input
                type="checkbox"
                checked={notifyNewDoc}
                onChange={(e) => setNotifyNewDoc(e.target.checked)}
                className="mt-1 rounded border-light-outline text-light-primary focus:ring-light-primary"
              />
              <div className="flex flex-col">
                <span className="font-label text-label-lg text-light-on-surface">
                  มีเอกสารใหม่รอลงนาม
                </span>
                <span className="font-body text-body-sm text-light-on-surface-variant">
                  แจ้งเตือนทันทีเมื่อถึงลำดับการตรวจสอบของคุณ
                </span>
              </div>
            </label>

            <label className="flex items-start gap-gutter-md cursor-pointer">
              <input
                type="checkbox"
                checked={notifyReturned}
                onChange={(e) => setNotifyReturned(e.target.checked)}
                className="mt-1 rounded border-light-outline text-light-primary focus:ring-light-primary"
              />
              <div className="flex flex-col">
                <span className="font-label text-label-lg text-light-on-surface">
                  เอกสารถูกส่งกลับแก้ไข
                </span>
                <span className="font-body text-body-sm text-light-on-surface-variant">
                  ส่งข้อความพร้อมเหตุผลจากผู้ตรวจสอบ
                </span>
              </div>
            </label>

            <label className="flex items-start gap-gutter-md cursor-pointer">
              <input
                type="checkbox"
                checked={notifyCompleted}
                onChange={(e) => setNotifyCompleted(e.target.checked)}
                className="mt-1 rounded border-light-outline text-light-primary focus:ring-light-primary"
              />
              <div className="flex flex-col">
                <span className="font-label text-label-lg text-light-on-surface">
                  เอกสารอนุมัติครบทุกขั้นตอนแล้ว
                </span>
                <span className="font-body text-body-sm text-light-on-surface-variant">
                  รับสรุปเมื่อผู้อำนวยการลงนามเสร็จสิ้น
                </span>
              </div>
            </label>
          </section>
        </div>

        {/* Right Column: Signature Vault */}
        <div className="lg:col-span-7 flex flex-col gap-gutter-xl">
          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-2xl flex flex-col gap-gutter-lg">
            <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md border-b border-light-outline-variant pb-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <h2 className="font-headline text-headline-md text-light-on-surface">
                  สร้างหรืออัปโหลดลายเซ็นใหม่
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  เลือกวาดลายเซ็นด้วยเมาส์/ปากกา หรืออัปโหลดไฟล์รูปลายเซ็นพื้นหลังโปร่งใส
                </p>
              </div>
              <div className="flex items-center gap-gutter-xs bg-light-surface-container-low p-gutter-xs rounded border border-light-outline-variant shrink-0">
                <button
                  type="button"
                  onClick={() => setSigTab('draw')}
                  className={
                    sigTab === 'draw'
                      ? 'px-gutter-md py-gutter-xs rounded bg-light-primary text-light-on-primary font-label text-label-md'
                      : 'px-gutter-md py-gutter-xs rounded text-light-on-surface-variant hover:text-light-on-surface font-label text-label-md'
                  }
                >
                  วาดลายเซ็น
                </button>
                <button
                  type="button"
                  onClick={() => setSigTab('upload')}
                  className={
                    sigTab === 'upload'
                      ? 'px-gutter-md py-gutter-xs rounded bg-light-primary text-light-on-primary font-label text-label-md'
                      : 'px-gutter-md py-gutter-xs rounded text-light-on-surface-variant hover:text-light-on-surface font-label text-label-md'
                  }
                >
                  อัปโหลดรูป
                </button>
              </div>
            </header>

            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="sig-label-input" className="font-label text-label-md text-light-on-surface">
                ชื่อเรียกของลายเซ็น
              </label>
              <input
                id="sig-label-input"
                type="text"
                value={sigLabel}
                onChange={(e) => setSigLabel(e.target.value)}
                placeholder="เช่น ลายเซ็นเต็ม (ทางการ)"
                className="px-gutter-md py-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-sm text-light-on-surface focus:border-light-primary focus:outline-none"
              />
            </div>

            {sigTab === 'draw' ? (
              <div className="flex flex-col gap-gutter-md">
                <SignatureCanvasPad
                  clearTrigger={clearTrigger}
                  onChangeDataUrl={setDrawnDataUrl}
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={savingSig}
                    onClick={handleSaveDrawnSignature}
                    className="inline-flex items-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-60 transition-colors duration-state-change"
                  >
                    <PlusCircle className="w-[18px] h-[18px]" />
                    <span className="font-label text-label-lg">
                      {savingSig ? 'กำลังบันทึก...' : 'บันทึกเข้าคลังลายเซ็น'}
                    </span>
                  </button>
                </div>
              </div>
            ) : (
              <label className="border border-dashed border-light-outline rounded bg-light-surface-container-low p-gutter-2xl flex flex-col items-center justify-center text-center gap-gutter-sm cursor-pointer hover:border-light-primary">
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleUploadSignature(file);
                  }}
                  className="sr-only"
                />
                <ImagePlus className="w-7 h-7 text-light-primary" />
                <p className="font-title text-title-md text-light-on-surface">
                  คลิกเพื่อเลือกรูปลายเซ็น (.PNG / .JPG)
                </p>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  แนะนำไฟล์ PNG พื้นหลังโปร่งใส ขนาดไม่เกิน 2 MB
                </p>
              </label>
            )}
          </section>

          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-2xl flex flex-col gap-gutter-lg">
            <header className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-md">
              <h2 className="font-title text-title-md text-light-on-surface">
                คลังลายเซ็นที่บันทึกไว้
              </h2>
              <span className="font-label text-label-md px-gutter-sm py-gutter-xs rounded-sm bg-light-surface-container text-light-on-surface-variant">
                {signatures.length} ลายเซ็น
              </span>
            </header>

            {signatures.length === 0 ? (
              <p className="font-body text-body-md text-light-on-surface-variant text-center py-gutter-xl">
                ยังไม่มีลายเซ็นในคลังส่วนตัว กรุณาวาดหรืออัปโหลดลายเซ็นด้านบน
              </p>
            ) : (
              <div className="flex flex-col gap-gutter-md">
                {signatures.map((sig) => (
                  <article
                    key={sig.id}
                    className={`flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md p-gutter-lg rounded border ${
                      sig.is_default
                        ? 'border-light-primary bg-light-surface-container-low'
                        : 'border-light-outline-variant bg-light-surface-container-lowest'
                    }`}
                  >
                    <div className="flex items-center gap-gutter-lg min-w-0">
                      <div className="w-36 h-16 rounded bg-light-surface-container-lowest border border-light-outline-variant flex items-center justify-center px-gutter-sm shrink-0 overflow-hidden">
                        {sig.signedUrl ? (
                          <Image
                            src={sig.signedUrl}
                            alt={sig.label}
                            width={136}
                            height={56}
                            unoptimized
                            className="max-h-14 w-auto object-contain"
                          />
                        ) : (
                          <span className="font-body text-body-sm text-light-on-surface-variant">
                            ตัวอย่าง
                          </span>
                        )}
                      </div>
                      <div className="flex flex-col gap-gutter-xs min-w-0">
                        <div className="flex items-center gap-gutter-sm flex-wrap">
                          <span className="font-label text-label-lg text-light-on-surface">
                            {sig.label}
                          </span>
                          {sig.is_default && (
                            <span className="font-label text-label-sm px-gutter-sm py-0.5 rounded-sm bg-light-success-container text-light-on-success-container">
                              ค่าเริ่มต้น
                            </span>
                          )}
                        </div>
                        <span className="font-body text-body-sm text-light-on-surface-variant">
                          {sig.source_type === 'upload' ? 'อัปโหลดรูปภาพ' : 'วาดด้วยมือ'} •{' '}
                          {formatThaiDateShort(sig.created_at)}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-gutter-xs shrink-0">
                      {sig.is_default ? (
                        <span className="px-gutter-md py-gutter-xs rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-md">
                          ใช้งานอยู่
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleSetDefault(sig.id)}
                          className="px-gutter-md py-gutter-xs rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-primary hover:bg-light-surface-container-low font-label text-label-md"
                        >
                          ตั้งเป็นค่าเริ่มต้น
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDeleteSignature(sig.id)}
                        aria-label="ลบลายเซ็น"
                        className="p-gutter-xs rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-error hover:bg-light-error-container"
                      >
                        <Trash2 className="w-[18px] h-[18px]" />
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
