import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ChevronDown,
  Coffee,
  Croissant,
  Utensils,
  ShoppingBag,
  Scissors,
  Sparkles,
  Shirt,
  Droplets,
  Soup,
  Store,
  CreditCard,
  Wallet,
  LayoutGrid,
  Check,
} from 'lucide-react';
import { PublicLayout } from '@/src/components/layout/PublicLayout';
import { LoyaltyCardPreview } from '@/src/components/branding/LoyaltyCardPreview';
import { Button } from '@/src/components/ui/Button';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import { BRAND_IMAGES, MARINDUQUE_MUNICIPALITIES } from '@/src/config/constants';
import { cn } from '@/src/lib/utilities/helpers';

const BENEFITS = [
  {
    icon: CreditCard,
    title: 'Digital Stamp Cards',
    description:
      'Replace fragile paper punch cards with structured digital loyalty cards that reflect your business brand and reward rules.',
  },
  {
    icon: Wallet,
    title: 'Customer Reward Wallet',
    description:
      'Customers keep their participating local businesses and future stamp cards organized in one accessible browser-based wallet.',
  },
  {
    icon: LayoutGrid,
    title: 'Business Management',
    description:
      'Manage your business identity, logo, category, and municipality location from one dedicated workspace built to grow with future tools.',
  },
] as const;

const HOW_IT_WORKS_STEPS = [
  {
    number: '01',
    title: 'Business creates a loyalty card',
    description:
      'Register your local business and establish your profile foundation. Custom card design launches in an upcoming phase.',
  },
  {
    number: '02',
    title: 'Customer joins the loyalty program',
    description:
      'Shoppers register a free SulitNgani account from their phone or desktop browser without needing an app store download.',
  },
  {
    number: '03',
    title: 'Customer collects digital stamps',
    description:
      'QR code scanning and verified digital stamping will be enabled in later development phases for fast counter check-ins.',
  },
  {
    number: '04',
    title: 'Customer unlocks rewards',
    description:
      'Completed cards progress toward customer rewards, with full redemption tracking arriving in Phase 7.',
  },
] as const;

const BUSINESS_BENEFITS = [
  'Reduce dependence on paper stamp cards',
  'Organize customer loyalty programs',
  'Customize business branding',
  'Manage loyalty campaigns',
  'Encourage repeat purchases',
  'Track rewards',
] as const;

const CATEGORIES = [
  { name: 'Coffee Shops', icon: Coffee },
  { name: 'Bakeries', icon: Croissant },
  { name: 'Restaurants', icon: Utensils },
  { name: 'Retail Stores', icon: ShoppingBag },
  { name: 'Barber Shops', icon: Scissors },
  { name: 'Beauty Salons', icon: Sparkles },
  { name: 'Laundry Shops', icon: Shirt },
  { name: 'Water Refilling Stations', icon: Droplets },
  { name: 'Local Food Businesses', icon: Soup },
  { name: 'Small and Medium Enterprises', icon: Store },
] as const;

const FAQ_ITEMS = [
  {
    question: 'What is SulitNgani?',
    answer:
      'SulitNgani is a digital loyalty card and customer rewards platform built for Filipino businesses and customers. Phase 1 provides the public platform, authentication system, customer dashboard foundation, and business profile management.',
  },
  {
    question: 'Who can register a business?',
    answer:
      'Local business owners in coffee shops, bakeries, restaurants, retail stores, salons, barber shops, laundry shops, water refilling stations, food businesses, and SMEs can register a business account. New business registrations start with a pending verification status.',
  },
  {
    question: 'Can customers create an account?',
    answer:
      'Yes. Customers can create an account, sign in securely, manage their profile information, and customize theme preferences. Loyalty wallet cards, stamps, and reward redemptions will appear as those phases launch.',
  },
  {
    question: 'Do customers need to install an application?',
    answer:
      'No app store installation is required. SulitNgani works directly in mobile and desktop web browsers and includes Progressive Web App support so users can optionally add it to their home screen.',
  },
  {
    question: 'Can businesses customize their loyalty cards?',
    answer:
      'In Phase 1, business owners can configure their business identity, category, municipality, description, and logo. The full Digital Loyalty Card Designer is scheduled for Phase 4.',
  },
  {
    question: 'Is SulitNgani available on mobile?',
    answer:
      'Yes. Every page is designed mobile-first and tested across compact smartphone screens, tablets, laptops, and desktop displays.',
  },
  {
    question: 'Can I use SulitNgani outside Marinduque?',
    answer:
      'Initial onboarding focuses on the six municipalities of Marinduque: Boac, Gasan, Buenavista, Mogpog, Santa Cruz, and Torrijos. The underlying location architecture is designed to support nationwide expansion across Philippine provinces.',
  },
  {
    question: 'How are rewards managed?',
    answer:
      'Phase 1 establishes the secure account, role, and business profile foundation. Digital stamp issuance, QR scanning, and reward redemption workflows will be introduced in Phases 5 through 7.',
  },
] as const;

export function LandingPage() {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [cafeImgFailed, setCafeImgFailed] = useState(false);
  const [bakeryImgFailed, setBakeryImgFailed] = useState(false);

  useDocumentMeta({
    title: 'SulitNgani | Digital Loyalty Cards & Rewards',
    description:
      'SulitNgani is a digital loyalty card platform for Filipino businesses and customers. Build customer relationships through digital rewards.',
  });

  return (
    <PublicLayout>
      {/* Hero Section */}
      <section id="home" className="relative overflow-hidden pt-12 pb-16 sm:pt-20 sm:pb-24 lg:pt-24 lg:pb-28">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
            <div className="lg:col-span-6 space-y-6">
              <p className="text-sm font-semibold text-[#087F5B] dark:text-[#34D399] tracking-tight">
                Ang Bawat Bili, May Reward!
              </p>
              <h1 className="text-[clamp(2.25rem,4.5vw,3.6rem)] font-bold tracking-[-0.03em] leading-[1.08] text-[#14251F] dark:text-[#EDF4F0]">
                Turn Every Purchase Into a{' '}
                <span className="text-[#087F5B] dark:text-[#34D399] underline decoration-[#F5B942] decoration-4 underline-offset-[6px]">
                  Reward
                </span>
                .
              </h1>
              <p className="text-base sm:text-lg text-[#475569] dark:text-[#A9BCB3] leading-relaxed max-w-[56ch]">
                SulitNgani helps local businesses build customer loyalty through digital stamp cards,
                exclusive rewards, and a modern customer rewards wallet.
              </p>
              <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-2">
                <Link to="/register/business">
                  <Button
                    variant="primary"
                    size="lg"
                    rightIcon={<ArrowRight className="w-4 h-4" />}
                    className="w-full sm:w-auto"
                  >
                    Register Your Business
                  </Button>
                </Link>
                <Link to="/register/customer">
                  <Button variant="outline" size="lg" className="w-full sm:w-auto">
                    Create Customer Account
                  </Button>
                </Link>
              </div>
              <p className="text-xs text-[#64748B] dark:text-[#94ABA0] pt-1">
                Initially launching across {MARINDUQUE_MUNICIPALITIES.join(', ')} · Marinduque, Philippines
              </p>
            </div>

            <div className="lg:col-span-6 lg:pl-4">
              <LoyaltyCardPreview interactive />
            </div>
          </div>
        </div>
      </section>

      {/* Benefits Section */}
      <section
        id="features"
        className="py-16 sm:py-24 bg-white dark:bg-[#0E1A16] border-y border-[#E2E8E4] dark:border-[#233830]"
      >
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl space-y-3 mb-12">
            <p className="text-sm font-semibold text-[#087F5B] dark:text-[#34D399]">
              Platform Foundation
            </p>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#14251F] dark:text-[#EDF4F0]">
              Built for simple, lasting local loyalty
            </h2>
            <p className="text-[15px] sm:text-base text-[#64748B] dark:text-[#94ABA0] leading-relaxed">
              Every piece of SulitNgani is structured so neighborhood businesses and everyday shoppers
              can move smoothly from paper cards to a modern digital rewards experience.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {BENEFITS.map((benefit) => {
              const Icon = benefit.icon;
              return (
                <div
                  key={benefit.title}
                  className="p-7 rounded-[18px] border border-[#E2E8E4] dark:border-[#233830] bg-[#F7F9F7] dark:bg-[#14231E] flex flex-col gap-4"
                >
                  <div className="w-11 h-11 rounded-[12px] bg-[#D1FAE5] dark:bg-[#1A3B2E] text-[#064E3B] dark:text-[#6EE7B7] flex items-center justify-center">
                    <Icon className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <h3 className="text-lg font-bold tracking-tight text-[#14251F] dark:text-[#EDF4F0]">
                    {benefit.title}
                  </h3>
                  <p className="text-sm text-[#475569] dark:text-[#A9BCB3] leading-relaxed">
                    {benefit.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-16 sm:py-24">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl space-y-3 mb-12">
            <p className="text-sm font-semibold text-[#087F5B] dark:text-[#34D399]">
              How It Works
            </p>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#14251F] dark:text-[#EDF4F0]">
              Four straightforward steps
            </h2>
            <p className="text-[15px] text-[#64748B] dark:text-[#94ABA0] leading-relaxed">
              Account onboarding, dashboards, and business profiles are active in Phase 1. Digital
              card design, QR stamping, and reward redemption follow in upcoming development phases.
            </p>
          </div>

          <div className="relative grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            {/* Horizontal connecting line on large screens */}
            <div
              aria-hidden="true"
              className="hidden lg:block absolute top-6 left-12 right-12 h-px bg-[#CBD7D0] dark:bg-[#2A4239]"
            />

            {HOW_IT_WORKS_STEPS.map((step) => (
              <div key={step.number} className="relative space-y-4">
                <div className="relative z-10 w-12 h-12 rounded-[14px] bg-[#087F5B] text-white font-bold text-sm tabular-nums flex items-center justify-center shadow-sm">
                  {step.number}
                </div>
                <div className="space-y-2">
                  <h3 className="text-base font-bold text-[#14251F] dark:text-[#EDF4F0]">
                    {step.title}
                  </h3>
                  <p className="text-sm text-[#64748B] dark:text-[#94ABA0] leading-relaxed">
                    {step.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* For Businesses Split Section */}
      <section
        id="for-businesses"
        className="py-16 sm:py-24 bg-white dark:bg-[#0E1A16] border-y border-[#E2E8E4] dark:border-[#233830]"
      >
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-between gap-8">
              <div className="space-y-4">
                <p className="text-sm font-semibold text-[#087F5B] dark:text-[#34D399]">
                  For Local Businesses
                </p>
                <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#14251F] dark:text-[#EDF4F0]">
                  Designed for neighborhood shops ready to modernize
                </h2>
                <p className="text-[15px] text-[#64748B] dark:text-[#94ABA0] leading-relaxed">
                  Whether you run a morning bakery, a community coffee bar, or a busy refilling
                  station, SulitNgani gives your business a clean digital home for customer loyalty.
                </p>
              </div>

              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
                {BUSINESS_BENEFITS.map((item) => (
                  <li key={item} className="flex items-start gap-3">
                    <span className="mt-0.5 w-5 h-5 rounded-full bg-[#D1FAE5] dark:bg-[#1A3B2E] text-[#087F5B] dark:text-[#34D399] flex items-center justify-center shrink-0">
                      <Check className="w-3.5 h-3.5" strokeWidth={2.5} aria-hidden="true" />
                    </span>
                    <span className="text-sm font-medium text-[#14251F] dark:text-[#E2ECE7]">
                      {item}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="pt-2">
                <Link to="/register/business">
                  <Button
                    variant="primary"
                    size="lg"
                    rightIcon={<ArrowRight className="w-4 h-4" />}
                  >
                    Register Your Business
                  </Button>
                </Link>
              </div>
            </div>

            <div className="lg:col-span-6 grid grid-cols-1 gap-5">
              <div className="overflow-hidden rounded-[18px] border border-[#E2E8E4] dark:border-[#233830] aspect-[16/9] bg-[#E8EFEA] dark:bg-[#14231E]">
                {!cafeImgFailed ? (
                  <img
                    src={BRAND_IMAGES.cafeCounter}
                    alt="Modern neighborhood coffee shop counter"
                    referrerPolicy="no-referrer"
                    onError={() => setCafeImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-[#064E3B] dark:text-[#A7F3D0]">
                    <Coffee className="w-8 h-8" aria-hidden="true" />
                    <span className="text-sm font-medium">Local Coffee Shops</span>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-stretch">
                <div className="sm:col-span-5 overflow-hidden rounded-[18px] border border-[#E2E8E4] dark:border-[#233830] aspect-[4/3] sm:aspect-auto bg-[#E8EFEA] dark:bg-[#14231E]">
                  {!bakeryImgFailed ? (
                    <img
                      src={BRAND_IMAGES.bakeryDisplay}
                      alt="Artisan local bakery display with fresh pastries"
                      referrerPolicy="no-referrer"
                      onError={() => setBakeryImgFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-[#064E3B] dark:text-[#A7F3D0]">
                      <Croissant className="w-7 h-7" aria-hidden="true" />
                      <span className="text-xs font-medium">Local Bakeries</span>
                    </div>
                  )}
                </div>
                <div className="sm:col-span-7 p-6 rounded-[18px] bg-[#064E3B] text-white flex flex-col justify-between gap-4">
                  <p className="text-sm font-medium text-[#F5B942]">Starting in Marinduque</p>
                  <div className="space-y-2">
                    <h3 className="text-lg font-bold tracking-tight">
                      Six municipalities, built for nationwide growth
                    </h3>
                    <p className="text-sm text-[#D1FAE5]/80 leading-relaxed">
                      Boac · Gasan · Buenavista · Mogpog · Santa Cruz · Torrijos
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Target Business Categories */}
      <section className="py-16 sm:py-24">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl space-y-3 mb-10">
            <p className="text-sm font-semibold text-[#087F5B] dark:text-[#34D399]">
              Who It&apos;s For
            </p>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#14251F] dark:text-[#EDF4F0]">
              Flexible across everyday local categories
            </h2>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {CATEGORIES.map(({ name, icon: Icon }) => (
              <div
                key={name}
                className="p-5 rounded-[16px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#14231E] flex flex-col gap-3 transition-colors duration-150 hover:border-[#087F5B]/45 dark:hover:border-[#34D399]/40"
              >
                <div className="w-10 h-10 rounded-[11px] bg-[#F1F6F3] dark:bg-[#1C322A] text-[#087F5B] dark:text-[#34D399] flex items-center justify-center">
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </div>
                <p className="text-sm font-semibold text-[#14251F] dark:text-[#EDF4F0] leading-snug">
                  {name}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section
        id="faq"
        className="py-16 sm:py-24 bg-white dark:bg-[#0E1A16] border-t border-[#E2E8E4] dark:border-[#233830]"
      >
        <div className="max-w-[820px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center space-y-3 mb-12">
            <p className="text-sm font-semibold text-[#087F5B] dark:text-[#34D399]">
              Frequently Asked Questions
            </p>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#14251F] dark:text-[#EDF4F0]">
              Clear answers about Phase 1
            </h2>
          </div>

          <div className="divide-y divide-[#E2E8E4] dark:divide-[#233830] border-y border-[#E2E8E4] dark:border-[#233830]">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.question}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full py-5 flex items-center justify-between gap-4 text-left cursor-pointer group"
                  >
                    <span className="text-base font-semibold text-[#14251F] dark:text-[#EDF4F0] group-hover:text-[#087F5B] dark:group-hover:text-[#34D399] transition-colors">
                      {item.question}
                    </span>
                    <ChevronDown
                      className={cn(
                        'w-5 h-5 text-[#64748B] shrink-0 transition-transform duration-200',
                        isOpen && 'rotate-180 text-[#087F5B] dark:text-[#34D399]'
                      )}
                      aria-hidden="true"
                    />
                  </button>
                  {isOpen && (
                    <div className="pb-5 pr-8 text-sm sm:text-[15px] text-[#475569] dark:text-[#A9BCB3] leading-relaxed">
                      {item.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Bottom Conversion Callout */}
          <div className="mt-16 p-8 sm:p-10 rounded-[20px] bg-[#052E26] text-white text-center space-y-5">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Start building your SulitNgani account today
            </h2>
            <p className="text-sm sm:text-base text-[#D1FAE5]/80 max-w-lg mx-auto leading-relaxed">
              Create a customer account or register your local business to set up your profile before
              digital stamp cards launch.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
              <Link to="/register/business" className="w-full sm:w-auto">
                <Button variant="secondary" size="lg" className="w-full sm:w-auto bg-[#F5B942] text-[#052E26] hover:bg-[#eab034]">
                  Register Your Business
                </Button>
              </Link>
              <Link to="/register/customer" className="w-full sm:w-auto">
                <Button
                  variant="outline"
                  size="lg"
                  className="w-full sm:w-auto border-[#D1FAE5]/35 text-white hover:bg-white/10"
                >
                  Create Customer Account
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
