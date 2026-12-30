import type { AppRole } from '@/src/types/database';
import type { CustomerPermissionKey } from '@/src/types/customer';

export const CUSTOMER_PERMISSION_CATALOG: Array<{
  key: CustomerPermissionKey;
  label: string;
  description: string;
}> = [
  {
    key: 'customer.dashboard.view',
    label: 'View Customer Dashboard',
    description: 'Access personal loyalty overview and summary metrics.',
  },
  {
    key: 'customer.profile.view',
    label: 'View Customer Profile',
    description: 'Read own customer profile and location details.',
  },
  {
    key: 'customer.profile.edit',
    label: 'Edit Customer Profile',
    description: 'Update permitted personal profile details and avatar.',
  },
  {
    key: 'customer.wallet.view',
    label: 'View Loyalty Wallet',
    description: 'Access own enrolled digital loyalty cards.',
  },
  {
    key: 'customer.wallet.enroll',
    label: 'Enroll in Loyalty Cards',
    description: 'Add eligible published loyalty campaigns to own wallet.',
  },
  {
    key: 'customer.campaigns.view',
    label: 'Explore Published Campaigns',
    description: 'Discover verified participating businesses and active campaigns.',
  },
  {
    key: 'customer.notifications.view',
    label: 'View Customer Notifications',
    description: 'Read own wallet and account notifications.',
  },
  {
    key: 'customer.notifications.manage',
    label: 'Manage Customer Notifications',
    description: 'Mark own notifications as read and update preferences.',
  },
];

export const DEFAULT_CUSTOMER_PERMISSIONS: CustomerPermissionKey[] =
  CUSTOMER_PERMISSION_CATALOG.map((p) => p.key);

export function hasCustomerPermission(
  roles: AppRole[],
  permission: CustomerPermissionKey
): boolean {
  if (!roles.includes('customer')) return false;
  return DEFAULT_CUSTOMER_PERMISSIONS.includes(permission);
}

export function assertCustomerPermission(
  roles: AppRole[],
  permission: CustomerPermissionKey
): void {
  if (!hasCustomerPermission(roles, permission)) {
    throw new Error('Customer authorization is required to perform this action.');
  }
}

export function isRoleForbiddenForCustomerSelfAssign(role: string): boolean {
  return role !== 'customer' && role !== 'business_owner';
}
