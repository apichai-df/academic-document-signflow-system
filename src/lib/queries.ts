import { cache } from 'react';
import { createClient } from '@/lib/supabase/server';
import type {
  AuditLogRecord,
  DocumentRecord,
  UserProfile,
  WorkflowRoute,
} from '@/types/database';

export const getActiveWorkflowRoutes = cache(async (): Promise<WorkflowRoute[]> => {
  const supabase = await createClient();
  const { data } = await supabase
    .from('workflow_routes')
    .select('id, code, name, document_type, steps, allow_all_submit, allow_owner_crud, is_active, created_at, updated_at')
    .eq('is_active', true)
    .order('created_at', { ascending: true });
  return (data as WorkflowRoute[] | null) ?? [];
});

export const getAllWorkflowRoutes = cache(async (): Promise<WorkflowRoute[]> => {
  const supabase = await createClient();
  const { data } = await supabase
    .from('workflow_routes')
    .select('id, code, name, document_type, steps, allow_all_submit, allow_owner_crud, is_active, created_at, updated_at')
    .order('created_at', { ascending: true });
  return (data as WorkflowRoute[] | null) ?? [];
});

export const getDashboardDocuments = cache(async (): Promise<DocumentRecord[]> => {
  const supabase = await createClient();
  const { data } = await supabase
    .from('documents')
    .select(
      'id, doc_code, title, document_type, student_name, academic_year, semester, department, classroom, owner_id, workflow_route_id, current_step_order, total_steps, current_role_code, status, pdf_storage_path, signed_pdf_storage_path, return_reason, returned_by_name, returned_at, due_date, created_at, updated_at, owner:users!documents_owner_id_fkey(id, full_name, username, classroom, department), workflow_route:workflow_routes(id, code, name, document_type, allow_owner_crud), document_steps(id, document_id, step_order, role_code, role_name_th, rule_description, status, actor_id, actor_name, acted_at, comment)'
    )
    .order('updated_at', { ascending: false })
    .limit(50);

  return (data as DocumentRecord[] | null) ?? [];
});

export async function getInitialAuditLogs(limit = 50): Promise<{
  logs: AuditLogRecord[];
  total: number;
}> {
  const supabase = await createClient();
  const { data, count } = await supabase
    .from('audit_logs')
    .select('*', { count: 'exact' })
    .order('created_at', { ascending: false })
    .range(0, limit - 1);

  return {
    logs: (data as AuditLogRecord[] | null) ?? [],
    total: count ?? 0,
  };
}

export async function getAdminUsersInitial(): Promise<{
  users: UserProfile[];
  total: number;
}> {
  const supabase = await createClient();
  const { data, count } = await supabase
    .from('users')
    .select('*', { count: 'exact' })
    .order('created_at', { ascending: false })
    .range(0, 49);

  return {
    users: (data as UserProfile[] | null) ?? [],
    total: count ?? 0,
  };
}
