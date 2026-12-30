import {
  ALLOWED_LOGO_MIME_TYPES,
  MAX_LOGO_FILE_SIZE_BYTES,
  STORAGE_BUCKETS,
} from '@/src/config/constants';
import { isSupabaseConfigured, mapAuthError, supabase } from '@/src/lib/supabase/client';
import {
  getLocalSessionUserId,
  localUpdateBusiness,
  localUpdatePreferences,
  localUpdateProfile,
  readLocalDb,
} from '@/src/services/localDb';
import type {
  AppRole,
  Business,
  LanguagePreference,
  Profile,
  ThemePreference,
  UserPreferences,
} from '@/src/types/database';

function requireSupabase() {
  if (!supabase) {
    throw new Error('Supabase client is not configured.');
  }
  return supabase;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.readAsDataURL(file);
  });
}

export async function fetchUserProfile(userId: string): Promise<Profile | null> {
  if (!isSupabaseConfigured) {
    return readLocalDb().profiles.find((p) => p.id === userId) || null;
  }
  const client = requireSupabase();
  const { data, error } = await client
    .from('profiles')
    .select('id, full_name, avatar_url, created_at, updated_at')
    .eq('id', userId)
    .maybeSingle();

  if (error) throw new Error(mapAuthError(error));
  return data;
}

export async function fetchUserRoles(userId: string): Promise<AppRole[]> {
  if (!isSupabaseConfigured) {
    return readLocalDb()
      .user_roles.filter((r) => r.user_id === userId)
      .map((r) => r.role);
  }
  const client = requireSupabase();
  const { data, error } = await client
    .from('user_roles')
    .select('role')
    .eq('user_id', userId);

  if (error) throw new Error(mapAuthError(error));
  return (data || []).map((row) => row.role as AppRole);
}

export async function fetchUserPreferences(userId: string): Promise<UserPreferences | null> {
  if (!isSupabaseConfigured) {
    return readLocalDb().user_preferences.find((p) => p.user_id === userId) || null;
  }
  const client = requireSupabase();
  const { data, error } = await client
    .from('user_preferences')
    .select('user_id, theme, language, updated_at')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) throw new Error(mapAuthError(error));
  return data as UserPreferences | null;
}

export async function upsertUserPreferences(
  userId: string,
  updates: Partial<{ theme: ThemePreference; language: LanguagePreference }>
): Promise<UserPreferences> {
  if (!isSupabaseConfigured) {
    return localUpdatePreferences(userId, updates);
  }
  const client = requireSupabase();
  const { data, error } = await client
    .from('user_preferences')
    .upsert(
      {
        user_id: userId,
        ...updates,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' }
    )
    .select('user_id, theme, language, updated_at')
    .single();

  if (error) throw new Error(mapAuthError(error));
  return data as UserPreferences;
}

export async function updateProfileFullName(userId: string, fullName: string): Promise<Profile> {
  if (!isSupabaseConfigured) {
    return localUpdateProfile(userId, fullName);
  }
  const client = requireSupabase();
  const { data, error } = await client
    .from('profiles')
    .update({ full_name: fullName.trim() })
    .eq('id', userId)
    .select('id, full_name, avatar_url, created_at, updated_at')
    .single();

  if (error) throw new Error(mapAuthError(error));
  return data;
}

export async function fetchOwnedBusiness(ownerId: string): Promise<Business | null> {
  if (!isSupabaseConfigured) {
    return readLocalDb().businesses.find((b) => b.owner_id === ownerId) || null;
  }
  const client = requireSupabase();
  const { data, error } = await client
    .from('businesses')
    .select(
      'id, owner_id, business_name, business_slug, category, municipality, province, country, logo_url, description, status, created_at, updated_at'
    )
    .eq('owner_id', ownerId)
    .maybeSingle();

  if (error) throw new Error(mapAuthError(error));
  return data ? { ...(data as Business), subscription_plan: 'starter' } : null;
}

export async function fetchMemberBusiness(userId: string): Promise<Business | null> {
  if (!isSupabaseConfigured) {
    const db = readLocalDb();
    try {
      const rawExt = localStorage.getItem('sulitngani_business_ext_v1');
      if (rawExt) {
        const parsed = JSON.parse(rawExt) as {
          staff_records?: Array<{ business_id: string; user_id: string | null; status: string }>;
        };
        const active = parsed.staff_records?.find(
          (s) => s.user_id === userId && s.status === 'active'
        );
        if (active) {
          return db.businesses.find((b) => b.id === active.business_id) || null;
        }
      }
    } catch {
      // ignore
    }
    const mem = db.business_members.find((m) => m.user_id === userId);
    return mem ? db.businesses.find((b) => b.id === mem.business_id) || null : null;
  }
  const client = requireSupabase();
  const { data: staffRow, error: staffErr } = await client
    .from('business_staff_records')
    .select('business_id')
    .eq('user_id', userId)
    .eq('status', 'active')
    .maybeSingle();
  if (staffErr) throw new Error(mapAuthError(staffErr));
  if (!staffRow?.business_id) return null;

  const { data: biz, error: bizErr } = await client
    .from('businesses')
    .select(
      'id, owner_id, business_name, business_slug, category, municipality, province, country, logo_url, description, status, created_at, updated_at'
    )
    .eq('id', staffRow.business_id)
    .maybeSingle();
  if (bizErr) throw new Error(mapAuthError(bizErr));
  return biz ? { ...(biz as Business), subscription_plan: 'starter' } : null;
}

export async function updateBusinessDetails(
  businessId: string,
  updates: {
    business_name: string;
    category: string;
    municipality: string;
    description?: string | null;
    logo_url?: string | null;
  }
): Promise<Business> {
  if (!isSupabaseConfigured) {
    const actorId = getLocalSessionUserId();
    if (!actorId) throw new Error('You must be signed in.');
    return localUpdateBusiness(businessId, actorId, updates);
  }
  const client = requireSupabase();
  const { data, error } = await client
    .from('businesses')
    .update({
      business_name: updates.business_name.trim(),
      category: updates.category,
      municipality: updates.municipality,
      description: updates.description ? updates.description.trim() : null,
      ...(updates.logo_url !== undefined ? { logo_url: updates.logo_url } : {}),
    })
    .eq('id', businessId)
    .select(
      'id, owner_id, business_name, business_slug, category, municipality, province, country, logo_url, description, status, created_at, updated_at'
    )
    .single();

  if (error) throw new Error(mapAuthError(error));
  return { ...(data as Business), subscription_plan: 'starter' };
}

export async function uploadBusinessLogo(businessId: string, file: File): Promise<string> {
  if (!ALLOWED_LOGO_MIME_TYPES.includes(file.type as (typeof ALLOWED_LOGO_MIME_TYPES)[number])) {
    throw new Error('Please upload a PNG, JPG, or WebP image file.');
  }
  if (file.size > MAX_LOGO_FILE_SIZE_BYTES) {
    throw new Error('Logo image must be 2 MB or smaller.');
  }

  if (!isSupabaseConfigured) {
    const actorId = getLocalSessionUserId();
    if (!actorId) throw new Error('You must be signed in.');
    const dataUrl = await readFileAsDataUrl(file);
    const biz = readLocalDb().businesses.find((b) => b.id === businessId);
    if (!biz) throw new Error('Business not found.');
    localUpdateBusiness(businessId, actorId, {
      business_name: biz.business_name,
      category: biz.category,
      municipality: biz.municipality,
      description: biz.description,
      logo_url: dataUrl,
    });
    return dataUrl;
  }

  const client = requireSupabase();
  const ext =
    file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
  const filePath = `${businessId}/logo-${Date.now()}.${ext}`;

  const { error: uploadError } = await client.storage
    .from(STORAGE_BUCKETS.businessLogos)
    .upload(filePath, file, {
      cacheControl: '3600',
      upsert: true,
      contentType: file.type,
    });

  if (uploadError) throw new Error(mapAuthError(uploadError));

  const { data } = client.storage
    .from(STORAGE_BUCKETS.businessLogos)
    .getPublicUrl(filePath);

  if (!data?.publicUrl) {
    throw new Error('Logo uploaded, but we could not retrieve its URL.');
  }

  const { error: dbError } = await client
    .from('businesses')
    .update({ logo_url: data.publicUrl })
    .eq('id', businessId);

  if (dbError) throw new Error(mapAuthError(dbError));
  return data.publicUrl;
}

export async function completeUserOnboarding(params: {
  role: 'customer' | 'business_owner';
  fullName?: string;
  businessName?: string;
  category?: string;
  municipality?: string;
}): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.rpc('complete_onboarding', {
    p_role: params.role,
    p_full_name: params.fullName ?? null,
    p_business_name: params.businessName ?? null,
    p_category: params.category ?? null,
    p_municipality: params.municipality ?? null,
    p_province: 'Marinduque',
    p_country: 'Philippines',
  });

  if (error) throw new Error(mapAuthError(error));
}

export function getDashboardPathForRoles(roles: AppRole[]): string {
  if (roles.includes('super_admin')) return '/admin/dashboard';
  if (roles.includes('business_owner')) return '/business/dashboard';
  if (roles.includes('staff')) return '/business/scanner';
  if (roles.includes('customer')) return '/customer/dashboard';
  return '/auth/callback';
}
