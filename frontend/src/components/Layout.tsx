import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  Flame,
  HandHeart,
  Home,
  LogOut,
  MessageSquare,
  PackagePlus,
  Truck,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { LanguageToggle } from './LanguageToggle';
import { InstallAppButton } from './InstallAppButton';
import { NotificationBell } from './NotificationBell';
import { OPEN_FEEDBACK_EVENT } from './WinterGuide';

export function Layout({ children, title, subtitle }: { children: React.ReactNode; title: string; subtitle?: string }) {
  const { user, logout } = useAuth();
  const { t } = useTranslation();
  const navigate = useNavigate();

  const navItems = [
    ...(user?.role === 'donor' ? [{ to: '/donor', label: t('nav.donate'), icon: PackagePlus }] : []),
    ...(user?.role === 'ngo' ? [{ to: '/ngo', label: t('nav.ngoHub'), icon: HandHeart }] : []),
    ...(user?.role === 'volunteer' ? [{ to: '/volunteer', label: t('nav.tasks'), icon: Truck }] : []),
    ...(user?.role === 'admin' ? [{ to: '/admin/feedback', label: t('nav.feedbackAdmin'), icon: MessageSquare }] : []),
    { to: '/impact', label: t('nav.impact'), icon: BarChart3 },
    ...(user ? [{ to: '/notifications', label: t('nav.alerts'), icon: Bell }] : []),
  ];

  function handleLogout() {
    logout();
    navigate('/login');
  }

  return (
    <div className="min-h-screen bg-[#FAF6EF] md:flex">
      {/* Desktop sidebar */}
      <aside className="hidden md:flex md:w-64 md:shrink-0 md:flex-col md:border-r md:border-[#153528] md:bg-[#1B4332] md:text-[#FAF6EF]">
        <div className="flex items-center gap-3 border-b border-white/10 px-6 py-5">
          <Link to="/" className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#C97A2B] text-white">
              <Flame className="h-5 w-5" />
            </div>
            <div>
              <div className="font-display text-lg font-semibold leading-tight">{t('brand.name')}</div>
              <div className="text-[11px] text-[#CBE0D5]">{t('brand.tagline')}</div>
            </div>
          </Link>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4">
          {user && (
            <NavLink
              to="/"
              end
              aria-label={t('nav.home')}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FAF6EF] ${
                  isActive
                    ? 'bg-white/15 text-white'
                    : 'text-[#CBE0D5] hover:bg-white/10 hover:text-white'
                }`
              }
            >
              <Home className="h-4 w-4" />
              {t('nav.home')}
            </NavLink>
          )}
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                    isActive
                      ? 'bg-white/15 text-white'
                      : 'text-[#CBE0D5] hover:bg-white/10 hover:text-white'
                  }`
                }
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-white/10 p-4">
          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event(OPEN_FEEDBACK_EVENT))}
            className="mb-3 flex w-full items-center justify-center gap-2 rounded-xl border border-white/20 px-3 py-2 text-xs font-semibold text-[#CBE0D5] hover:bg-white/10 hover:text-white"
          >
            <MessageSquare className="h-3.5 w-3.5" />
            {t('nav.giveFeedback')}
          </button>
          {user ? (
            <div className="space-y-3">
              <div className="rounded-xl bg-white/10 px-3 py-2.5">
                <div className="truncate text-sm font-semibold text-white">{user.name}</div>
                <div className="text-[11px] text-[#CBE0D5]">
                  {t(`roles.${user.role}`)} · {user.area.split(',')[0]}
                </div>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/20 px-3 py-2 text-xs font-semibold text-[#FAF6EF] hover:bg-white/10"
              >
                <LogOut className="h-3.5 w-3.5" />
                {t('common.signOut')}
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <Link
                to="/login"
                className="rounded-xl bg-white px-3 py-2 text-center text-xs font-semibold text-[#1B4332]"
              >
                {t('common.signIn')}
              </Link>
              <Link
                to="/register"
                className="rounded-xl border border-white/25 px-3 py-2 text-center text-xs font-semibold text-white"
              >
                {t('common.register')}
              </Link>
            </div>
          )}
        </div>
      </aside>

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col pb-20 md:pb-0">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-[#E5DAC8] bg-[#FAF6EF]/95 px-4 py-3.5 backdrop-blur md:px-8">
          <div className="min-w-0">
            <h1 className="font-display truncate text-xl font-semibold text-[#1B4332] sm:text-2xl">{title}</h1>
            {subtitle && <p className="truncate text-xs text-[#5A6760]">{subtitle}</p>}
          </div>
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {user && (
              <Link
                to="/"
                aria-label={t('nav.home')}
                className="inline-flex items-center gap-1 rounded-xl border border-[#D8CCB8] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1B4332] hover:bg-[#F1E9DC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B4332] focus-visible:ring-offset-1"
              >
                <Home className="h-3.5 w-3.5 shrink-0" />
                <span>{t('nav.home')}</span>
              </Link>
            )}
            <button
              type="button"
              onClick={() => window.dispatchEvent(new Event(OPEN_FEEDBACK_EVENT))}
              aria-label={t('nav.giveFeedback')}
              className="rounded-xl border border-[#D8CCB8] bg-white p-2 text-[#1B4332] md:hidden"
            >
              <MessageSquare className="h-4 w-4" />
            </button>
            <InstallAppButton compact />
            <LanguageToggle compact />
            <NotificationBell />
            {user && (
              <button
                type="button"
                onClick={handleLogout}
                aria-label={t('common.signOut')}
                className="rounded-xl border border-[#D8CCB8] bg-white p-2 text-[#1B4332] md:hidden"
              >
                <LogOut className="h-4 w-4" />
              </button>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 md:px-8">{children}</main>
      </div>

      {/* Mobile bottom nav */}
      <nav className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-[#E5DAC8] bg-white px-2 py-2 md:hidden">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex flex-col items-center gap-1 rounded-xl px-3 py-1.5 text-[11px] font-medium ${
                  isActive ? 'text-[#1B4332]' : 'text-[#6A766F]'
                }`
              }
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
