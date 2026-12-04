import type {CustomerMode, Product, QuoteSnapshot} from '../types/catalog';

export function formatBrl(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatUsd(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso));
}

export function formatCountdown(secondsRemaining: number): string {
  const safe = Math.max(0, Math.floor(secondsRemaining));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function computeProductPriceBrl(
  product: Product,
  quote: QuoteSnapshot,
  mode: CustomerMode
): number {
  let base = product.fixedPriceBrl ?? 0;

  if (product.dynamicGoldLinked && product.weightGrams) {
    const is24k = product.purity?.includes('999.9') || product.purity?.includes('24k');
    const gramRate = is24k ? quote.goldBrlPerGram24k : quote.goldBrlPerGram18k;
    const spreadMultiplier = 1 + (product.spreadPct ?? 3.5) / 100;
    base = product.weightGrams * gramRate * spreadMultiplier;
  }

  if (mode === 'B2B') {
    base = base * (1 - product.b2bDiscountPct / 100);
  }

  return Number(base.toFixed(2));
}

export function categoryLabel(category: Product['category']): string {
  switch (category) {
    case 'bullion':
      return 'Ouro de Investimento';
    case 'jewelry':
      return 'Alta Joalheria';
    case 'gemstone':
      return 'Gema Certificada';
  }
}
