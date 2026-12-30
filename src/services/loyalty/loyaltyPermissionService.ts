import {
  resolveActorBusinessAccess,
} from '@/src/services/businessStore';
import type { LoyaltyPermissionKey } from '@/src/types/loyalty';

export interface LoyaltyAccessContext {
  isOwner: boolean;
  actorName: string;
  businessName: string;
  businessStatus: 'pending' | 'active' | 'suspended';
  permissions: string[];
  can: (permission: LoyaltyPermissionKey) => boolean;
}

/**
 * Resolves the actor's authorized loyalty permissions for a business
 * without trusting any client-supplied role claim.
 */
export function getLoyaltyAccess(actorId: string, businessId: string): LoyaltyAccessContext {
  const access = resolveActorBusinessAccess(actorId, businessId);
  return {
    isOwner: access.isOwner,
    actorName: access.actorName,
    businessName: access.businessName,
    businessStatus: access.businessStatus,
    permissions: access.permissions,
    can: (permission: LoyaltyPermissionKey) =>
      access.isOwner || access.permissions.includes(permission),
  };
}

export function assertLoyaltyPermission(
  actorId: string,
  businessId: string,
  permission: LoyaltyPermissionKey,
  options?: { allowWhenSuspended?: boolean }
): LoyaltyAccessContext {
  const ctx = getLoyaltyAccess(actorId, businessId);
  if (!options?.allowWhenSuspended && ctx.businessStatus === 'suspended') {
    throw new Error(
      'This business is currently suspended. Loyalty campaign changes are temporarily blocked.'
    );
  }
  if (!ctx.can(permission)) {
    throw new Error('Your business role does not have permission to perform this action.');
  }
  return ctx;
}
