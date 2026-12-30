import { useState } from 'react';
import { Check, Gift, Plus, Trash2, Power, QrCode, CreditCard } from 'lucide-react';
import { BusinessLayout } from '@/src/components/layout/DashboardLayouts';
import { Card } from '@/src/components/ui/Card';
import { Input, Select, Textarea } from '@/src/components/ui/FormControls';
import { Button } from '@/src/components/ui/Button';
import { EmptyState, ErrorState, PageHeader, StatusLabel } from '@/src/components/ui/Feedback';
import { Modal } from '@/src/components/ui/Modal';
import { QRCodeDisplay } from '@/src/components/branding/QRCodeDisplay';
import { useAuth } from '@/src/contexts/AuthContext';
import { useLocalDb } from '@/src/hooks/useLocalDb';
import { useToast } from '@/src/contexts/ToastContext';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import {
  localCreateLoyaltyProgram,
  localDeleteLoyaltyProgram,
  localToggleLoyaltyProgram,
} from '@/src/services/localDb';
import type { CardTheme, LoyaltyCardProgram } from '@/src/types/database';
import { cn } from '@/src/lib/utilities/helpers';

export const CARD_THEME_STYLES: Record<CardTheme, { bg: string; border: string; stampFilled: string; label: string }> = {
  emerald: {
    bg: 'bg-[#087F5B] text-white',
    border: 'border-[#064E3B]/40',
    stampFilled: 'bg-[#D1FAE5] text-[#052E26]',
    label: 'SulitNgani Emerald',
  },
  forest: {
    bg: 'bg-[#052E26] text-white',
    border: 'border-[#087F5B]/40',
    stampFilled: 'bg-[#F5B942] text-[#052E26]',
    label: 'Deep Forest',
  },
  gold: {
    bg: 'bg-[#6B4E16] text-white',
    border: 'border-[#F5B942]/40',
    stampFilled: 'bg-[#F5B942] text-[#052E26]',
    label: 'Warm Gold',
  },
  slate: {
    bg: 'bg-[#1E293B] text-white',
    border: 'border-[#334155]',
    stampFilled: 'bg-white text-[#0F172A]',
    label: 'Classic Slate',
  },
};

export function BusinessCardsPage() {
  const { user, business } = useAuth();
  const db = useLocalDb();
  const { showToast } = useToast();

  const [designerOpen, setDesignerOpen] = useState(false);
  const [qrProgram, setQrProgram] = useState<LoyaltyCardProgram | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [targetStamps, setTargetStamps] = useState(10);
  const [rewardTitle, setRewardTitle] = useState('');
  const [rewardDescription, setRewardDescription] = useState('');
  const [cardTheme, setCardTheme] = useState<CardTheme>('emerald');
  const [branchId, setBranchId] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  useDocumentMeta({
    title: 'Loyalty Card Designer | SulitNgani',
    description: 'Create and manage digital stamp cards for your customers.',
    noIndex: true,
  });

  const programs = business
    ? db.loyalty_programs.filter((p) => p.business_id === business.id)
    : [];
  const branches = business
    ? db.branches.filter((b) => b.business_id === business.id)
    : [];

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !business) return;
    setError(null);
    if (title.trim().length < 2 || rewardTitle.trim().length < 2) {
      setError('Please enter both a card title and reward title.');
      return;
    }
    try {
      localCreateLoyaltyProgram(user.id, business.id, {
        title,
        description: description || 'Collect stamps on every qualified purchase.',
        target_stamps: targetStamps,
        reward_title: rewardTitle,
        reward_description: rewardDescription || rewardTitle,
        card_theme: cardTheme,
        branch_id: branchId || null,
        expiry_days: null,
      });
      setTitle('');
      setDescription('');
      setTargetStamps(10);
      setRewardTitle('');
      setRewardDescription('');
      setDesignerOpen(false);
      showToast({
        type: 'success',
        title: 'Loyalty card created',
        description: 'Customers can now join using the card join code or Explore Directory.',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create loyalty card.');
    }
  };

  const previewStyle = CARD_THEME_STYLES[cardTheme];

  return (
    <BusinessLayout
      breadcrumbs={[
        { label: 'Business', to: '/business/dashboard' },
        { label: 'Loyalty Cards' },
      ]}
    >
      <div className="space-y-8">
        <PageHeader
          title="Digital Loyalty Card Designer"
          description="Design stamp cards, configure rewards, and share join QR codes with customers."
          action={
            business && (
              <Button variant="primary" size="sm" onClick={() => setDesignerOpen(true)} leftIcon={<Plus className="w-4 h-4" />}>
                Create Loyalty Card
              </Button>
            )
          }
        />

        {programs.length === 0 ? (
          <EmptyState
            icon={<CreditCard className="w-6 h-6" />}
            title="No loyalty cards yet"
            description="Create your first digital stamp card so customers can join and start earning rewards."
            action={
              business && (
                <Button variant="primary" size="sm" onClick={() => setDesignerOpen(true)}>
                  Design First Card
                </Button>
              )
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {programs.map((prog) => {
              const style = CARD_THEME_STYLES[prog.card_theme] || CARD_THEME_STYLES.emerald;
              const enrolledCount = db.enrollments.filter((e) => e.program_id === prog.id).length;
              return (
                <Card key={prog.id} className="space-y-4">
                  <div className={cn('rounded-[16px] p-5 border space-y-4', style.bg, style.border)}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs opacity-80 truncate">{business?.business_name}</p>
                        <h2 className="text-lg font-bold tracking-tight truncate">{prog.title}</h2>
                      </div>
                      <span className="font-mono text-xs font-semibold px-2.5 py-1 rounded-md bg-black/25 shrink-0">
                        {prog.join_code}
                      </span>
                    </div>
                    <div className="grid grid-cols-5 gap-2">
                      {Array.from({ length: prog.target_stamps }, (_, i) => (
                        <div
                          key={i}
                          className={cn(
                            'aspect-square rounded-[9px] flex items-center justify-center text-[11px] font-semibold tabular-nums',
                            i < 2
                              ? style.stampFilled
                              : 'bg-black/20 border border-dashed border-white/35 text-white/75'
                          )}
                        >
                          {i === prog.target_stamps - 1 ? (
                            <Gift className="w-3.5 h-3.5" />
                          ) : i < 2 ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            i + 1
                          )}
                        </div>
                      ))}
                    </div>
                    <p className="text-xs opacity-90">
                      Reward: <strong>{prog.reward_title}</strong> ({prog.target_stamps} stamps)
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-3">
                      <StatusLabel status={prog.is_active ? 'active' : 'suspended'} />
                      <span className="text-[#64748B] dark:text-[#94ABA0] tabular-nums">
                        {enrolledCount} enrolled
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button size="sm" variant="secondary" onClick={() => setQrProgram(prog)} leftIcon={<QrCode className="w-3.5 h-3.5" />}>
                        Join QR
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => user && localToggleLoyaltyProgram(user.id, prog.id)}
                        leftIcon={<Power className="w-3.5 h-3.5" />}
                      >
                        {prog.is_active ? 'Pause' : 'Enable'}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          if (!user) return;
                          localDeleteLoyaltyProgram(user.id, prog.id);
                          showToast({ type: 'info', title: 'Loyalty card deleted' });
                        }}
                        aria-label="Delete loyalty card"
                      >
                        <Trash2 className="w-4 h-4 text-[#DC2626]" />
                      </Button>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Designer Modal */}
      <Modal
        open={designerOpen}
        onClose={() => setDesignerOpen(false)}
        title="Design New Loyalty Card"
        description="Configure stamps, reward, and visual theme with a live card preview."
        maxWidth="lg"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {error && <ErrorState description={error} />}

          {/* Live Preview */}
          <div className={cn('rounded-[14px] p-4 border space-y-3', previewStyle.bg, previewStyle.border)}>
            <div className="flex justify-between items-center gap-2">
              <div className="min-w-0">
                <p className="text-[11px] opacity-80 truncate">{business?.business_name || 'Your Business'}</p>
                <p className="text-base font-bold truncate">{title || 'Card Title'}</p>
              </div>
              <span className="text-xs font-semibold tabular-nums shrink-0">{targetStamps} stamps</span>
            </div>
            <p className="text-xs opacity-90">
              Reward: <strong>{rewardTitle || 'Your Reward Here'}</strong>
            </p>
          </div>

          <Input
            label="Card title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Coffee Lover Stamp Card"
            required
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Target stamps (3–15)"
              type="number"
              min={3}
              max={15}
              value={targetStamps}
              onChange={(e) => setTargetStamps(Number(e.target.value))}
              required
            />
            <Select
              label="Card color theme"
              value={cardTheme}
              onChange={(e) => setCardTheme(e.target.value as CardTheme)}
              options={Object.entries(CARD_THEME_STYLES).map(([value, cfg]) => ({
                value,
                label: cfg.label,
              }))}
            />
          </div>

          <Input
            label="Reward title"
            value={rewardTitle}
            onChange={(e) => setRewardTitle(e.target.value)}
            placeholder="e.g., Free Iced Latte"
            required
          />

          <Textarea
            label="Rules / description (optional)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="1 stamp per ₱100 purchase."
          />

          {branches.length > 0 && (
            <Select
              label="Branch scope"
              value={branchId}
              onChange={(e) => setBranchId(e.target.value)}
              options={[
                { value: '', label: 'All branches' },
                ...branches.map((b) => ({ value: b.id, label: b.branch_name })),
              ]}
            />
          )}

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" onClick={() => setDesignerOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Publish Card
            </Button>
          </div>
        </form>
      </Modal>

      {/* Join QR Modal */}
      <Modal
        open={Boolean(qrProgram)}
        onClose={() => setQrProgram(null)}
        title={qrProgram?.title || 'Card Join QR'}
        description="Customers can enter this join code in their wallet to add this card."
        maxWidth="sm"
      >
        {qrProgram && (
          <div className="flex flex-col items-center py-2">
            <QRCodeDisplay
              value={qrProgram.join_code}
              label={qrProgram.join_code}
              sublabel="Share at your counter"
              size={180}
            />
          </div>
        )}
      </Modal>
    </BusinessLayout>
  );
}
