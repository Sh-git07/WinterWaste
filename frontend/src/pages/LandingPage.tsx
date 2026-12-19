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
import { useTranslation } from 'react-i18next';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { LanguageToggle } from '../components/LanguageToggle';
import { InstallAppButton } from '../components/InstallAppButton';

export function LandingPage() {
  const { user } = useAuth();
  const { t } = useTranslation();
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
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-5 md:px-8">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#1B4332] text-[#FAF6EF]">
            <Flame className="h-5 w-5" />
          </div>
          <div>
            <div className="font-display text-xl font-semibold text-[#1B4332]">{t('brand.name')}</div>
            <div className="text-[11px] text-[#52796F]">{t('brand.region')}</div>
          </div>
        </div>

        <nav className="flex items-center gap-2 sm:gap-3">
          <InstallAppButton compact />
          <LanguageToggle compact />
          <Link
            to="/impact"
            className="hidden rounded-xl px-3 py-2 text-xs font-semibold text-[#1B4332] hover:bg-[#F1E9DC] sm:inline-flex sm:text-sm"
          >
            {t('nav.impact')}
          </Link>
          {user ? (
            <Link
              to={ctaPath}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1B4332] px-4 py-2 text-xs font-semibold text-[#FAF6EF] hover:bg-[#2D6A4F] sm:text-sm"
            >
              {t('landing.ctaPortal')}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className="rounded-xl border border-[#1B4332] px-3 py-2 text-xs font-semibold text-[#1B4332] hover:bg-[#F1E9DC] sm:px-3.5 sm:text-sm"
              >
                {t('common.signIn')}
              </Link>
              <Link
                to="/register"
                className="hidden rounded-xl bg-[#1B4332] px-3.5 py-2 text-xs font-semibold text-[#FAF6EF] hover:bg-[#2D6A4F] sm:inline-flex sm:text-sm"
              >
                {t('common.joinNow')}
              </Link>
            </>
          )}
        </nav>
      </header>

      <section className="mx-auto grid max-w-6xl gap-10 px-4 py-10 md:grid-cols-12 md:items-center md:px-8 md:py-16">
        <div className="md:col-span-7">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#D8CCB8] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#1B4332]">
            <Snowflake className="h-3.5 w-3.5 text-[#52796F]" />
            {t('landing.badge')}
          </div>
          <h1 className="font-display text-4xl font-semibold leading-tight tracking-tight text-[#1B4332] sm:text-5xl">
            {t('landing.heroTitle')}
          </h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-[#4C5952]">
            {t('landing.heroBody')}
          </p>

          <div className="mt-7 flex flex-wrap gap-3">
            <Link
              to={ctaPath}
              className="inline-flex items-center gap-2 rounded-2xl bg-[#1B4332] px-6 py-3 text-sm font-semibold text-[#FAF6EF] shadow-sm transition hover:bg-[#2D6A4F]"
            >
              {user ? t('landing.ctaPortal') : t('landing.ctaStart')}
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/impact"
              className="inline-flex items-center gap-2 rounded-2xl border border-[#C7B89E] bg-white px-6 py-3 text-sm font-semibold text-[#1B4332] transition hover:bg-[#F1E9DC]"
            >
              {t('landing.ctaImpact')}
            </Link>
          </div>
        </div>

        <div className="md:col-span-5">
          <div className="rounded-3xl border border-[#E5DAC8] bg-white p-6 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#52796F]">
                {t('landing.ledgerTitle')}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                {t('landing.ledgerSource')}
              </span>
            </div>

            {impact ? (
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl bg-[#FAF6EF] p-4">
                  <div className="font-display text-3xl font-bold text-[#1B4332]">
                    {impact.packetsRescued.toLocaleString()}
                  </div>
                  <div className="mt-1 text-xs text-[#5A6760]">{t('landing.packetsConfirmed')}</div>
                </div>
                <div className="rounded-2xl bg-[#FAF6EF] p-4">
                  <div className="font-display text-3xl font-bold text-[#1B4332]">
                    {impact.donationsCompleted.toLocaleString()}
                  </div>
                  <div className="mt-1 text-xs text-[#5A6760]">{t('landing.rescuesCompleted')}</div>
                </div>
              </div>
            ) : (
              <p className="rounded-2xl bg-[#FAF6EF] p-4 text-xs text-[#5A6760]">
                {t('landing.ledgerOffline')}
              </p>
            )}

            {impact?.hasDemoSeed && (
              <p className="mt-3 text-[11px] text-amber-800">{t('landing.sampleDataNote')}</p>
            )}

            <div className="mt-4 space-y-2 border-t border-[#F1E9DC] pt-4 text-xs text-[#4C5952]">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-[#C97A2B]" />
                <span>{t('landing.hotMealRule')}</span>
              </div>
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#1B4332]" />
                <span>{t('landing.shelterRule')}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-10 md:px-8">
        <h2 className="font-display mb-6 text-2xl font-semibold text-[#1B4332]">
          {t('landing.howTitle')}
        </h2>
        <div className="grid gap-4 md:grid-cols-3">
          {[
            { icon: Flame, title: t('landing.step1Title'), body: t('landing.step1Body') },
            { icon: HandHeart, title: t('landing.step2Title'), body: t('landing.step2Body') },
            { icon: Truck, title: t('landing.step3Title'), body: t('landing.step3Body') },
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
            {t('landing.footerNote')}
          </span>
          <span>{t('landing.footerBuild')}</span>
        </div>
      </footer>
    </div>
  );
}
