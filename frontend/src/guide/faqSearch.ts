import type { FaqEntry } from './faq.types';
import { FAQ_EN } from './faq.en';
import { FAQ_HI } from './faq.hi';

export interface FaqSearchResult {
  matched: FaqEntry | null;
  confidence: number;
  topSuggestions: FaqEntry[];
}

export const FAQ_CONFIDENCE_THRESHOLD = 0.28;

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2);
}

function scoreEntry(query: string, queryTokens: string[], entry: FaqEntry): number {
  if (queryTokens.length === 0) return 0;

  const qLower = query.toLowerCase().trim();
  const entryText = `${entry.question} ${entry.keywords.join(' ')}`.toLowerCase();

  let score = 0;

  // Direct substring boost on question
  if (qLower.length >= 4 && entry.question.toLowerCase().includes(qLower)) {
    score += 0.65;
  }

  let matchedTokens = 0;
  for (const tok of queryTokens) {
    if (entry.keywords.some((kw) => kw.toLowerCase() === tok)) {
      matchedTokens += 1.2;
    } else if (entryText.includes(tok)) {
      matchedTokens += 0.9;
    } else if (tok.length >= 4) {
      // Simple prefix fuzzy match (e.g. "expir" matches "expired" / "expire")
      const prefix = tok.slice(0, 4);
      if (entryText.includes(prefix)) {
        matchedTokens += 0.5;
      }
    }
  }

  score += matchedTokens / Math.max(queryTokens.length, 2);
  return Math.min(1, score);
}

export function getFaqList(lang: string): FaqEntry[] {
  return lang.startsWith('hi') ? FAQ_HI : FAQ_EN;
}

export function searchFaq(query: string, lang: string): FaqSearchResult {
  const list = getFaqList(lang);
  const tokens = tokenize(query);

  if (tokens.length === 0) {
    return {
      matched: null,
      confidence: 0,
      topSuggestions: list.slice(0, 3),
    };
  }

  const scored = list
    .map((entry) => ({ entry, score: scoreEntry(query, tokens, entry) }))
    .sort((a, b) => b.score - a.score);

  const best = scored[0];
  const topSuggestions = scored.slice(0, 3).map((s) => s.entry);

  if (best && best.score >= FAQ_CONFIDENCE_THRESHOLD) {
    return {
      matched: best.entry,
      confidence: Math.round(best.score * 100) / 100,
      topSuggestions,
    };
  }

  return {
    matched: null,
    confidence: best ? Math.round(best.score * 100) / 100 : 0,
    topSuggestions,
  };
}
