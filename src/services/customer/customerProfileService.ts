import {
  ALLOWED_LOGO_MIME_TYPES,
  DEFAULT_PROVINCE,
  MARINDUQUE_MUNICIPALITIES,
  MAX_LOGO_FILE_SIZE_BYTES,
} from '@/src/config/constants';
import { isSupabaseConfigured, mapAuthError, supabase } from '@/src/lib/supabase/client';
import { readAdminStore } from '@/src/services/adminStore';
import { readLocalDb, localUpdateProfile } from '@/src/services/localDb';
import { sanitizePlainText } from '@/src/services/loyalty/loyaltyValidationService';
import {
  genCustomerEntityId,
  getCustomerDataMode,
  readLocalCustomerPreferences,
  readLocalCustomerProfiles,
  readLocalDeletionRequests,
  writeLocalCustomerPreferences,
  writeLocalCustomerProfiles,
  writeLocalDeletionRequests,
} from '@/src/services/customer/customerStorage';
import { createCustomerNotification } from '@/src/services/customer/customerNotificationService';
import type {
  CustomerDeletionRequest,
  CustomerNotificationSettings,
  CustomerPreferences,
  CustomerProfile,
} from '@/src/types/customer';

export const CUSTOMER_AVATARS_BUCKET = 'customer-avatars';

export interface MunicipalityOption {
  id: string | null;
  name: string;
  province: string;
}

function requireSupabase() {
  if (!supabase) {
    throw new Error('Supabase is not configured. Check your environment variables.');
  }
  return supabase;
}

/**
 * Loads active municipalities from Phase 2 configuration so the platform
 * is ready to scale nationwide beyond Marinduque.
 */
export function getAvailableMunicipalitiesSync(): MunicipalityOption[] {
  const admin = readAdminStore();
  const active = admin.municipalities.filter((m) => m.is_active);
  if (active.length > 0) {
    return active.map((m) => ({
      id: m.id,
      name: m.name,
      province: m.province_name || DEFAULT_PROVINCE,
    }));
  }
  return MARINDUQUE_MUNICIPALITIES.map((name) => ({
    id: null,
    name,
    province: DEFAULT_PROVINCE,
  }));
}

export async function fetchAvailableMunicipalities(): Promise<MunicipalityOption[]> {
  if (getCustomerDataMode() === 'supabase') {
    const client = requireSupabase();
    const { data, error } = await client
      .from('municipalities')
      .select('id, name, province_id, provinces(name)')
      .eq('is_active', true)
      .order('name', { ascending: true });
    if (error) throw new Error(mapAuthError(error));
    return (data || []).map((row) => {
      const provObj = row.provinces as { name?: string } | { name?: string }[] | null;
      const provinceName = Array.isArray(provObj)
        ? provObj[0]?.name || DEFAULT_PROVINCE
        : provObj?.name || DEFAULT_PROVINCE;
      return {
        id: String(row.id),
        name: String(row.name),
        province: provinceName,
      };
    });
  }
  return getAvailableMunicipalitiesSync();
}

export function getCustomerProfileSync(userId: string): CustomerProfile | null {
  return readLocalCustomerProfiles().find((p) => p.user_id === userId) || null;
}

export async function fetchCustomerProfile(userId: string): Promise<CustomerProfile | null> {
  if (getCustomerDataMode() === 'supabase') {
    const client = requireSupabase();
    const { data, error } = await client
      .from('customer_profiles')
      .select(
        'id, user_id, full_name, avatar_url, municipality_id, municipality_name, province_name, barangay, phone, onboarding_completed, terms_accepted_at, created_at, updated_at'
      )
      .eq('user_id', userId)
      .maybeSingle();
    if (error) throw new Error(mapAuthError(error));
    return data as CustomerProfile | null;
  }
  return getCustomerProfileSync(userId);
}

export function ensureLocalCustomerProfile(params: {
  userId: string;
  fullName: string;
  municipalityName?: string;
  municipalityId?: string | null;
  provinceName?: string;
  barangay?: string | null;
  phone?: string | null;
  onboardingCompleted?: boolean;
  termsAcceptedAt?: string | null;
}): CustomerProfile {
  const profiles = readLocalCustomerProfiles();
  const existing = profiles.find((p) => p.user_id === params.userId);
  if (existing) return existing;

  const now = new Date().toISOString();
  const municipalities = getAvailableMunicipalitiesSync();
  const matched = params.municipalityName
    ? municipalities.find((m) => m.name.toLowerCase() === params.municipalityName!.toLowerCase())
    : undefined;

  const created: CustomerProfile = {
    id: genCustomerEntityId(),
    user_id: params.userId,
    full_name: sanitizePlainText(params.fullName, 100) || 'SulitNgani Member',
    avatar_url: null,
    municipality_id: params.municipalityId ?? matched?.id ?? null,
    municipality_name: sanitizePlainText(params.municipalityName || matched?.name || 'Boac', 100),
    province_name: sanitizePlainText(params.provinceName || matched?.province || DEFAULT_PROVINCE, 100),
    barangay: params.barangay ? sanitizePlainText(params.barangay, 100) : null,
    phone: params.phone ? sanitizePlainText(params.phone, 25) : null,
    onboarding_completed: Boolean(params.onboardingCompleted),
    terms_accepted_at: params.termsAcceptedAt ?? now,
    created_at: now,
    updated_at: now,
  };
  profiles.unshift(created);
  writeLocalCustomerProfiles(profiles);

  // Ensure default customer preferences exist
  const prefs = readLocalCustomerPreferences();
  if (!prefs.some((p) => p.customer_id === params.userId)) {
    prefs.unshift({
      id: genCustomerEntityId(),
      customer_id: params.userId,
      notification_preferences: {
        card_updates: true,
        campaign_status: true,
        account_security: true,
      },
      preferred_municipality_id: created.municipality_id,
      preferred_municipality_name: created.municipality_name,
      created_at: now,
      updated_at: now,
    });
    writeLocalCustomerPreferences(prefs);
  }

  return created;
}

export async function updateCustomerProfile(params: {
  userId: string;
  fullName: string;
  municipalityId?: string | null;
  municipalityName: string;
  provinceName?: string;
  barangay?: string | null;
  phone?: string | null;
  avatarUrl?: string | null;
  onboardingCompleted?: boolean;
  notify?: boolean;
}): Promise<CustomerProfile> {
  const cleanName = sanitizePlainText(params.fullName, 100);
  if (cleanName.length < 2) {
    throw new Error('Full name must be at least 2 characters.');
  }
  const cleanMunicipality = sanitizePlainText(params.municipalityName, 100);
  if (!cleanMunicipality) {
    throw new Error('Please select your municipality.');
  }
  const cleanPhone = params.phone ? sanitizePlainText(params.phone, 25) : null;
  if (cleanPhone && !/^[0-9+\-\s()]{7,25}$/.test(cleanPhone)) {
    throw new Error('Please enter a valid phone number.');
  }
  const cleanBarangay = params.barangay ? sanitizePlainText(params.barangay, 100) : null;
  const cleanProvince = sanitizePlainText(params.provinceName || DEFAULT_PROVINCE, 100);
  const now = new Date().toISOString();

  if (getCustomerDataMode() === 'supabase') {
    const client = requireSupabase();
    const { data, error } = await client
      .from('customer_profiles')
      .upsert(
        {
          user_id: params.userId,
          full_name: cleanName,
          municipality_id: params.municipalityId ?? null,
          municipality_name: cleanMunicipality,
          province_name: cleanProvince,
          barangay: cleanBarangay,
          phone: cleanPhone,
          ...(params.avatarUrl !== undefined ? { avatar_url: params.avatarUrl } : {}),
          ...(params.onboardingCompleted !== undefined
            ? { onboarding_completed: params.onboardingCompleted }
            : {}),
          updated_at: now,
        },
        { onConflict: 'user_id' }
      )
      .select(
        'id, user_id, full_name, avatar_url, municipality_id, municipality_name, province_name, barangay, phone, onboarding_completed, terms_accepted_at, created_at, updated_at'
      )
      .single();
    if (error) throw new Error(mapAuthError(error));

    await client.from('profiles').update({ full_name: cleanName }).eq('id', params.userId);
    if (params.notify !== false) {
      await createCustomerNotification({
        customerId: params.userId,
        type: 'profile_updated',
        title: 'Profile updated',
        message: 'Your customer profile details have been saved.',
        relatedEntityId: String(data.id),
      });
    }
    return data as CustomerProfile;
  }

  // Local mode: never allows role/privilege changes
  const profiles = readLocalCustomerProfiles();
  const idx = profiles.findIndex((p) => p.user_id === params.userId);
  let next: CustomerProfile;
  if (idx >= 0) {
    next = {
      ...profiles[idx],
      full_name: cleanName,
      municipality_id: params.municipalityId ?? profiles[idx].municipality_id,
      municipality_name: cleanMunicipality,
      province_name: cleanProvince,
      barangay: cleanBarangay,
      phone: cleanPhone,
      ...(params.avatarUrl !== undefined ? { avatar_url: params.avatarUrl } : {}),
      ...(params.onboardingCompleted !== undefined
        ? { onboarding_completed: params.onboardingCompleted }
        : {}),
      updated_at: now,
    };
    profiles[idx] = next;
  } else {
    next = {
      id: genCustomerEntityId(),
      user_id: params.userId,
      full_name: cleanName,
      avatar_url: params.avatarUrl ?? null,
      municipality_id: params.municipalityId ?? null,
      municipality_name: cleanMunicipality,
      province_name: cleanProvince,
      barangay: cleanBarangay,
      phone: cleanPhone,
      onboarding_completed: Boolean(params.onboardingCompleted),
      terms_accepted_at: now,
      created_at: now,
      updated_at: now,
    };
    profiles.unshift(next);
  }
  writeLocalCustomerProfiles(profiles);

  // Sync display name to base profiles table (never changes roles)
  if (readLocalDb().profiles.some((p) => p.id === params.userId)) {
    localUpdateProfile(params.userId, cleanName);
  }

  if (params.notify !== false) {
    await createCustomerNotification({
      customerId: params.userId,
      type: 'profile_updated',
      title: 'Profile updated',
      message: 'Your customer profile details have been saved.',
      relatedEntityId: next.id,
    });
  }

  return next;
}

export async function uploadCustomerAvatar(userId: string, file: File): Promise<string> {
  if (!ALLOWED_LOGO_MIME_TYPES.includes(file.type as (typeof ALLOWED_LOGO_MIME_TYPES)[number])) {
    throw new Error('Only PNG, JPG, or WebP images are accepted.');
  }
  if (file.size > MAX_LOGO_FILE_SIZE_BYTES) {
    throw new Error('Profile photo must be 2 MB or smaller.');
  }

  if (isSupabaseConfigured) {
    const client = requireSupabase();
    const ext =
      file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
    const filePath = `${userId}/avatar-${Date.now()}.${ext}`;
    const { error: uploadError } = await client.storage
      .from(CUSTOMER_AVATARS_BUCKET)
      .upload(filePath, file, {
        cacheControl: '3600',
        upsert: true,
        contentType: file.type,
      });
    if (uploadError) throw new Error(mapAuthError(uploadError));
    const { data } = client.storage
      .from(CUSTOMER_AVATARS_BUCKET)
      .getPublicUrl(filePath);
    if (!data?.publicUrl) throw new Error('Could not retrieve uploaded avatar URL.');
    return data.publicUrl;
  }

  if (file.size > 350 * 1024) {
    throw new Error(
      'In local development mode, please upload a compact photo under 350 KB (2 MB supported once Supabase Storage is connected).'
    );
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.readAsDataURL(file);
  });
}

export function getCustomerPreferencesSync(userId: string): CustomerPreferences {
  const existing = readLocalCustomerPreferences().find((p) => p.customer_id === userId);
  if (existing) return existing;
  const now = new Date().toISOString();
  return {
    id: `default-${userId}`,
    customer_id: userId,
    notification_preferences: {
      card_updates: true,
      campaign_status: true,
      account_security: true,
    },
    preferred_municipality_id: null,
    preferred_municipality_name: null,
    created_at: now,
    updated_at: now,
  };
}

export async function updateCustomerPreferences(params: {
  userId: string;
  notificationPreferences: CustomerNotificationSettings;
  preferredMunicipalityId?: string | null;
  preferredMunicipalityName?: string | null;
}): Promise<CustomerPreferences> {
  const now = new Date().toISOString();
  if (getCustomerDataMode() === 'supabase') {
    const client = requireSupabase();
    const { data, error } = await client
      .from('customer_preferences')
      .upsert(
        {
          customer_id: params.userId,
          notification_preferences: params.notificationPreferences,
          preferred_municipality_id: params.preferredMunicipalityId ?? null,
          preferred_municipality_name: params.preferredMunicipalityName ?? null,
          updated_at: now,
        },
        { onConflict: 'customer_id' }
      )
      .select(
        'id, customer_id, notification_preferences, preferred_municipality_id, preferred_municipality_name, created_at, updated_at'
      )
      .single();
    if (error) throw new Error(mapAuthError(error));
    return data as CustomerPreferences;
  }

  const all = readLocalCustomerPreferences();
  const idx = all.findIndex((p) => p.customer_id === params.userId);
  const next: CustomerPreferences = {
    id: idx >= 0 ? all[idx].id : genCustomerEntityId(),
    customer_id: params.userId,
    notification_preferences: { ...params.notificationPreferences },
    preferred_municipality_id:
      params.preferredMunicipalityId !== undefined
        ? params.preferredMunicipalityId
        : idx >= 0
          ? all[idx].preferred_municipality_id
          : null,
    preferred_municipality_name:
      params.preferredMunicipalityName !== undefined
        ? params.preferredMunicipalityName
        : idx >= 0
          ? all[idx].preferred_municipality_name
          : null,
    created_at: idx >= 0 ? all[idx].created_at : now,
    updated_at: now,
  };
  if (idx >= 0) all[idx] = next;
  else all.unshift(next);
  writeLocalCustomerPreferences(all);
  return next;
}

export function getCustomerDeletionRequestSync(userId: string): CustomerDeletionRequest | null {
  return (
    readLocalDeletionRequests().find(
      (r) => r.user_id === userId && r.status !== 'cancelled'
    ) || null
  );
}

/**
 * Records an honest account deletion request without falsely claiming
 * automated erasure has already executed.
 */
export async function submitCustomerDeletionRequest(params: {
  userId: string;
  reason: string;
}): Promise<CustomerDeletionRequest> {
  const cleanReason = sanitizePlainText(params.reason, 400);
  if (cleanReason.length < 5) {
    throw new Error('Please briefly state your reason for requesting account deletion.');
  }
  const now = new Date().toISOString();

  if (getCustomerDataMode() === 'supabase') {
    const client = requireSupabase();
    const { data, error } = await client
      .from('customer_deletion_requests')
      .insert({
        user_id: params.userId,
        reason: cleanReason,
        status: 'requested',
        requested_at: now,
      })
      .select('id, user_id, reason, status, requested_at')
      .single();
    if (error) throw new Error(mapAuthError(error));
    return data as CustomerDeletionRequest;
  }

  const all = readLocalDeletionRequests();
  const existing = all.find((r) => r.user_id === params.userId && r.status === 'requested');
  if (existing) {
    throw new Error('You already have a pending account deletion request.');
  }
  const req: CustomerDeletionRequest = {
    id: genCustomerEntityId(),
    user_id: params.userId,
    reason: cleanReason,
    status: 'requested',
    requested_at: now,
  };
  all.unshift(req);
  writeLocalDeletionRequests(all);

  await createCustomerNotification({
    customerId: params.userId,
    type: 'account_deletion_requested',
    title: 'Account deletion request recorded',
    message:
      'Your request has been logged for review. No records have been erased automatically.',
    relatedEntityId: req.id,
  });

  return req;
}
