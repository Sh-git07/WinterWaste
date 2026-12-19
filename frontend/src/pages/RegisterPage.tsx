import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Flame, Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { api, getApiErrorMessage } from '../api/client';
import { LanguageToggle } from '../components/LanguageToggle';

interface LocalityOption {
  id: string;
  city: string;
  area: string;
}

const DIET_KEYS = ['veg', 'non_veg', 'vegan', 'jain', 'eggetarian'] as const;

export function RegisterPage() {
  const { register } = useAuth();
  const { t } = useTranslation();
  const navigate = useNavigate();

  const [localities, setLocalities] = useState<LocalityOption[]>([]);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'donor' | 'ngo' | 'volunteer'>('donor');
  const [localityId, setLocalityId] = useState('');
  const [nightShelter, setNightShelter] = useState(false);
  const [capacityPerDay, setCapacityPerDay] = useState(120);
  const [dietPrefs, setDietPrefs] = useState<string[]>(['veg']);
  const [inviteRequired, setInviteRequired] = useState(false);
  const [inviteCode, setInviteCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api
      .get<{ localities: LocalityOption[] }>('/localities')
      .then(({ data }) => {
        setLocalities(data.localities);
        if (data.localities.length > 0) setLocalityId(data.localities[0].id);
      })
      .catch(() => {
        setError(t('auth.localitiesLoadError'));
      });
    api
      .get<{ inviteRequired?: boolean }>('/config')
      .then(({ data }) => setInviteRequired(Boolean(data.inviteRequired)))
      .catch(() => {});
  }, [t]);

  function toggleDiet(val: string) {
    setDietPrefs((prev) => (prev.includes(val) ? prev.filter((d) => d !== val) : [...prev, val]));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const user = await register({
        name,
        email,
        password,
        role,
        localityId,
        nightShelter: role === 'ngo' ? nightShelter : undefined,
        capacityPerDay: role === 'ngo' ? Number(capacityPerDay) : undefined,
        dietPrefs: role === 'ngo' ? dietPrefs : undefined,
        inviteCode: inviteRequired ? inviteCode.trim() : undefined,
      });
      navigate(`/${user.role}`, { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, t('auth.registerFailed')));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FAF6EF] px-4 py-12">
      <div className="w-full max-w-lg rounded-3xl border border-[#E5DAC8] bg-white p-8 shadow-sm">
        <div className="mb-6 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#1B4332] text-[#FAF6EF]">
              <Flame className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-display text-2xl font-semibold text-[#1B4332]">{t('auth.registerTitle')}</h1>
              <p className="text-xs text-[#52796F]">{t('auth.registerSubtitle')}</p>
            </div>
          </div>
          <LanguageToggle compact />
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-[#1A261F]">{t('auth.joiningAs')}</label>
            <div className="grid grid-cols-3 gap-2">
              {(['donor', 'ngo', 'volunteer'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRole(r)}
                  className={`rounded-xl border px-3 py-2 text-xs font-medium transition sm:text-sm ${
                    role === r
                      ? 'border-[#1B4332] bg-[#1B4332] text-[#FAF6EF]'
                      : 'border-[#D8CCB8] bg-[#FAF6EF]/50 text-[#1A261F] hover:border-[#2D6A4F]'
                  }`}
                >
                  {t(`roles.${r}`)}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="reg-name" className="mb-1.5 block text-sm font-medium text-[#1A261F]">
                {t('auth.nameLabel')}
              </label>
              <input
                id="reg-name"
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t('auth.namePlaceholder')}
                className="w-full rounded-xl border border-[#D8CCB8] bg-[#FAF6EF]/50 px-3.5 py-2.5 text-sm outline-none focus:border-[#1B4332]"
              />
            </div>

            <div>
              <label htmlFor="reg-locality" className="mb-1.5 block text-sm font-medium text-[#1A261F]">
                {t('auth.areaLabel')}
              </label>
              <select
                id="reg-locality"
                required
                value={localityId}
                onChange={(e) => setLocalityId(e.target.value)}
                className="w-full rounded-xl border border-[#D8CCB8] bg-[#FAF6EF]/50 px-3.5 py-2.5 text-sm outline-none focus:border-[#1B4332]"
              >
                {localities.length === 0 && <option value="">{t('auth.loadingAreas')}</option>}
                {localities.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.area}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="reg-email" className="mb-1.5 block text-sm font-medium text-[#1A261F]">
              {t('auth.email')}
            </label>
            <input
              id="reg-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t('auth.emailPlaceholder')}
              className="w-full rounded-xl border border-[#D8CCB8] bg-[#FAF6EF]/50 px-3.5 py-2.5 text-sm outline-none focus:border-[#1B4332]"
            />
          </div>

          <div>
            <label htmlFor="reg-password" className="mb-1.5 block text-sm font-medium text-[#1A261F]">
              {t('auth.passwordMin')}
            </label>
            <input
              id="reg-password"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t('auth.passwordMinPlaceholder')}
              className="w-full rounded-xl border border-[#D8CCB8] bg-[#FAF6EF]/50 px-3.5 py-2.5 text-sm outline-none focus:border-[#1B4332]"
            />
          </div>

          {inviteRequired && (
            <div>
              <label htmlFor="reg-invite" className="mb-1.5 block text-sm font-medium text-[#1A261F]">
                {t('auth.inviteCodeLabel')}
              </label>
              <input
                id="reg-invite"
                type="text"
                required
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value)}
                placeholder={t('auth.inviteCodePlaceholder')}
                className="w-full rounded-xl border border-[#D8CCB8] bg-[#FAF6EF]/50 px-3.5 py-2.5 text-sm outline-none focus:border-[#1B4332]"
              />
            </div>
          )}

          {role === 'ngo' && (
            <div className="space-y-3 rounded-2xl border border-[#E5DAC8] bg-[#FAF6EF]/70 p-4">
              <label className="flex items-center gap-2.5 text-sm font-medium text-[#1A261F]">
                <input
                  type="checkbox"
                  checked={nightShelter}
                  onChange={(e) => setNightShelter(e.target.checked)}
                  className="h-4 w-4 rounded border-[#1B4332] text-[#1B4332]"
                />
                {t('auth.nightShelterCheck')}
              </label>

              <div>
                <label htmlFor="reg-cap" className="mb-1 block text-xs font-medium text-[#5A6760]">
                  {t('auth.capacityLabel')}
                </label>
                <input
                  id="reg-cap"
                  type="number"
                  min={1}
                  max={10000}
                  value={capacityPerDay}
                  onChange={(e) => setCapacityPerDay(Number(e.target.value))}
                  className="w-36 rounded-lg border border-[#D8CCB8] bg-white px-3 py-1.5 text-sm"
                />
              </div>

              <div>
                <span className="mb-1.5 block text-xs font-medium text-[#5A6760]">{t('auth.dietPrefsLabel')}</span>
                <div className="flex flex-wrap gap-2">
                  {DIET_KEYS.map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => toggleDiet(val)}
                      className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                        dietPrefs.includes(val)
                          ? 'bg-[#2D6A4F] text-white'
                          : 'border border-[#D8CCB8] bg-white text-[#1A261F]'
                      }`}
                    >
                      {t(`diet.${val}`)}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || !localityId}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#1B4332] px-4 py-2.5 text-sm font-semibold text-[#FAF6EF] transition hover:bg-[#2D6A4F] disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {submitting ? t('auth.creatingAccount') : t('auth.createAccount')}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-[#5A6760]">
          {t('auth.alreadyRegistered')}{' '}
          <Link to="/login" className="font-semibold text-[#1B4332] hover:underline">
            {t('common.signIn')}
          </Link>
        </p>
      </div>
    </div>
  );
}
