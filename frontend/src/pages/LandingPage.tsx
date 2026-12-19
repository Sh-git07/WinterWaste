import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Clock,
  Flame,
  HandHeart,
  ShieldCheck,
  Snowflake,
  Sparkles,
  Truck,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';

export function LandingPage() {
  const { user } = useAuth();
  const [impact, setImpact] = useState<{
    packetsRescued: number;
    donationsCompleted: number;
    hasDemoSeed: boolean;
  } | null>(null);

  useEffect(() => {
    api
      .get<{ stats: { packetsRescued: number; donationsCompleted: number; hasDemoSeed: boolean } }>(
        '/stats/impact'
      )
      .then(({ data }) => setImpact(data.stats))
      .catch(() => {});
  }, []);

  const ctaPath = user ? (user.role === 'admin' ? '/impact' : `/${user.role}`) : '/register';

  return (
    <div className="min-h-screen bg-[#FAF6EF] text-[#1A261F]">
      {/* Top nav */}
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5 md:px-8">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#1B4332] text-[#FAF6EF]">
            <Flame className="h-5 w-5" />
          </div>
          <div>
            <div className="font-display text-xl font-semibold text-[#1B4332]">WinterWaste</div>
            <div className="text-[11px] text-[#52796F]">Kanpur &amp; Lucknow</div>
          </div>
        </div>

        <nav className="flex items-center gap-2 sm:gap-3">
          <Link
            to="/impact"
            className="rounded-xl px-3 py-2 text-xs font-semibold text-[#1B4332] hover:bg-[#F1E9DC] sm:text-sm"
          >
            Impact
          </Link>
          {user ? (
            <Link
              to={ctaPath}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1B4332] px-4 py-2 text-xs font-semibold text-[#FAF6EF] hover:bg-[#2D6A4F] sm:text-sm"
            >
              Open dashboard
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className="rounded-xl border border-[#1B4332] px-3.5 py-2 text-xs font-semibold text-[#1B4332] hover:bg-[#F1E9DC] sm:text-sm"
              >
                Sign in
              </Link>
              <Link
                to="/register"
                className="rounded-xl bg-[#1B4332] px-3.5 py-2 text-xs font-semibold text-[#FAF6EF] hover:bg-[#2D6A4F] sm:text-sm"
              >
                Join now
              </Link>
            </>
          )}
        </nav>
      </header>

      {/* Hero */}
      <section className="mx-auto grid max-w-6xl gap-10 px-4 py-10 md:grid-cols-12 md:items-center md:px-8 md:py-16">
        <div className="md:col-span-7">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#D8CCB8] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#1B4332]">
            <Snowflake className="h-3.5 w-3.5 text-[#52796F]" />
            Built for cold winter nights &amp; festive surplus
          </div>
          <h1 className="font-display text-4xl font-semibold leading-tight tracking-tight text-[#1B4332] sm:text-5xl">
            Move warm festive food to night shelters before it turns cold.
          </h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-[#4C5952]">
            Every winter wedding, hotel buffet, Christmas party, and New Year dinner leaves behind
            freshly cooked meals while people outside face the coldest hours of the year.
            WinterWaste coordinates donors, NGOs, night shelters, and volunteers with live pickup
            countdowns and atomic, race-free claiming.
          </p>

          <div className="mt-7 flex flex-wrap gap-3">
            <Link
              to={ctaPath}
              className="inline-flex items-center gap-2 rounded-2xl bg-[#1B4332] px-6 py-3 text-sm font-semibold text-[#FAF6EF] shadow-sm transition hover:bg-[#2D6A4F]"
            >
              {user ? 'Go to your portal' : 'Start rescuing meals'}
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/impact"
              className="inline-flex items-center gap-2 rounded-2xl border border-[#C7B89E] bg-white px-6 py-3 text-sm font-semibold text-[#1B4332] transition hover:bg-[#F1E9DC]"
            >
              View live counters
            </Link>
          </div>
        </div>

        {/* Honest live status card (no fabricated stats) */}
        <div className="md:col-span-5">
          <div className="rounded-3xl border border-[#E5DAC8] bg-white p-6 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#52796F]">
                Live local ledger
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                DynamoDB Local
              </span>
            </div>

            {impact ? (
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl bg-[#FAF6EF] p-4">
                  <div className="font-display text-3xl font-bold text-[#1B4332]">
                    {impact.packetsRescued.toLocaleString()}
                  </div>
                  <div className="mt-1 text-xs text-[#5A6760]">Packets confirmed</div>
                </div>
                <div className="rounded-2xl bg-[#FAF6EF] p-4">
                  <div className="font-display text-3xl font-bold text-[#1B4332]">
                    {impact.donationsCompleted.toLocaleString()}
                  </div>
                  <div className="mt-1 text-xs text-[#5A6760]">Rescues completed</div>
                </div>
              </div>
            ) : (
              <p className="rounded-2xl bg-[#FAF6EF] p-4 text-xs text-[#5A6760]">
                Start the local SAM API to view live atomic counters from `STATS#GLOBAL`.
              </p>
            )}

            {impact?.hasDemoSeed && (
              <p className="mt-3 text-[11px] text-amber-800">
                Includes sample data seeded locally (`isDemoSeed`).
              </p>
            )}

            <div className="mt-4 space-y-2 border-t border-[#F1E9DC] pt-4 text-xs text-[#4C5952]">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-[#C97A2B]" />
                <span>Hot meals enforce a strict 2-hour pickup window after cooking.</span>
              </div>
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#1B4332]" />
                <span>Night shelters earn a +10 pt priority boost for hot meals.</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-6xl px-4 py-10 md:px-8">
        <h2 className="font-display mb-6 text-2xl font-semibold text-[#1B4332]">
          One safe handoff, start to finish
        </h2>
        <div className="grid gap-4 md:grid-cols-3">
          {[
            {
              icon: Flame,
              title: '1. Donors post surplus',
              body: 'Weddings, hotel buffets, festive parties, restaurants, and home kitchens log food type, storage method, allergens, and a safe pickup deadline.',
            },
            {
              icon: HandHeart,
              title: '2. NGOs claim atomically',
              body: 'Soonest-expiring meals appear first. TransactWriteItems ensures exactly one NGO wins a contested claim — the other sees a clean 409.',
            },
            {
              icon: Truck,
              title: '3. Volunteers deliver warm',
              body: 'Volunteers accept claimed pickups, update collected → delivered timestamps (food details stay read-only), and NGOs confirm receipt.',
            },
          ].map((step) => {
            const Icon = step.icon;
            return (
              <div
                key={step.title}
                className="rounded-3xl border border-[#E5DAC8] bg-white p-6 shadow-sm"
              >
                <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-2xl bg-[#F1E9DC] text-[#1B4332]">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="font-display text-lg font-semibold text-[#1A261F]">{step.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[#5A6760]">{step.body}</p>
              </div>
            );
          })}
        </div>
      </section>

      <footer className="mx-auto max-w-6xl px-4 pb-10 pt-6 text-xs text-[#6A766F] md:px-8">
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5DAC8] pt-5">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-[#1B4332]" />
            WinterWaste — deterministic pickup-window guidance, not food-safety certification.
          </span>
          <span>Local-only AWS SAM + DynamoDB Local build</span>
        </div>
      </footer>
    </div>
  );
}
