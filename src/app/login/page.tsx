import { redirect } from 'next/navigation';
import { LoginForm } from '@/components/LoginForm';
import { getCurrentUserProfile } from '@/lib/auth';
import { ROLE_DASHBOARD_PATH } from '@/lib/roles';
import { isSupabaseConfigured } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export default async function LoginPage() {
  const profile = await getCurrentUserProfile();
  if (profile) {
    redirect(ROLE_DASHBOARD_PATH[profile.role_code] || '/dashboard');
  }

  return <LoginForm supabaseReady={isSupabaseConfigured()} />;
}
