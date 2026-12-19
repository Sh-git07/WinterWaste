import { useCallback, useEffect, useReducer, useRef, useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, HelpCircle, MessageSquare, Send, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { computeJourneyStep, type GuideRole, type JourneyInputData, type JourneyStepResult } from '../guide/journeys';
import { getFaqList, searchFaq } from '../guide/faqSearch';
import {
  createInitialGuideState,
  guideUiReducer,
  INTRO_DISMISSED_KEY,
  isAuthRoute,
  shouldShowIntroBubble,
} from '../guide/guideState';
import type { Donation, PaginatedResponse } from '../types';

export const OPEN_FEEDBACK_EVENT = 'winterwaste:open-feedback';

interface ChatMessage {
  id: string;
  sender: 'bot' | 'user';
  text: string;
  suggestions?: { id: string; question: string; answer: string }[];
  showFeedbackCta?: boolean;
}

export function WinterGuide() {
  const { user } = useAuth();
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();

  const [ui, dispatch] = useReducer(
    guideUiReducer,
    undefined,
    () => createInitialGuideState(localStorage.getItem(INTRO_DISMISSED_KEY) === 'true')
  );
  const [journey, setJourney] = useState<JourneyStepResult>(() =>
    computeJourneyStep(user ? (user.role as GuideRole) : 'visitor', {})
  );
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');

  const containerRef = useRef<HTMLDivElement | null>(null);
  const launcherRef = useRef<HTMLButtonElement | null>(null);
  const prevUserRef = useRef(user);
  const prevPathRef = useRef(location.pathname);

  const closePanel = useCallback((returnFocus: boolean, fromAction = false) => {
    dispatch({ type: 'CLOSE', fromAction });
    if (returnFocus) {
      window.requestAnimationFrame(() => launcherRef.current?.focus());
    }
  }, []);

  // Close automatically on every route change
  useEffect(() => {
    if (prevPathRef.current !== location.pathname) {
      prevPathRef.current = location.pathname;
      dispatch({ type: 'ROUTE_CHANGE', pathname: location.pathname });
    }
  }, [location.pathname]);

  // Close when the user logs out
  useEffect(() => {
    if (prevUserRef.current && !user) {
      dispatch({ type: 'LOGOUT' });
    }
    prevUserRef.current = user;
  }, [user]);

  // Close on Escape and return focus to launcher
  useEffect(() => {
    if (!ui.open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closePanel(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [ui.open, closePanel]);

  // Close on tap/click outside the panel (mobile & desktop)
  useEffect(() => {
    if (!ui.open) return;
    const onOutside = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        closePanel(true);
      }
    };
    document.addEventListener('pointerdown', onOutside);
    return () => document.removeEventListener('pointerdown', onOutside);
  }, [ui.open, closePanel]);

  // Compute live journey step from existing API data whenever panel opens or user changes
  useEffect(() => {
    const role: GuideRole = user ? (user.role as GuideRole) : 'visitor';
    if (!user) {
      api
        .get<{ inviteRequired?: boolean }>('/config')
        .then(({ data }) => setJourney(computeJourneyStep('visitor', { inviteRequired: data.inviteRequired })))
        .catch(() => setJourney(computeJourneyStep('visitor', {})));
      return;
    }

    if (!ui.open) {
      setJourney(computeJourneyStep(role, { hasArea: Boolean(user.area) }));
      return;
    }

    const loadProgress = async () => {
      const data: JourneyInputData = {
        hasArea: Boolean(user.area),
        hasNgoProfileSetup: role === 'ngo' ? Boolean(user.area && user.capacityPerDay) : true,
      };
      try {
        if (role === 'donor') {
          const res = await api.get<PaginatedResponse<Donation>>('/donations/mine', { params: { limit: 10 } });
          data.donations = res.data.items.map((d) => ({
            donationId: d.donationId,
            status: d.status,
            effectiveStatus: d.effectiveStatus,
            hasPickupCode: Boolean(d.delivery?.pickupCode),
          }));
        } else if (role === 'ngo') {
          const res = await api.get<PaginatedResponse<Donation>>('/claims/mine', { params: { limit: 10 } });
          data.claims = res.data.items.map((d) => ({
            donationId: d.donationId,
            status: d.status,
            effectiveStatus: d.effectiveStatus,
          }));
        } else if (role === 'volunteer') {
          const [openRes, mineRes] = await Promise.all([
            api.get<PaginatedResponse<Donation>>('/tasks/open', { params: { limit: 5 } }),
            api.get<PaginatedResponse<Donation>>('/tasks/mine', { params: { limit: 10 } }),
          ]);
          data.openTasksCount = openRes.data.items.length;
          data.tasks = mineRes.data.items.map((d) => ({
            donationId: d.donationId,
            status: d.status,
            effectiveStatus: d.effectiveStatus,
          }));
        }
      } catch {
        // Offline or temporary error -> fall back cleanly to role baseline
      }
      setJourney(computeJourneyStep(role, data));
    };

    void loadProgress();
  }, [user, ui.open]);

  const faqList = getFaqList(i18n.language);
  const quickChips = faqList.slice(0, 4);

  function askQuestion(queryText: string) {
    const trimmed = queryText.trim();
    if (!trimmed) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text: trimmed,
    };

    const res = searchFaq(trimmed, i18n.language);
    const botMsg: ChatMessage = res.matched
      ? {
          id: `b-${Date.now() + 1}`,
          sender: 'bot',
          text: res.matched.answer,
        }
      : {
          id: `b-${Date.now() + 1}`,
          sender: 'bot',
          text: t('guide.notSure'),
          suggestions: res.topSuggestions,
          showFeedbackCta: true,
        };

    setMessages((prev) => [...prev, userMsg, botMsg]);
    setInput('');
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    askQuestion(input);
  }

  function dismissIntro() {
    localStorage.setItem(INTRO_DISMISSED_KEY, 'true');
    dispatch({ type: 'DISMISS_INTRO' });
  }

  function openFeedback() {
    window.dispatchEvent(new Event(OPEN_FEEDBACK_EVENT));
  }

  function handleNextBestAction() {
    const target = journey.actionPath;
    if (target !== location.pathname) {
      navigate(target);
    }
    closePanel(true, true);
  }

  const showIntro = shouldShowIntroBubble(ui, location.pathname);
  const panelOpen = ui.open && !isAuthRoute(location.pathname);

  return (
    <div
      ref={containerRef}
      className="fixed bottom-20 right-4 z-40 flex flex-col items-end gap-2 md:bottom-6 md:right-6"
    >
      {/* First-visit intro bubble: landing page only, permanently dismissed once closed */}
      {showIntro && (
        <div className="flex max-w-xs items-center gap-2 rounded-2xl border border-[#D8CCB8] bg-white px-3.5 py-2.5 text-xs text-[#1A261F] shadow-md">
          <span>{t('guide.introBubble')}</span>
          <button
            type="button"
            onClick={dismissIntro}
            aria-label={t('guide.dismissIntro')}
            className="rounded-lg p-1 text-[#6A766F] hover:bg-[#FAF6EF]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Expanded panel */}
      {panelOpen && (
        <section
          role="dialog"
          aria-label={t('guide.panelTitle')}
          className="flex max-h-[75vh] w-[min(92vw,24rem)] flex-col overflow-hidden rounded-3xl border border-[#D8CCB8] bg-[#FAF6EF] shadow-xl"
        >
          <header className="flex items-center justify-between bg-[#1B4332] px-4 py-3 text-[#FAF6EF]">
            <div>
              <div className="font-display text-base font-semibold">{t('guide.panelTitle')}</div>
              <div className="text-[10px] text-[#CBE0D5]">{t('guide.subtitle')}</div>
            </div>
            <button
              type="button"
              onClick={() => closePanel(true)}
              aria-label={t('common.close')}
              className="rounded-xl p-1.5 text-[#CBE0D5] hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </header>

          {/* Current journey step card */}
          <div className="border-b border-[#E5DAC8] bg-white p-3.5">
            <div className="mb-1 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-[#52796F]">
              <span>{t('guide.stepProgress', { current: journey.stepIndex, total: journey.totalSteps })}</span>
            </div>
            <div className="text-sm font-semibold text-[#1B4332]">{t(journey.titleKey)}</div>
            <p className="mt-0.5 text-xs text-[#4C5952]">{t(journey.descKey)}</p>
            <button
              type="button"
              onClick={handleNextBestAction}
              className="mt-2.5 inline-flex items-center gap-1.5 rounded-xl bg-[#1B4332] px-3 py-1.5 text-xs font-semibold text-[#FAF6EF] hover:bg-[#2D6A4F]"
            >
              {t(journey.actionLabelKey)}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Message list */}
          <div aria-live="polite" className="flex-1 space-y-2.5 overflow-y-auto p-3.5 text-xs">
            {messages.length === 0 && (
              <div>
                <div className="mb-1.5 text-[11px] font-semibold text-[#52796F]">
                  {t('guide.quickTopics')}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {quickChips.map((chip) => (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => askQuestion(chip.question)}
                      className="rounded-full border border-[#D8CCB8] bg-white px-2.5 py-1 text-left text-[11px] font-medium text-[#1B4332] hover:bg-[#F1E9DC]"
                    >
                      {chip.question}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3 py-2 leading-relaxed ${
                    m.sender === 'user'
                      ? 'bg-[#1B4332] text-[#FAF6EF]'
                      : 'border border-[#E5DAC8] bg-white text-[#1A261F]'
                  }`}
                >
                  {m.text}
                </div>

                {m.suggestions && m.suggestions.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {m.suggestions.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => askQuestion(s.question)}
                        className="rounded-full border border-[#D8CCB8] bg-white px-2.5 py-1 text-[11px] font-medium text-[#1B4332] hover:bg-[#F1E9DC]"
                      >
                        {s.question}
                      </button>
                    ))}
                  </div>
                )}

                {m.showFeedbackCta && (
                  <button
                    type="button"
                    onClick={openFeedback}
                    className="mt-1.5 inline-flex items-center gap-1 rounded-xl border border-[#C97A2B] bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-[#8A4F12] hover:bg-amber-100"
                  >
                    <MessageSquare className="h-3 w-3" />
                    {t('guide.sendFeedback')}
                  </button>
                )}
              </div>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="flex items-center gap-2 border-t border-[#E5DAC8] bg-white p-2.5">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={t('guide.inputPlaceholder')}
              aria-label={t('guide.inputPlaceholder')}
              className="flex-1 rounded-xl border border-[#D8CCB8] bg-[#FAF6EF] px-3 py-2 text-xs outline-none focus:border-[#1B4332]"
            />
            <button
              type="submit"
              aria-label={t('guide.send')}
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#1B4332] text-[#FAF6EF] hover:bg-[#2D6A4F]"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </section>
      )}

      {/* Floating toggle button */}
      <button
        ref={launcherRef}
        type="button"
        onClick={() => {
          localStorage.setItem(INTRO_DISMISSED_KEY, 'true');
          dispatch({ type: 'TOGGLE' });
        }}
        aria-expanded={panelOpen}
        className="relative inline-flex items-center gap-2 rounded-full bg-[#1B4332] px-4 py-3 text-xs font-semibold text-[#FAF6EF] shadow-lg transition hover:bg-[#2D6A4F]"
      >
        <HelpCircle className="h-4 w-4" />
        <span>{t('guide.buttonLabel')}</span>
        {ui.showPulseDot && !panelOpen && (
          <span
            aria-hidden="true"
            className="absolute -right-0.5 -top-0.5 flex h-3 w-3"
          >
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#C97A2B] opacity-75" />
            <span className="relative inline-flex h-3 w-3 rounded-full bg-[#C97A2B]" />
          </span>
        )}
      </button>
    </div>
  );
}
