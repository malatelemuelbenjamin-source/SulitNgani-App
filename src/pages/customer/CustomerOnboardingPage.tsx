import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, Compass, MapPin, ShieldCheck, Wallet } from 'lucide-react';
import { Logo } from '@/src/components/branding/Logo';
import { Button } from '@/src/components/ui/Button';
import { Input, Select } from '@/src/components/ui/FormControls';
import { ErrorState } from '@/src/components/ui/Feedback';
import { useAuth } from '@/src/contexts/AuthContext';
import { useToast } from '@/src/contexts/ToastContext';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import {
  fetchAvailableMunicipalities,
  getAvailableMunicipalitiesSync,
  getCustomerProfileSync,
  updateCustomerProfile,
  type MunicipalityOption,
} from '@/src/services/customer/customerProfileService';
import { APP_TAGLINE } from '@/src/config/constants';

const STEPS = [
  { id: 1, label: 'Welcome' },
  { id: 2, label: 'Personal info' },
  { id: 3, label: 'Location' },
  { id: 4, label: 'How it works' },
  { id: 5, label: 'Ready' },
] as const;

export function CustomerOnboardingPage() {
  const navigate = useNavigate();
  const { user, profile, isLocalMode, refreshAccount } = useAuth();
  const { showToast } = useToast();

  const [step, setStep] = useState(1);
  const [municipalities, setMunicipalities] = useState<MunicipalityOption[]>(() =>
    getAvailableMunicipalitiesSync()
  );
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [municipality, setMunicipality] = useState('');
  const [barangay, setBarangay] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useDocumentMeta({
    title: 'Welcome to SulitNgani | Onboarding',
    description: 'Set up your SulitNgani customer loyalty wallet.',
    noIndex: true,
  });

  useEffect(() => {
    void fetchAvailableMunicipalities()
      .then((rows) => {
        if (rows.length > 0) setMunicipalities(rows);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!user) return;
    const existing = getCustomerProfileSync(user.id);
    setFullName(existing?.full_name || profile?.full_name || '');
    setPhone(existing?.phone || '');
    setMunicipality(existing?.municipality_name || 'Boac');
    setBarangay(existing?.barangay || '');
  }, [user, profile]);

  const handleNext = () => {
    setError(null);
    if (step === 2 && fullName.trim().length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (step === 2 && phone.trim() && !/^[0-9+\-\s()]{7,25}$/.test(phone.trim())) {
      setError('Please enter a valid phone number or leave it blank.');
      return;
    }
    if (step === 3 && !municipality.trim()) {
      setError('Please select your municipality.');
      return;
    }
    setStep((s) => Math.min(5, s + 1));
  };

  const handleComplete = async () => {
    if (!user) return;
    setError(null);
    setSaving(true);
    try {
      const selected = municipalities.find((m) => m.name === municipality);
      await updateCustomerProfile({
        userId: user.id,
        fullName: fullName.trim() || profile?.full_name || 'SulitNgani Member',
        municipalityId: selected?.id ?? null,
        municipalityName: municipality || 'Boac',
        provinceName: selected?.province || 'Marinduque',
        barangay: barangay.trim() || null,
        phone: phone.trim() || null,
        onboardingCompleted: true,
        notify: false,
      });
      await refreshAccount();
      showToast({
        type: 'success',
        title: 'You are all set!',
        description: 'Welcome to My SulitNgani.',
      });
      navigate('/customer/dashboard', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save onboarding details.');
    } finally {
      setSaving(false);
    }
  };

  const muniOptions = municipalities.map((m) => ({
    value: m.name,
    label: `${m.name}, ${m.province}`,
  }));

  return (
    <div className="min-h-screen bg-[#F7F9F7] dark:bg-[#0B1512] text-[#14251F] dark:text-[#EDF4F0] flex flex-col">
      <header className="h-[64px] border-b border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#111E19] px-4 sm:px-8 flex items-center justify-between">
        <Logo size="sm" />
        <div className="flex items-center gap-3">
          {isLocalMode && (
            <span className="text-xs text-[#64748B] dark:text-[#8BA399]">Local dev storage</span>
          )}
          <span className="text-xs font-semibold tabular-nums text-[#087F5B] dark:text-[#34D399]">
            Step {step} of {STEPS.length}
          </span>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-[540px] rounded-[24px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#111E19] p-6 sm:p-8 space-y-7 shadow-sm">
          {/* Progress bar */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-[#64748B] dark:text-[#8BA399]">
              <span>{STEPS[step - 1].label}</span>
              <span className="tabular-nums">{Math.round((step / STEPS.length) * 100)}%</span>
            </div>
            <div className="h-1.5 rounded-full bg-[#E8EFEA] dark:bg-[#1B2F27] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#087F5B] transition-all duration-300 motion-reduce:transition-none"
                style={{ width: `${(step / STEPS.length) * 100}%` }}
              />
            </div>
          </div>

          {error && <ErrorState description={error} />}

          {step === 1 && (
            <div className="space-y-4 text-center py-2">
              <div className="w-14 h-14 rounded-[18px] bg-[#D1FAE5] dark:bg-[#1A3B2E] text-[#087F5B] dark:text-[#34D399] flex items-center justify-center mx-auto">
                <Wallet className="w-7 h-7" aria-hidden="true" />
              </div>
              <div className="space-y-2">
                <h1 className="text-2xl font-bold tracking-tight">Welcome to SulitNgani!</h1>
                <p className="text-sm text-[#475569] dark:text-[#A9BCB3] leading-relaxed max-w-md mx-auto">
                  Collect digital loyalty cards from participating businesses and enjoy rewards as you shop.
                </p>
                <p className="text-xs font-semibold text-[#087F5B] dark:text-[#34D399] pt-1">
                  {APP_TAGLINE}
                </p>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div className="space-y-1">
                <h1 className="text-xl font-bold tracking-tight">Personal Information</h1>
                <p className="text-sm text-[#64748B] dark:text-[#94ABA0]">
                  Confirm how your name appears in your loyalty wallet. Phone number is optional.
                </p>
              </div>
              <Input
                label="Full name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                placeholder="Your full name"
              />
              <Input
                label="Phone number (optional)"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="09XX XXX XXXX"
                helperText="You can skip this and add it later in your profile."
              />
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-[#087F5B] dark:text-[#34D399]">
                  <MapPin className="w-4 h-4" aria-hidden="true" />
                  <span className="text-xs font-semibold">Privacy-friendly location</span>
                </div>
                <h1 className="text-xl font-bold tracking-tight">Choose your municipality</h1>
                <p className="text-sm text-[#64748B] dark:text-[#94ABA0]">
                  We only ask for your municipality (and optional barangay) to help you find nearby participating shops. No GPS required.
                </p>
              </div>
              <Select
                label="Municipality"
                value={municipality}
                onChange={(e) => setMunicipality(e.target.value)}
                options={muniOptions}
                placeholder="Select municipality"
                required
              />
              <Input
                label="Barangay (optional)"
                value={barangay}
                onChange={(e) => setBarangay(e.target.value)}
                placeholder="e.g. Poblacion"
              />
            </div>
          )}

          {step === 4 && (
            <div className="space-y-5">
              <div className="space-y-1">
                <h1 className="text-xl font-bold tracking-tight">How Digital Loyalty Cards Work</h1>
                <p className="text-sm text-[#64748B] dark:text-[#94ABA0]">
                  Keep every participating local business card safely inside one digital wallet.
                </p>
              </div>

              <div className="space-y-3">
                {[
                  {
                    icon: Compass,
                    title: '01. Discover verified businesses',
                    desc: 'Browse participating shops across active municipalities and view their published loyalty programs.',
                  },
                  {
                    icon: Wallet,
                    title: '02. Add cards to your wallet',
                    desc: 'Save any eligible card to My Loyalty Wallet. New cards start with 0 stamps and preserve original reward rules.',
                  },
                  {
                    icon: ShieldCheck,
                    title: '03. Earn stamps in upcoming releases',
                    desc: 'In-store QR scanning, stamp issuance, and reward redemption are coming in Phase 6.',
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.title}
                      className="flex items-start gap-3.5 rounded-[14px] border border-[#E2E8E4] dark:border-[#233830] p-4"
                    >
                      <div className="w-9 h-9 rounded-[10px] bg-[#D1FAE5]/70 dark:bg-[#1A3B2E] text-[#087F5B] dark:text-[#34D399] flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4" aria-hidden="true" />
                      </div>
                      <div className="space-y-0.5">
                        <h3 className="text-sm font-semibold">{item.title}</h3>
                        <p className="text-xs text-[#64748B] dark:text-[#94ABA0] leading-relaxed">
                          {item.desc}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {step === 5 && (
            <div className="space-y-4 text-center py-2">
              <div className="w-14 h-14 rounded-[18px] bg-[#D1FAE5] dark:bg-[#1A3B2E] text-[#087F5B] dark:text-[#34D399] flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-7 h-7" aria-hidden="true" />
              </div>
              <div className="space-y-1.5">
                <h1 className="text-2xl font-bold tracking-tight">Ready to explore!</h1>
                <p className="text-sm text-[#64748B] dark:text-[#94ABA0] max-w-sm mx-auto leading-relaxed">
                  Your account in <strong className="text-[#14251F] dark:text-[#EDF4F0]">{municipality}</strong> is ready. Enter your dashboard to discover participating businesses.
                </p>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#E2E8E4] dark:border-[#233830]">
            {step > 1 ? (
              <Button
                variant="outline"
                onClick={() => setStep((s) => Math.max(1, s - 1))}
                leftIcon={<ArrowLeft className="w-4 h-4" />}
              >
                Back
              </Button>
            ) : (
              <button
                type="button"
                onClick={() => void handleComplete()}
                className="text-xs font-medium text-[#64748B] dark:text-[#8BA399] hover:text-[#14251F] dark:hover:text-[#EDF4F0] cursor-pointer"
              >
                Skip setup
              </button>
            )}

            {step < 5 ? (
              <Button
                variant="primary"
                onClick={handleNext}
                rightIcon={<ArrowRight className="w-4 h-4" />}
              >
                Continue
              </Button>
            ) : (
              <Button
                variant="primary"
                loading={saving}
                onClick={() => void handleComplete()}
                rightIcon={<ArrowRight className="w-4 h-4" />}
              >
                Enter Customer Dashboard
              </Button>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
