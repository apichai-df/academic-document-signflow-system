import { createClient } from '@/lib/supabase/server';
import type {
  AuditLogRecord,
  DocumentRecord,
  UserProfile,
  WorkflowRoute,
} from '@/types/database';

export async function getActiveWorkflowRoutes(): Promise<WorkflowRoute[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from('workflow_routes')
    .select('*')
    .eq('is_active', true)
    .order('created_at', { ascending: true });
  return (data as WorkflowRoute[] | null) ?? [];
}

export async function getAllWorkflowRoutes(): Promise<WorkflowRoute[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from('workflow_routes')
    .select('*')
    .order('created_at', { ascending: true });
  return (data as WorkflowRoute[] | null) ?? [];
}

export async function getDashboardDocuments(): Promise<DocumentRecord[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from('documents')
    .select(
      '*, owner:users!documents_owner_id_fkey(id, full_name, username, classroom, department), workflow_route:workflow_routes(id, code, name, document_type, allow_owner_crud), document_steps(*)'
    )
    .order('updated_at', { ascending: false })
    .limit(100);

  return (data as DocumentRecord[] | null) ?? [];
}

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
