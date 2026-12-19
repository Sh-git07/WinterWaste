import { useTranslation } from 'react-i18next';
import { setAppLanguage } from '../i18n';

export function LanguageToggle({ compact = false }: { compact?: boolean }) {
  const { i18n } = useTranslation();
  const isHindi = i18n.language.startsWith('hi');

  return (
    <div
      role="group"
      aria-label="Language"
      className={`inline-flex items-center rounded-xl border border-[#D8CCB8] bg-white p-0.5 text-xs font-semibold ${
        compact ? 'text-[11px]' : ''
      }`}
    >
      <button
        type="button"
        onClick={() => setAppLanguage('en')}
        aria-pressed={!isHindi}
        className={`rounded-lg px-2.5 py-1 transition ${
          !isHindi ? 'bg-[#1B4332] text-[#FAF6EF]' : 'text-[#1B4332] hover:bg-[#F1E9DC]'
        }`}
      >
        EN
      </button>
      <button
        type="button"
        onClick={() => setAppLanguage('hi')}
        aria-pressed={isHindi}
        className={`rounded-lg px-2.5 py-1 transition ${
          isHindi ? 'bg-[#1B4332] text-[#FAF6EF]' : 'text-[#1B4332] hover:bg-[#F1E9DC]'
        }`}
      >
        हिन्दी
      </button>
    </div>
  );
}
