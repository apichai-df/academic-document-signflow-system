import { cache } from 'react';
import { redirect } from 'next/navigation';
import { createAdminClient, createClient, isSupabaseConfigured } from '@/lib/supabase/server';
import { ROLE_DASHBOARD_PATH } from '@/lib/roles';
import type { RoleCode, UserProfile } from '@/types/database';

export const getCurrentUserProfile = cache(async (): Promise<UserProfile | null> => {
  if (!isSupabaseConfigured()) {
    return null;
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: profile } = await supabase
    .from('users')
    .select('*')
    .eq('id', user.id)
    .single();

  return (profile as UserProfile | null) ?? null;
});

export async function requireUserProfile(allowedRoles?: RoleCode[]): Promise<UserProfile> {
  const profile = await getCurrentUserProfile();
  if (!profile || !profile.is_active) {
    redirect('/login');
  }

  if (allowedRoles && !allowedRoles.includes(profile.role_code)) {
    redirect(ROLE_DASHBOARD_PATH[profile.role_code] || '/dashboard');
  }

  return profile;
}

export async function createSignedStorageUrl(
  bucket: 'academic-pdfs' | 'user-signatures',
  path: string | null | undefined,
  expiresInSeconds = 3600
): Promise<string | null> {
  if (!path || !isSupabaseConfigured()) return null;

  try {
    const hasServiceKey = Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);
    const client = hasServiceKey ? createAdminClient() : await createClient();
    const { data, error } = await client.storage
      .from(bucket)
      .createSignedUrl(path, expiresInSeconds);
    if (error) return null;
    return data.signedUrl;
  } catch {
    return null;
  }
}
