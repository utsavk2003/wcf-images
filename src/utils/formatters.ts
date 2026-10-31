/**
 * Currency and general number formatters for Indian Rupee (INR)
 */
export function formatINR(val: number | null | undefined): string {
  if (val === null || val === undefined || isNaN(val)) {
    return '—';
  }
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(val);
}

export function formatNumberOnly(val: number | null | undefined): string {
  if (val === null || val === undefined || isNaN(val)) {
    return '';
  }
  return new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 0,
  }).format(val);
}

/**
 * Safely parse numbers from Excel or manual input
 */
export function parseNumber(val: unknown): number | null {
  if (val === null || val === undefined || val === '') {
    return null;
  }
  if (typeof val === 'number') {
    return isNaN(val) ? null : val;
  }
  const cleanStr = String(val).replace(/,/g, '').replace(/₹/g, '').trim();
  if (cleanStr === '') return null;
  const num = Number(cleanStr);
  return isNaN(num) ? null : num;
}

/**
 * Normalizes text for search indexing
 */
export function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s]/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Generates search token string combining SKU, product name, and category
 */
export function generateSearchTerms(item: { sku: string; name: string; category?: string }): string {
  const parts = [
    item.sku,
    item.name,
    item.category || '',
  ];
  return normalizeText(parts.join(' '));
}

/**
 * Format ISO or YYYY-MM-DD date to localized date string
 */
export function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return '—';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return dateStr;
  }
}
