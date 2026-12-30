import { useState } from 'react';
import { Copy, Mail, Plus, XCircle } from 'lucide-react';
import { BusinessDashboardLayout } from '@/src/components/layout/BusinessDashboardLayout';
import { Card, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/Card';
import { Input, Select } from '@/src/components/ui/FormControls';
import { Button } from '@/src/components/ui/Button';
import { EmptyState, ErrorState } from '@/src/components/ui/Feedback';
import { formatManilaDateTime } from '@/src/components/business/BusinessBadges';
import { useAuth } from '@/src/contexts/AuthContext';
import { useToast } from '@/src/contexts/ToastContext';
import { useLocalDb } from '@/src/hooks/useLocalDb';
import { useBusinessStore } from '@/src/hooks/useBusinessStore';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import {
  acceptStaffInvitationByToken,
  BUSINESS_STAFF_ROLE_LABELS,
  createStaffInvitation,
  getActivePlanAndLimits,
  revokeStaffInvitation,
} from '@/src/services/businessStore';
import type { BusinessStaffRole } from '@/src/types/database';

export function BusinessStaffInvitationsPage() {
  const { user, profile, business } = useAuth();
  const { showToast } = useToast();
  const db = useLocalDb();
  const bStore = useBusinessStore();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<Exclude<BusinessStaffRole, 'business_owner'>>('cashier');
  const [branchId, setBranchId] = useState('');
  const [createdToken, setCreatedToken] = useState<{ email: string; token: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [acceptToken, setAcceptToken] = useState('');

  useDocumentMeta({
    title: 'Staff Invitations | SulitNgani Business',
    description: 'Create, revoke, and manage single-use expiring staff invitations.',
    noIndex: true,
  });

  if (!business || !user) return null;

  const branches = db.branches.filter((b) => b.business_id === business.id);
  const invitations = bStore.invitations.filter((i) => i.business_id === business.id);
  const planInfo = getActivePlanAndLimits(business.id);
  const atLimit = planInfo.staffUsed + planInfo.pendingInvitesCount >= planInfo.plan.max_staff;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      const { rawToken } = await createStaffInvitation({
        actorId: user.id,
        businessId: business.id,
        fullName,
        email,
        role,
        branchId: branchId || branches[0]?.id || null,
      });
      setCreatedToken({ email: email.trim().toLowerCase(), token: rawToken });
      setFullName('');
      setEmail('');
      showToast({
        type: 'success',
        title: 'Invitation token generated',
        description: 'Copy the one-time token below and share it securely with your staff member.',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create invitation.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRevoke = (invId: string) => {
    try {
      revokeStaffInvitation(user.id, business.id, invId);
      showToast({ type: 'info', title: 'Invitation revoked' });
    } catch (err) {
      showToast({ type: 'error', title: 'Failed', description: err instanceof Error ? err.message : 'Error.' });
    }
  };

  const handleAccept = async () => {
    if (!acceptToken.trim()) return;
    try {
      const member = await acceptStaffInvitationByToken({
        rawToken: acceptToken,
        acceptingUserId: user.id,
        acceptingEmail: user.email,
        acceptingName: profile?.full_name || user.email,
      });
      setAcceptToken('');
      showToast({
        type: 'success',
        title: 'Invitation accepted!',
        description: `Joined as ${BUSINESS_STAFF_ROLE_LABELS[member.role]}.`,
      });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Cannot accept token',
        description: err instanceof Error ? err.message : 'Invalid token.',
      });
    }
  };

  return (
    <BusinessDashboardLayout
      breadcrumbs={[
        { label: 'Business', to: '/business/dashboard' },
        { label: 'Staff Members', to: '/business/staff' },
        { label: 'Invitations' },
      ]}
    >
      <div className="space-y-6">
        <div className="space-y-1 pb-5 border-b border-[#E2E8E4] dark:border-[#233830]">
          <h1 className="text-2xl font-bold tracking-tight text-[#14251F] dark:text-[#EDF4F0]">
            Staff Invitations
          </h1>
          <p className="text-sm text-[#64748B] dark:text-[#94ABA0]">
            Create single-use, expiring (7-day) hashed invitation tokens within your {planInfo.plan.name} plan quota ({planInfo.staffUsed + planInfo.pendingInvitesCount}/{planInfo.plan.max_staff} seats).
          </p>
        </div>

        {/* Honest Email Delivery Limitation Notice */}
        <div className="p-4 rounded-[12px] border border-[#F59E0B]/40 bg-[#FFFBEB] dark:bg-[#261D0D] text-xs text-[#78350F] dark:text-[#FEF3C7]">
          <strong>Operator Delivery Notice:</strong> Automated email delivery is not configured yet in local mode. Invitations are <strong>not emailed automatically</strong>—copy the one-time token generated below and share it securely with the invited staff member. Only SHA-256 token hashes are stored.
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
          {/* Create Invitation Form */}
          <Card className="lg:col-span-2 space-y-4">
            <CardHeader className="mb-0">
              <CardTitle>Create Invitation</CardTitle>
              <CardDescription>Business owners can never assign Super Admin privileges.</CardDescription>
            </CardHeader>

            {error && <ErrorState description={error} />}

            <form onSubmit={(e) => void handleCreate(e)} className="space-y-3">
              <Input label="Staff Full Name" required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="e.g., Maria Santos" />
              <Input label="Email Address" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="staff@example.com" />
              <Select
                label="Business Role"
                value={role}
                onChange={(e) => setRole(e.target.value as Exclude<BusinessStaffRole, 'business_owner'>)}
                options={[
                  { value: 'branch_manager', label: 'Branch Manager' },
                  { value: 'cashier', label: 'Cashier' },
                  { value: 'staff', label: 'Staff' },
                  { value: 'viewer', label: 'Viewer (Read-only)' },
                ]}
              />
              <Select
                label="Assigned Branch"
                value={branchId || branches[0]?.id || ''}
                onChange={(e) => setBranchId(e.target.value)}
                options={
                  branches.length > 0
                    ? branches.map((b) => ({ value: b.id, label: b.branch_name }))
                    : [{ value: '', label: 'No branches yet' }]
                }
              />
              <Button type="submit" variant="primary" fullWidth loading={submitting} disabled={atLimit} leftIcon={<Plus className="w-4 h-4" />}>
                {atLimit ? 'Staff Seat Limit Reached' : 'Generate Secure Invitation'}
              </Button>
            </form>

            {createdToken && (
              <div className="p-3.5 rounded-[12px] border border-[#087F5B]/40 bg-[#D1FAE5]/30 dark:bg-[#132920] space-y-2 text-xs">
                <p className="font-bold text-[#064E3B] dark:text-[#A7F3D0]">
                  One-time token for {createdToken.email}
                </p>
                <p className="font-mono break-all bg-white dark:bg-[#0F1C18] p-2 rounded border border-[#E2E8E4] dark:border-[#233830]">
                  {createdToken.token}
                </p>
                <Button
                  size="sm"
                  variant="outline"
                  leftIcon={<Copy className="w-3.5 h-3.5" />}
                  onClick={() => {
                    void navigator.clipboard?.writeText(createdToken.token);
                    showToast({ type: 'success', title: 'Token copied' });
                  }}
                >
                  Copy Token
                </Button>
              </div>
            )}
          </Card>

          {/* Invitation History */}
          <div className="lg:col-span-3 space-y-6">
            <Card className="p-0 overflow-hidden">
              <div className="p-5 border-b border-[#E2E8E4] dark:border-[#233830]">
                <CardTitle>Issued Invitations ({invitations.length})</CardTitle>
                <CardDescription>Pending, accepted, expired, and revoked records</CardDescription>
              </div>
              {invitations.length === 0 ? (
                <div className="p-6">
                  <EmptyState
                    icon={<Mail className="w-5 h-5" />}
                    title="No invitations issued yet"
                    description="Create your first staff invitation using the form."
                    className="border-0 bg-transparent py-8"
                  />
                </div>
              ) : (
                <div className="divide-y divide-[#EEF2EF] dark:divide-[#1E312A]">
                  {invitations.map((inv) => {
                    const branch = inv.branch_id ? db.branches.find((b) => b.id === inv.branch_id) : null;
                    const isExpired = inv.status === 'pending' && new Date(inv.expires_at).getTime() < Date.now();
                    const effectiveStatus = isExpired ? 'expired' : inv.status;
                    return (
                      <div key={inv.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-0.5 min-w-0">
                          <p className="text-sm font-semibold text-[#14251F] dark:text-[#EDF4F0]">
                            {inv.full_name}
                            <span className="ml-2 text-xs font-normal text-[#64748B]">({inv.email})</span>
                          </p>
                          <p className="text-xs text-[#64748B] dark:text-[#94ABA0]">
                            {BUSINESS_STAFF_ROLE_LABELS[inv.role]}
                            {branch ? ` · ${branch.branch_name}` : ''} · Expires {formatManilaDateTime(inv.expires_at)}
                          </p>
                          <p
                            className={`text-[11px] font-bold uppercase ${
                              effectiveStatus === 'accepted'
                                ? 'text-[#15803D]'
                                : effectiveStatus === 'pending'
                                  ? 'text-[#D97706]'
                                  : 'text-[#64748B]'
                            }`}
                          >
                            {effectiveStatus}
                          </p>
                        </div>
                        {effectiveStatus === 'pending' && (
                          <Button
                            variant="outline"
                            size="sm"
                            leftIcon={<XCircle className="w-3.5 h-3.5 text-[#DC2626]" />}
                            onClick={() => handleRevoke(inv.id)}
                          >
                            Revoke
                          </Button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>

            {/* Token acceptance verifier (requires email match) */}
            <Card className="space-y-3">
              <CardHeader className="mb-0">
                <CardTitle>Accept Invitation Token</CardTitle>
                <CardDescription>
                  Signed-in users can redeem a single-use token issued to their exact email address ({user.email}).
                </CardDescription>
              </CardHeader>
              <div className="flex flex-col sm:flex-row gap-2">
                <Input
                  placeholder="Paste single-use invitation token..."
                  value={acceptToken}
                  onChange={(e) => setAcceptToken(e.target.value)}
                />
                <Button variant="outline" size="sm" onClick={() => void handleAccept()} disabled={!acceptToken.trim()}>
                  Verify &amp; Join
                </Button>
              </div>
            </Card>
          </div>
        </div>
      </div>
    </BusinessDashboardLayout>
  );
}
