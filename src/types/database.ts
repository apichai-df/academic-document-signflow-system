export type RoleCode =
  | 'parent'
  | 'teacher'
  | 'homeroom_lead'
  | 'academic_head'
  | 'deputy_academic'
  | 'director'
  | 'admin';

export type DocumentStatus = 'pending' | 'returned' | 'completed';
export type StepStatus = 'waiting' | 'current' | 'approved' | 'returned';
export type AuditActionType =
  | 'submit'
  | 'approve'
  | 'return'
  | 'complete'
  | 'edit'
  | 'delete'
  | 'notify'
  | 'workflow'
  | 'user';

export interface RoleRecord {
  id: string;
  code: RoleCode;
  name_th: string;
  description: string | null;
  sort_order: number;
}

export interface UserProfile {
  id: string;
  username: string;
  full_name: string;
  email: string;
  phone: string;
  department: string;
  classroom: string;
  role_code: RoleCode;
  can_submit: boolean;
  can_read: boolean;
  can_update: boolean;
  can_delete: boolean;
  notify_new_doc: boolean;
  notify_returned: boolean;
  notify_completed: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface WorkflowStepConfig {
  step_order: number;
  role_code: RoleCode;
  role_name_th: string;
  rule: string;
}

export interface WorkflowRoute {
  id: string;
  code: string;
  name: string;
  document_type: string;
  steps: WorkflowStepConfig[];
  allow_all_submit: boolean;
  allow_owner_crud: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface DocumentRecord {
  id: string;
  doc_code: string;
  title: string;
  document_type: string;
  student_name: string;
  academic_year: string;
  semester: string;
  department: string;
  classroom: string;
  owner_id: string;
  workflow_route_id: string;
  current_step_order: number;
  total_steps: number;
  current_role_code: RoleCode;
  status: DocumentStatus;
  pdf_storage_path: string | null;
  signed_pdf_storage_path: string | null;
  return_reason: string | null;
  returned_by_name: string | null;
  returned_at: string | null;
  due_date: string | null;
  created_at: string;
  updated_at: string;
  owner?: Pick<UserProfile, 'id' | 'full_name' | 'username' | 'classroom' | 'department'> | null;
  workflow_route?: Pick<WorkflowRoute, 'id' | 'code' | 'name' | 'document_type' | 'allow_owner_crud'> | null;
  document_steps?: DocumentStepRecord[];
}

export interface DocumentStepRecord {
  id: string;
  document_id: string;
  step_order: number;
  role_code: RoleCode;
  role_name_th: string;
  rule_description: string;
  status: StepStatus;
  actor_id: string | null;
  actor_name: string | null;
  acted_at: string | null;
  comment: string | null;
}

export interface SignatureRecord {
  id: string;
  user_id: string;
  document_id: string | null;
  step_id: string | null;
  label: string;
  source_type: 'draw' | 'upload';
  storage_path: string;
  is_default: boolean;
  page_number: number;
  pos_x: number | null;
  pos_y: number | null;
  width: number;
  height: number;
  date_stamp_x: number | null;
  date_stamp_y: number | null;
  signed_at: string | null;
  created_at: string;
  signedUrl?: string | null;
}

export interface AuditLogRecord {
  id: string;
  document_id: string | null;
  doc_code: string;
  document_title: string;
  student_name: string;
  academic_year: string;
  actor_id: string | null;
  actor_name: string;
  actor_role: string;
  action_type: AuditActionType;
  action_label: string;
  note: string;
  created_at: string;
}
