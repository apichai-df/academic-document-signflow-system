# ระบบตรวจสอบและลงนามเอกสารวิชาการ (LSEC Academic DocFlow)

**หน่วยงาน:** ศูนย์การศึกษาพิเศษ ประจำจังหวัดลำพูน  
**เทคโนโลยีหลัก:** Next.js (App Router) + TypeScript + Tailwind CSS + Supabase (Auth, PostgreSQL + RLS, Private Storage)

## โครงสร้างสิทธิ์ผู้ใช้งาน (RBAC)
1. **ครู** (`/dashboard/teacher`) — ส่งเอกสารใหม่ ติดตามสถานะ แก้ไข/อัปโหลดฉบับปรับปรุงเมื่อถูกส่งกลับ และลงนาม
2. **หัวหน้าห้องเรียน** (`/dashboard/homeroom`) — กลั่นกรองและลงนามเอกสารในลำดับหัวหน้าห้องเรียน หรือส่งกลับแก้ไข
3. **หัวหน้าฝ่ายบริหารงานวิชาการ** (`/dashboard/academic-head`) — กลั่นกรองมาตรฐานวิชาการของ IEP, IIP, นิเทศ IIP, เยี่ยมบ้าน และบันทึกข้อความ
4. **รองฝ่ายบริหารงานวิชาการ** (`/dashboard/deputy`) — พิจารณาเห็นชอบ รองรับการลงนามแบบกลุ่ม (Batch)
5. **ผู้อำนวยการ** (`/dashboard/director`) — ลงนามอนุมัติขั้นสุดท้าย รองรับการลงนามแบบกลุ่ม (Batch)
6. **ผู้ดูแลระบบ (Admin)** (`/admin/dashboard`, `/admin/users`, `/admin/workflows`) — จัดการบัญชีผู้ใช้ กำหนดสิทธิ์ CRUD/การส่งเอกสาร และกำหนดเส้นทางอนุมัติ (ไม่สามารถส่งเอกสารเข้าคิวได้)

## การติดตั้งและเชื่อมต่อ Supabase
1. คัดลอกไฟล์ `.env.example` เป็น `.env.local` แล้วกรอกค่า `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, และ `SUPABASE_SERVICE_ROLE_KEY`
2. นำคำสั่งทั้งหมดใน `supabase/schema.sql` ไปรันใน **Supabase SQL Editor** เพื่อสร้างตาราง ดัชนี (Indexes) นโยบาย RLS และ Private Storage Buckets (`academic-pdfs`, `user-signatures`)
3. ติดตั้งแพ็กเกจและสร้างข้อมูลเริ่มต้น:
   ```bash
   npm install
   npm run seed
   ```
4. รันเซิร์ฟเวอร์พัฒนา:
   ```bash
   npm run dev
   ```

## บัญชีเริ่มต้นจากการ Seed (`npm run seed`)
- `somying.j` / `Password123!` (ครู)
- `noppadon.i` / `Password123!` (หัวหน้าห้องเรียน)
- `suphawadee.k` / `Password123!` (หัวหน้าฝ่ายบริหารงานวิชาการ)
- `prasit.m` / `Password123!` (รองฝ่ายบริหารงานวิชาการ)
- `wichai.s` / `Password123!` (ผู้อำนวยการ)
- `admin.lsec` / `AdminPassword123!` (ผู้ดูแลระบบ)

## การตรวจสอบคุณภาพและ Deploy ขึ้น Vercel
```bash
npm run typecheck
npm run lint
npm run build
```
เมื่อ Push ขึ้น GitHub ระบบ GitHub Actions (`.github/workflows/ci.yml`) จะตรวจสอบ TypeScript, ESLint และ Production Build โดยอัตโนมัติ และสามารถเชื่อมต่อ Repository กับ Vercel ได้ทันทีโดยตั้งค่า Environment Variables ให้ครบตาม `.env.example`
