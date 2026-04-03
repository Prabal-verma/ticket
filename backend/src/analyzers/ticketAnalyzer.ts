import {
  Category,
  Priority,
  CATEGORY_KEYWORDS,
  URGENCY_KEYWORDS,
  SECURITY_KEYWORDS,
  PRIORITY_RULES,
  CATEGORY_PRIORITY_BOOST,
} from '../config/keywords';

export interface AnalysisResult {
  category: Category;
  priority: Priority;
  isUrgent: boolean;
  confidence: number;
  keywords: string[];
  signals: string[];
}

function normalize(text: string): string {
  return text.toLowerCase().replace(/[^\w\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

function countMatches(normalized: string, phrases: string[]): { hits: string[]; score: number } {
  const hits: string[] = [];
  let score = 0;
  for (const phrase of phrases) {
    if (normalized.includes(phrase.toLowerCase())) {
      hits.push(phrase);
      score++;
    }
  }
  return { hits, score };
}

function classifyCategory(
  normalized: string,
): { category: Category; score: number; matchedKeywords: string[] } {
  let topCategory: Category = 'Other';
  let topScore = 0;
  let topMatched: string[] = [];

  const categories = Object.keys(CATEGORY_KEYWORDS) as Category[];

  for (const cat of categories) {
    if (cat === 'Other') continue;
    const entries = CATEGORY_KEYWORDS[cat];
    let score = 0;
    const matched: string[] = [];

    for (const [kw, weight] of entries) {
      if (normalized.includes(kw.toLowerCase())) {
        score += weight;
        matched.push(kw);
      }
    }

    if (score > topScore) {
      topScore = score;
      topCategory = cat;
      topMatched = matched;
    }
  }

  // Fall back to Other if no non-Other category matched
  if (topScore === 0) {
    const otherEntries = CATEGORY_KEYWORDS['Other'];
    for (const [kw] of otherEntries) {
      if (normalized.includes(kw.toLowerCase())) {
        topMatched.push(kw);
      }
    }
    topCategory = 'Other';
  }

  return { category: topCategory, score: topScore, matchedKeywords: topMatched };
}

function detectUrgency(normalized: string): { isUrgent: boolean; matchedUrgency: string[] } {
  const { hits } = countMatches(normalized, URGENCY_KEYWORDS);
  return { isUrgent: hits.length > 0, matchedUrgency: hits };
}

function detectSecurity(normalized: string): boolean {
  return SECURITY_KEYWORDS.some((kw) => normalized.includes(kw.toLowerCase()));
}

function determinePriority(
  categoryScore: number,
  category: Category,
  isUrgent: boolean,
  isSecurity: boolean,
): Priority {
  // Custom rule: security tickets are always P0
  if (isSecurity) return 'P0';

  const boost = CATEGORY_PRIORITY_BOOST[category] ?? 0;
  const effectiveScore = categoryScore + boost;

  // Tiered priority: urgency + high score → P0, urgency alone → P1,
  // high score non-urgent → P1, medium score → P2, everything else → P3
  for (const rule of PRIORITY_RULES) {
    if (effectiveScore >= rule.minScore && isUrgent === rule.isUrgent) {
      return rule.priority;
    }
  }

  // Urgent messages always get at least P2 even with no keyword matches
  if (isUrgent) return 'P2';

  return 'P3';
}

function computeConfidence(topScore: number, allScores: number[]): number {
  const total = allScores.reduce((a, b) => a + b, 0);
  if (total === 0) return 0;
  return Math.min(topScore / total, 1);
}

export function analyze(message: string): AnalysisResult {
  if (!message || message.trim().length === 0) {
    return {
      category: 'Other',
      priority: 'P3',
      isUrgent: false,
      confidence: 0,
      keywords: [],
      signals: ['no_content'],
    };
  }

  const normalized = normalize(message);

  // Category scoring across all categories (for confidence calculation)
  const allCategoryScores: number[] = [];
  const categories = Object.keys(CATEGORY_KEYWORDS) as Category[];
  for (const cat of categories) {
    if (cat === 'Other') {
      allCategoryScores.push(0);
      continue;
    }
    let score = 0;
    for (const [kw, weight] of CATEGORY_KEYWORDS[cat]) {
      if (normalized.includes(kw.toLowerCase())) score += weight;
    }
    allCategoryScores.push(score);
  }

  const { category, score: topScore, matchedKeywords } = classifyCategory(normalized);
  const { isUrgent, matchedUrgency } = detectUrgency(normalized);
  const isSecurity = detectSecurity(normalized);

  const priority = determinePriority(topScore, category, isUrgent, isSecurity);

  const signals: string[] = [];
  if (isSecurity) signals.push('security_escalation');
  if (isUrgent) signals.push('urgency_detected');
  if (topScore >= 5) signals.push('high_keyword_density');
  if (topScore >= 3 && topScore < 5) signals.push('medium_keyword_density');
  if (topScore > 0 && topScore < 3) signals.push('low_keyword_density');
  if (topScore === 0) signals.push('no_category_match');
  const boost = CATEGORY_PRIORITY_BOOST[category] ?? 0;
  if (boost > 0) signals.push(`category_boost_${category.toLowerCase().replace(/\s/g, '_')}`);

  const keywords = Array.from(new Set([...matchedKeywords, ...matchedUrgency]));

  const confidence = computeConfidence(topScore, allCategoryScores);

  return {
    category,
    priority,
    isUrgent,
    confidence: Math.round(confidence * 100) / 100,
    keywords,
    signals,
  };
}
