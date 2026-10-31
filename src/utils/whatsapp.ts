import { SelectedItem, ShareConfig } from '../types';
import { formatINR } from './formatters';

export const DEFAULT_SHARE_CONFIG: ShareConfig = {
  includeMrp: true,
  includeOfferPrice: false,
  includeSellingPrice: true,
  includeQuantity: true,
  includeItemTotal: true,
  includeGrandTotal: true,
  includeSku: false,
  includeImageLink: false,
  attachImages: true,
  // STRICT PRIVACY: Internal prices MUST be false by default
  includeDistributorAmount: false,
  includeMemberAmount: false,
  customHeader: 'DG Enterprise - Wonderchef Authorized Distributor',
  customFooter: 'Thank you for your enquiry! Please let us know if you have any questions or would like to proceed with your order.',
};

/**
 * Builds the professional WhatsApp formatted text from selected items
 */
export function buildWhatsAppMessage(items: SelectedItem[], config: ShareConfig = DEFAULT_SHARE_CONFIG): string {
  if (items.length === 0) {
    return '';
  }

  const lines: string[] = [];

  // Header
  if (config.customHeader && config.customHeader.trim()) {
    lines.push(`*${config.customHeader.trim()}*`);
    lines.push('');
  }

  let grandTotal = 0;

  // Items
  items.forEach((item, index) => {
    const itemNumber = `${index + 1}.`;
    lines.push(`*${itemNumber} ${item.product.name}*`);

    if (config.includeImageLink) {
      const img = item.product.primaryImage || item.product.imageUrl || (item.product.images && item.product.images[0]);
      if (img) {
        lines.push(`Photo: ${img}`);
      }
    }

    if (config.includeSku && item.product.sku) {
      lines.push(`SKU: ${item.product.sku}`);
    }

    if (config.includeMrp && item.product.mrp !== null) {
      lines.push(`MRP: ${formatINR(item.product.mrp)}`);
    }

    // Offer Price (if active offer exists and option enabled)
    if (config.includeOfferPrice && item.activeOffer && item.activeOffer.offerPrice) {
      const desc = item.activeOffer.offerDescription ? ` (${item.activeOffer.offerDescription})` : '';
      lines.push(`Offer Price: ${formatINR(item.activeOffer.offerPrice)}${desc}`);
    }

    // Customer Selling Price
    if (config.includeSellingPrice && item.customerSellingPrice > 0) {
      lines.push(`Our Price: ${formatINR(item.customerSellingPrice)}`);
    }

    // Quantity
    if (config.includeQuantity && item.quantity > 0) {
      lines.push(`Quantity: ${item.quantity}`);
    }

    // Item Subtotal (Selling price * Quantity)
    const itemTotal = (item.customerSellingPrice || 0) * (item.quantity || 1);
    if (config.includeItemTotal && item.customerSellingPrice > 0) {
      lines.push(`Total: ${formatINR(itemTotal)}`);
    }

    // STRICT INTERNAL PRICE PRIVACY CHECKS: Only if user explicitly enabled it
    if (config.includeDistributorAmount && item.product.distributorAmount !== null) {
      lines.push(`[Distributor Cost: ${formatINR(item.product.distributorAmount)}]`);
    }
    if (config.includeMemberAmount && item.product.memberAmount !== null) {
      lines.push(`[Member Cost: ${formatINR(item.product.memberAmount)}]`);
    }

    if (item.customNote && item.customNote.trim()) {
      lines.push(`Note: ${item.customNote.trim()}`);
    }

    grandTotal += itemTotal;
    lines.push(''); // blank line between items
  });

  // Grand Total
  if (config.includeGrandTotal && grandTotal > 0 && items.length > 1) {
    lines.push('-----------------------------');
    lines.push(`*Grand Total: ${formatINR(grandTotal)}*`);
    lines.push('');
  }

  // Footer
  if (config.customFooter && config.customFooter.trim()) {
    lines.push(config.customFooter.trim());
  }

  return lines.join('\n');
}

/**
 * Convert image URL to a File object for native Web Share API
 */
export async function fetchImageAsFile(url: string, filename: string): Promise<File | null> {
  if (!url) return null;
  try {
    const res = await fetch(url, { mode: 'cors' });
    if (!res.ok) return null;
    const blob = await res.blob();
    const cleanExt = (blob.type.split('/')[1] || 'jpg').replace(/[^a-z0-9]/gi, '');
    const cleanName = `${filename.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 40)}.${cleanExt}`;
    return new File([blob], cleanName, { type: blob.type || 'image/jpeg' });
  } catch (err) {
    console.warn(`Could not load image as file from ${url}:`, err);
    return null;
  }
}

/**
 * Execute native Web Share or fallback to WhatsApp URI / clipboard
 */
export async function shareToWhatsApp(
  text: string,
  files?: File[]
): Promise<{ success: boolean; method: 'web-share' | 'whatsapp-url' | 'clipboard'; error?: string }> {
  // 1. Try Native Web Share API (Primary Android native experience)
  if (typeof navigator !== 'undefined' && navigator.share) {
    try {
      const shareData: ShareData = {
        title: 'DG Enterprise - Wonderchef Quotation',
        text: text,
      };

      if (files && files.length > 0 && navigator.canShare && navigator.canShare({ files })) {
        shareData.files = files;
      }

      await navigator.share(shareData);
      return { success: true, method: 'web-share' };
    } catch (err: unknown) {
      // If user cancelled the share dialog, do not error out
      if (err instanceof Error && err.name === 'AbortError') {
        return { success: false, method: 'web-share', error: 'Share cancelled by user' };
      }
      // Otherwise proceed to fallback
      console.warn('Web Share failed, falling back:', err);
    }
  }

  // 2. Direct WhatsApp Link Fallback
  const encoded = encodeURIComponent(text);
  const waUrl = `https://wa.me/?text=${encoded}`;
  
  try {
    const win = window.open(waUrl, '_blank');
    if (win) {
      return { success: true, method: 'whatsapp-url' };
    }
  } catch (e) {
    console.warn('Window open failed:', e);
  }

  // 3. Fallback to Clipboard Copy
  try {
    await navigator.clipboard.writeText(text);
    return { success: true, method: 'clipboard' };
  } catch (clipErr) {
    return { success: false, method: 'clipboard', error: 'Could not copy to clipboard' };
  }
}
