-- =============================================================================
-- LSEC Academic DocFlow — Supabase PostgreSQL Schema, Indexes, RLS & Storage
-- ศูนย์การศึกษาพิเศษ ประจำจังหวัดลำพูน
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- -----------------------------------------------------------------------------
-- 1. ROLES TABLE
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL,
  name_th TEXT NOT NULL,
  description TEXT,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.roles (code, name_th, description, sort_order) VALUES
  ('parent', 'ผู้ปกครอง', 'ผู้ปกครองนักเรียน (ขั้นตอนการรับรองร่วม)', 1),
  ('teacher', 'ครู', 'ครูผู้สอนเจ้าของเอกสารวิชาการ', 2),
  ('homeroom_lead', 'หัวหน้าห้องเรียน', 'หัวหน้าห้องเรียนผู้กลั่นกรองเบื้องต้น', 3),
  ('academic_head', 'หัวหน้าฝ่ายบริหารงานวิชาการ', 'หัวหน้าฝ่ายบริหารงานวิชาการผู้กลั่นกรองมาตรฐาน', 4),
  ('deputy_academic', 'รองฝ่ายบริหารงานวิชาการ', 'รองผู้อำนวยการฝ่ายบริหารงานวิชาการผู้พิจารณาเห็นชอบ', 5),
  ('director', 'ผู้อำนวยการ', 'ผู้อำนวยการสถานศึกษาผู้อนุมัติขั้นสุดท้าย', 6),
  ('admin', 'ผู้ดูแลระบบ', 'ผู้ดูแลระบบและกำหนดเส้นทางอนุมัติ (ไม่สามารถส่งเอกสารเข้าคิวได้)', 7)
ON CONFLICT (code) DO UPDATE SET
  name_th = EXCLUDED.name_th,
  description = EXCLUDED.description,
  sort_order = EXCLUDED.sort_order;

-- -----------------------------------------------------------------------------
-- 2. USERS TABLE (Linked to auth.users)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  phone TEXT DEFAULT '',
  department TEXT NOT NULL DEFAULT 'ศูนย์การศึกษาพิเศษ ประจำจังหวัดลำพูน',
  classroom TEXT DEFAULT '',
  role_code TEXT NOT NULL REFERENCES public.roles(code),
  can_submit BOOLEAN NOT NULL DEFAULT true,
  can_read BOOLEAN NOT NULL DEFAULT true,
  can_update BOOLEAN NOT NULL DEFAULT true,
  can_delete BOOLEAN NOT NULL DEFAULT false,
  notify_new_doc BOOLEAN NOT NULL DEFAULT true,
  notify_returned BOOLEAN NOT NULL DEFAULT true,
  notify_completed BOOLEAN NOT NULL DEFAULT false,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT admin_cannot_submit CHECK (role_code <> 'admin' OR can_submit = false)
);

CREATE INDEX IF NOT EXISTS idx_users_username ON public.users (username);
CREATE INDEX IF NOT EXISTS idx_users_role_code ON public.users (role_code);
CREATE INDEX IF NOT EXISTS idx_users_department ON public.users (department);

-- -----------------------------------------------------------------------------
-- 3. WORKFLOW ROUTES TABLE
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.workflow_routes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  document_type TEXT NOT NULL,
  steps JSONB NOT NULL DEFAULT '[]'::jsonb,
  allow_all_submit BOOLEAN NOT NULL DEFAULT true,
  allow_owner_crud BOOLEAN NOT NULL DEFAULT true,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_workflow_routes_code ON public.workflow_routes (code);
CREATE INDEX IF NOT EXISTS idx_workflow_routes_active ON public.workflow_routes (is_active);

-- -----------------------------------------------------------------------------
-- 4. DOCUMENTS TABLE
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  doc_code TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  document_type TEXT NOT NULL,
  student_name TEXT DEFAULT '',
  academic_year TEXT NOT NULL DEFAULT '2569',
  semester TEXT NOT NULL DEFAULT '2/2569',
  department TEXT NOT NULL DEFAULT 'งานการศึกษาพิเศษ ระดับปฐมวัย',
  classroom TEXT DEFAULT 'ห้องเรียน 1/2',
  owner_id UUID NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  workflow_route_id UUID NOT NULL REFERENCES public.workflow_routes(id) ON DELETE RESTRICT,
  current_step_order INT NOT NULL DEFAULT 1,
  total_steps INT NOT NULL DEFAULT 1,
  current_role_code TEXT NOT NULL REFERENCES public.roles(code),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'returned', 'completed')),
  pdf_storage_path TEXT,
  signed_pdf_storage_path TEXT,
  return_reason TEXT,
  returned_by_name TEXT,
  returned_at TIMESTAMPTZ,
  due_date TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_documents_owner_status ON public.documents (owner_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_documents_current_role_status ON public.documents (current_role_code, status, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_documents_doc_code ON public.documents (doc_code);
CREATE INDEX IF NOT EXISTS idx_documents_term ON public.documents (academic_year, semester);
CREATE INDEX IF NOT EXISTS idx_documents_student_name ON public.documents (student_name);
CREATE INDEX IF NOT EXISTS idx_documents_created_at ON public.documents (created_at DESC);

-- -----------------------------------------------------------------------------
-- 5. DOCUMENT STEPS TABLE
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.document_steps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID NOT NULL REFERENCES public.documents(id) ON DELETE CASCADE,
  step_order INT NOT NULL,
  role_code TEXT NOT NULL REFERENCES public.roles(code),
  role_name_th TEXT NOT NULL,
  rule_description TEXT DEFAULT 'ต้องลากวางลายเซ็นบน PDF',
  status TEXT NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'current', 'approved', 'returned')),
  actor_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  actor_name TEXT,
  acted_at TIMESTAMPTZ,
  comment TEXT,
  UNIQUE (document_id, step_order)
);

CREATE INDEX IF NOT EXISTS idx_document_steps_doc ON public.document_steps (document_id, step_order);
CREATE INDEX IF NOT EXISTS idx_document_steps_role_status ON public.document_steps (role_code, status);

-- -----------------------------------------------------------------------------
-- 6. SIGNATURES TABLE (Personal Vault + Document Placements)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.signatures (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  document_id UUID REFERENCES public.documents(id) ON DELETE CASCADE,
  step_id UUID REFERENCES public.document_steps(id) ON DELETE SET NULL,
  label TEXT NOT NULL,
  source_type TEXT NOT NULL CHECK (source_type IN ('draw', 'upload')),
  storage_path TEXT NOT NULL,
  is_default BOOLEAN NOT NULL DEFAULT false,
  page_number INT NOT NULL DEFAULT 1,
  pos_x NUMERIC(8, 2),
  pos_y NUMERIC(8, 2),
  width NUMERIC(8, 2) DEFAULT 160,
  height NUMERIC(8, 2) DEFAULT 64,
  date_stamp_x NUMERIC(8, 2),
  date_stamp_y NUMERIC(8, 2),
  signed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_signatures_user_vault ON public.signatures (user_id, created_at DESC) WHERE document_id IS NULL;
CREATE INDEX IF NOT EXISTS idx_signatures_document ON public.signatures (document_id, page_number) WHERE document_id IS NOT NULL;

-- -----------------------------------------------------------------------------
-- 7. AUDIT LOGS TABLE
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID REFERENCES public.documents(id) ON DELETE SET NULL,
  doc_code TEXT NOT NULL,
  document_title TEXT NOT NULL,
  student_name TEXT DEFAULT '',
  academic_year TEXT NOT NULL DEFAULT '2569',
  actor_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  actor_name TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  action_type TEXT NOT NULL CHECK (action_type IN ('submit', 'approve', 'return', 'complete', 'edit', 'delete', 'notify', 'workflow', 'user')),
  action_label TEXT NOT NULL,
  note TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_doc_created ON public.audit_logs (document_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON public.audit_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_academic_year ON public.audit_logs (academic_year, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_doc_code ON public.audit_logs (doc_code);

-- -----------------------------------------------------------------------------
-- 8. TRIGGERS FOR updated_at
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_users_updated_at ON public.users;
CREATE TRIGGER trg_users_updated_at
  BEFORE UPDATE ON public.users
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_workflow_routes_updated_at ON public.workflow_routes;
CREATE TRIGGER trg_workflow_routes_updated_at
  BEFORE UPDATE ON public.workflow_routes
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_documents_updated_at ON public.documents;
CREATE TRIGGER trg_documents_updated_at
  BEFORE UPDATE ON public.documents
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 9. SECURITY DEFINER HELPERS FOR RLS & LOGIN LOOKUP
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_login_email_by_username(p_username TEXT)
RETURNS TEXT
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT email
  FROM public.users
  WHERE lower(username) = lower(trim(p_username))
    AND is_active = true
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.get_login_email_by_username(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_login_email_by_username(TEXT) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role_code FROM public.users WHERE id = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.current_user_can_submit()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE((SELECT can_submit AND role_code <> 'admin' AND is_active FROM public.users WHERE id = auth.uid() LIMIT 1), false);
$$;

CREATE OR REPLACE FUNCTION public.current_user_classroom()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE((SELECT classroom FROM public.users WHERE id = auth.uid() LIMIT 1), '');
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE((SELECT role_code = 'admin' AND is_active FROM public.users WHERE id = auth.uid() LIMIT 1), false);
$$;

CREATE OR REPLACE FUNCTION public.is_executive_reviewer()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE((SELECT role_code IN ('academic_head', 'deputy_academic', 'director', 'admin') AND is_active FROM public.users WHERE id = auth.uid() LIMIT 1), false);
$$;

CREATE OR REPLACE FUNCTION public.can_access_document(p_doc_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.documents d
    WHERE d.id = p_doc_id
      AND (
        d.owner_id = auth.uid()
        OR public.is_executive_reviewer()
        OR d.current_role_code = public.current_user_role()
        OR EXISTS (
          SELECT 1 FROM public.document_steps ds
          WHERE ds.document_id = d.id
            AND (
              ds.actor_id = auth.uid()
              OR ds.role_code = public.current_user_role()
            )
        )
        OR (
          public.current_user_role() = 'homeroom_lead'
          AND d.classroom = public.current_user_classroom()
        )
      )
  );
$$;

-- -----------------------------------------------------------------------------
-- 10. ENABLE ROW LEVEL SECURITY (RLS)
-- -----------------------------------------------------------------------------
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workflow_routes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.document_steps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.signatures ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- ROLES Policies
DROP POLICY IF EXISTS roles_select_authenticated ON public.roles;
CREATE POLICY roles_select_authenticated ON public.roles
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS roles_admin_all ON public.roles;
CREATE POLICY roles_admin_all ON public.roles
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- USERS Policies
DROP POLICY IF EXISTS users_select_authenticated ON public.users;
CREATE POLICY users_select_authenticated ON public.users
  FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.is_executive_reviewer() OR role_code <> 'admin');

DROP POLICY IF EXISTS users_update_self_or_admin ON public.users;
CREATE POLICY users_update_self_or_admin ON public.users
  FOR UPDATE TO authenticated
  USING (id = auth.uid() OR public.is_admin())
  WITH CHECK (id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS users_insert_admin ON public.users;
CREATE POLICY users_insert_admin ON public.users
  FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS users_delete_admin ON public.users;
CREATE POLICY users_delete_admin ON public.users
  FOR DELETE TO authenticated
  USING (public.is_admin());

-- WORKFLOW_ROUTES Policies
DROP POLICY IF EXISTS workflow_routes_select ON public.workflow_routes;
CREATE POLICY workflow_routes_select ON public.workflow_routes
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS workflow_routes_admin_write ON public.workflow_routes;
CREATE POLICY workflow_routes_admin_write ON public.workflow_routes
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- DOCUMENTS Policies
DROP POLICY IF EXISTS documents_select_policy ON public.documents;
CREATE POLICY documents_select_policy ON public.documents
  FOR SELECT TO authenticated
  USING (
    owner_id = auth.uid()
    OR public.is_executive_reviewer()
    OR current_role_code = public.current_user_role()
    OR (
      public.current_user_role() = 'homeroom_lead'
      AND classroom = public.current_user_classroom()
    )
    OR public.can_access_document(id)
  );

DROP POLICY IF EXISTS documents_insert_policy ON public.documents;
CREATE POLICY documents_insert_policy ON public.documents
  FOR INSERT TO authenticated
  WITH CHECK (
    owner_id = auth.uid()
    AND public.current_user_role() <> 'admin'
    AND public.current_user_can_submit() = true
  );

DROP POLICY IF EXISTS documents_update_policy ON public.documents;
CREATE POLICY documents_update_policy ON public.documents
  FOR UPDATE TO authenticated
  USING (
    public.is_admin()
    OR (owner_id = auth.uid() AND EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.can_update = true))
    OR current_role_code = public.current_user_role()
  )
  WITH CHECK (
    public.is_admin()
    OR owner_id = auth.uid()
    OR public.can_access_document(id)
  );

DROP POLICY IF EXISTS documents_delete_policy ON public.documents;
CREATE POLICY documents_delete_policy ON public.documents
  FOR DELETE TO authenticated
  USING (
    public.is_admin()
    OR (owner_id = auth.uid() AND EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.can_delete = true))
  );

-- DOCUMENT_STEPS Policies
DROP POLICY IF EXISTS document_steps_select_policy ON public.document_steps;
CREATE POLICY document_steps_select_policy ON public.document_steps
  FOR SELECT TO authenticated
  USING (public.can_access_document(document_id));

DROP POLICY IF EXISTS document_steps_insert_policy ON public.document_steps;
CREATE POLICY document_steps_insert_policy ON public.document_steps
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.documents d
      WHERE d.id = document_id AND d.owner_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS document_steps_update_policy ON public.document_steps;
CREATE POLICY document_steps_update_policy ON public.document_steps
  FOR UPDATE TO authenticated
  USING (
    public.is_admin()
    OR role_code = public.current_user_role()
    OR EXISTS (
      SELECT 1 FROM public.documents d
      WHERE d.id = document_id AND d.owner_id = auth.uid()
    )
  );

-- SIGNATURES Policies
DROP POLICY IF EXISTS signatures_select_policy ON public.signatures;
CREATE POLICY signatures_select_policy ON public.signatures
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR public.is_admin()
    OR (document_id IS NOT NULL AND public.can_access_document(document_id))
  );

DROP POLICY IF EXISTS signatures_insert_policy ON public.signatures;
CREATE POLICY signatures_insert_policy ON public.signatures
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS signatures_update_policy ON public.signatures;
CREATE POLICY signatures_update_policy ON public.signatures
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS signatures_delete_policy ON public.signatures;
CREATE POLICY signatures_delete_policy ON public.signatures
  FOR DELETE TO authenticated
  USING (user_id = auth.uid() OR public.is_admin());

-- AUDIT_LOGS Policies
DROP POLICY IF EXISTS audit_logs_select_policy ON public.audit_logs;
CREATE POLICY audit_logs_select_policy ON public.audit_logs
  FOR SELECT TO authenticated
  USING (
    public.is_executive_reviewer()
    OR actor_id = auth.uid()
    OR (document_id IS NOT NULL AND public.can_access_document(document_id))
  );

DROP POLICY IF EXISTS audit_logs_insert_policy ON public.audit_logs;
CREATE POLICY audit_logs_insert_policy ON public.audit_logs
  FOR INSERT TO authenticated
  WITH CHECK (actor_id = auth.uid() OR public.is_admin());

-- -----------------------------------------------------------------------------
-- 11. PRIVATE STORAGE BUCKETS & POLICIES
-- -----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('academic-pdfs', 'academic-pdfs', false, 20971520, ARRAY['application/pdf']),
  ('user-signatures', 'user-signatures', false, 2097152, ARRAY['image/png', 'image/jpeg', 'image/webp'])
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Storage RLS Policies (authenticated upload/read; signed URLs used for delivery)
DROP POLICY IF EXISTS storage_pdfs_select ON storage.objects;
CREATE POLICY storage_pdfs_select ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'academic-pdfs');

DROP POLICY IF EXISTS storage_pdfs_insert ON storage.objects;
CREATE POLICY storage_pdfs_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'academic-pdfs'
    AND public.current_user_role() <> 'admin'
  );

DROP POLICY IF EXISTS storage_pdfs_update ON storage.objects;
CREATE POLICY storage_pdfs_update ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'academic-pdfs');

DROP POLICY IF EXISTS storage_pdfs_delete ON storage.objects;
CREATE POLICY storage_pdfs_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'academic-pdfs');

DROP POLICY IF EXISTS storage_sigs_select ON storage.objects;
CREATE POLICY storage_sigs_select ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'user-signatures');

DROP POLICY IF EXISTS storage_sigs_insert ON storage.objects;
CREATE POLICY storage_sigs_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'user-signatures'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS storage_sigs_delete ON storage.objects;
CREATE POLICY storage_sigs_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'user-signatures'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );
