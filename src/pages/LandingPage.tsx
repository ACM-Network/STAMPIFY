import {
  ArrowRight,
  CheckCircle2,
  Compass,
  Gift,
  LayoutDashboard,
  LogOut,
  QrCode,
  ShieldCheck,
  Sparkles,
  Stamp,
  Store,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { ShopDiscoverySection } from '../components/customer/ShopDiscoverySection';
import { Navbar } from '../components/layout/Navbar';
import { BrandLogo } from '../components/ui/BrandLogo';
import { Button, buttonClasses } from '../components/ui/Button';
import { getDashboardPathForRole, useAuth } from '../contexts/AuthContext';
import { useShopDiscovery } from '../hooks/useShopDiscovery';

const VALUE_PILLARS = [
  {
    icon: Compass,
    title: 'Discover local shops',
    description:
      'Browse participating independent cafes, tailors, bakeries, and neighborhood boutiques in one unified directory.',
  },
  {
    icon: Stamp,
    title: 'Collect digital stamps',
    description:
      'Present your single-use QR pass at checkout so merchants award verified stamps in seconds—no paper cards.',
  },
  {
    icon: Gift,
    title: 'Unlock exclusive rewards',
    description:
      'Track stamp progress clearly per shop and unlock verified rewards the moment you complete a card.',
  },
  {
    icon: Sparkles,
    title: 'Simpler loyalty experience',
    description:
      'Keep every stamp card, progress milestone, and redemption record organized in one calm, reliable wallet.',
  },
];

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Merchants launch a programme',
    description:
      'Shop owners configure stamp thresholds and reward perks tailored to their storefront after admin approval.',
  },
  {
    step: '02',
    title: 'Customers receive a QR pass',
    description:
      'Joining a shop creates a digital loyalty card backed by short-lived, single-use encrypted QR tokens.',
  },
  {
    step: '03',
    title: 'Scan, stamp, and redeem',
    description:
      'Merchants scan at checkout to award stamps and validate unlocked single-garment rewards without friction.',
  },
];

const PORTAL_CARDS = [
  {
    title: 'Customer Portal',
    description: 'Digital loyalty cards, shop discovery, single-use QR passes, and rewards.',
    to: '/customer',
    badge: 'Customer',
  },
  {
    title: 'Merchant Studio',
    description: 'Dedicated QR checkout scanner, programmes, customers, and redemptions.',
    to: '/merchant',
    badge: 'Merchant',
  },
  {
    title: 'Admin Console',
    description: 'Shop approvals, directory management, user governance, and audit logs.',
    to: '/admin',
    badge: 'Admin',
  },
];

/**
 * STAMPIFY public landing page communicating core platform value and entry routes.
 */
export function LandingPage() {
  const discovery = useShopDiscovery();
  const { user, profile, isLoading, signOut } = useAuth();
  const dashboardPath = profile ? getDashboardPathForRole(profile.role) : null;

  return (
    <div className="flex min-h-screen flex-col bg-[#F5F7FC] text-[#171923]">
      <Navbar />

      <main className="flex-1">
        {/* Hero Section */}
        <section className="border-b border-slate-200/80 bg-white">
          <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-12 lg:gap-10 lg:px-8 lg:py-24">
            <div className="lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#2457F5]/20 bg-[#eef2ff] px-3 py-1 text-xs font-semibold text-[#2457F5]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#FF713D]" />
                STAMPIFY &bull; Digital Loyalty, Simplified.
              </div>

              <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-[#171923] sm:text-5xl lg:text-[3.25rem] lg:leading-[1.08]">
                Digital stamp cards built for modern local shops.
              </h1>

              <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
                STAMPIFY replaces forgotten paper punch cards with a unified digital loyalty
                platform. Discover local shops, collect digital stamps with your single-use QR
                pass, and unlock verified rewards.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                {isLoading ? (
                  <span className="inline-flex items-center rounded-xl border border-slate-200 bg-[#F5F7FC] px-4 py-2.5 text-sm font-medium text-slate-500">
                    Checking authentication state...
                  </span>
                ) : user && profile && dashboardPath ? (
                  <>
                    <Link to={dashboardPath} className={buttonClasses('primary', 'lg')}>
                      <LayoutDashboard className="h-4 w-4" />
                      Go to Dashboard
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                    <Button variant="outline" size="lg" onClick={() => void signOut()}>
                      <LogOut className="h-4 w-4" />
                      Sign out
                    </Button>
                  </>
                ) : user && !profile ? (
                  <>
                    <Link to="/login" className={buttonClasses('primary', 'lg')}>
                      Verify active session
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                    <Button variant="outline" size="lg" onClick={() => void signOut()}>
                      <LogOut className="h-4 w-4" />
                      Sign out
                    </Button>
                  </>
                ) : (
                  <>
                    <Link to="/register" className={buttonClasses('primary', 'lg')}>
                      Create an account
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                    <Link to="/login" className={buttonClasses('outline', 'lg')}>
                      Sign in
                    </Link>
                  </>
                )}
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-slate-100 pt-6 text-xs font-medium text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-[#2457F5]" />
                  Multi-shop digital wallet
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-[#2457F5]" />
                  Single-use QR loyalty passes
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-[#FF713D]" />
                  Merchant-verified redemptions
                </span>
              </div>
            </div>

            {/* Illustrative Product Card Preview */}
            <div className="lg:col-span-5">
              <div className="rounded-3xl border border-slate-200/90 bg-[#171923] p-4 shadow-lg sm:p-5">
                <div className="rounded-2xl border border-white/10 bg-white p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="inline-flex items-center rounded-md bg-[#eef2ff] px-2 py-0.5 text-[11px] font-semibold text-[#2457F5]">
                        Illustrative Card Preview
                      </span>
                      <h2 className="mt-2 text-base font-bold text-[#171923]">
                        Fine Stitch Tailoring
                      </h2>
                      <p className="text-xs text-slate-500">
                        Collect 5 stamps for 50% off one garment
                      </p>
                    </div>
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-[#F5F7FC] text-[#2457F5]">
                      <QrCode className="h-5 w-5" />
                    </div>
                  </div>

                  <div className="mt-5 grid grid-cols-5 gap-2">
                    {Array.from({ length: 5 }).map((_, idx) => {
                      const stamped = idx < 4;
                      return (
                        <div
                          key={idx}
                          className={`flex h-12 items-center justify-center rounded-xl border text-xs font-semibold ${
                            stamped
                              ? 'border-[#2457F5] bg-[#2457F5] text-white shadow-xs'
                              : 'border-dashed border-[#FF713D]/60 bg-[#FF713D]/10 text-[#d9501e]'
                          }`}
                        >
                          {stamped ? <Stamp className="h-4 w-4" /> : idx + 1}
                        </div>
                      );
                    })}
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 text-xs">
                    <span className="font-medium text-slate-600">Progress: 4 / 5 stamps</span>
                    <span className="font-semibold text-[#FF713D]">1 away from reward</span>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-xs text-slate-200">
                  <span className="inline-flex items-center gap-2 font-medium text-white">
                    <ShieldCheck className="h-4 w-4 text-[#FF713D]" />
                    Single-use encrypted QR verification
                  </span>
                  <span className="text-slate-400">Preview</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Core Value Pillars */}
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#2457F5]">
              Built for clarity
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#171923] sm:text-3xl">
              Everything loyalty needs, without the clutter.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
              Designed for everyday checkout speed—clean for customers, dependable for merchants.
            </p>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {VALUE_PILLARS.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <div
                  key={pillar.title}
                  className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs transition-colors hover:border-[#2457F5]/30"
                >
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#2457F5]/15 bg-[#eef2ff] text-[#2457F5]">
                    <Icon className="h-5 w-5" strokeWidth={1.8} />
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-[#171923]">{pillar.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-500">
                    {pillar.description}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* How It Works */}
        <section
          id="how-it-works"
          className="border-y border-slate-200/80 bg-white px-4 py-16 sm:px-6 sm:py-20 lg:px-8"
        >
          <div className="mx-auto max-w-7xl">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div className="max-w-2xl">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#2457F5]">
                  How STAMPIFY works
                </p>
                <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#171923] sm:text-3xl">
                  From shop setup to verified reward redemption.
                </h2>
              </div>
              <Link to="/register" className={buttonClasses('secondary', 'md')}>
                Get started free
              </Link>
            </div>

            <div className="mt-10 grid gap-6 md:grid-cols-3">
              {WORKFLOW_STEPS.map((item) => (
                <div
                  key={item.step}
                  className="rounded-2xl border border-slate-200/80 bg-[#F5F7FC] p-6"
                >
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#2457F5] text-xs font-bold text-white">
                    {item.step}
                  </span>
                  <h3 className="mt-4 text-base font-semibold text-[#171923]">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Live Public Shop Directory */}
        <section
          id="discover-directory"
          className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8"
        >
          <div className="mb-8 max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#2457F5]">
              Live Public Directory
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#171923] sm:text-3xl">
              Explore participating local shops
            </h2>
            <p className="mt-2 text-sm text-slate-600 sm:text-base">
              Browse active merchants on STAMPIFY and preview their digital loyalty programmes.
            </p>
          </div>

          <ShopDiscoverySection discovery={discovery} />
        </section>

        {/* Dedicated Portals Overview */}
        <section className="border-t border-slate-200/80 bg-white px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
          <div className="mx-auto max-w-7xl">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#2457F5]">
                Role-Based Architecture
              </p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#171923] sm:text-3xl">
                Focused workspaces for every role
              </h2>
              <p className="mt-2 text-sm text-slate-600 sm:text-base">
                Dedicated multi-tab portals for customers, merchants, and platform administrators.
              </p>
            </div>

            <div className="mt-8 grid gap-5 md:grid-cols-3">
              {PORTAL_CARDS.map((portal) => (
                <Link
                  key={portal.to}
                  to={portal.to}
                  className="group flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs transition-all hover:border-[#2457F5]/40 hover:shadow-sm"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center rounded-full bg-[#eef2ff] px-2.5 py-0.5 text-[11px] font-semibold text-[#2457F5]">
                        {portal.badge}
                      </span>
                      <Store className="h-4 w-4 text-slate-400 transition-colors group-hover:text-[#2457F5]" />
                    </div>
                    <h3 className="mt-4 text-base font-semibold text-[#171923]">{portal.title}</h3>
                    <p className="mt-1.5 text-sm text-slate-500">{portal.description}</p>
                  </div>

                  <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#2457F5]">
                    Open workspace
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200/80 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 py-8 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <BrandLogo to="/" showTagline size="sm" />
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-slate-500">
            <Link to="/login" className="hover:text-[#171923]">
              Sign in
            </Link>
            <Link to="/register" className="hover:text-[#171923]">
              Register
            </Link>
            <Link to="/customer" className="hover:text-[#171923]">
              Customer
            </Link>
            <Link to="/merchant" className="hover:text-[#171923]">
              Merchant
            </Link>
            <Link to="/admin" className="hover:text-[#171923]">
              Admin
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
