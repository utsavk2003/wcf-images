import Dexie, { Table } from 'dexie';
import { Product, Offer, ProductWithOffer, AppBackup, ImportResult } from '../types';
import seedData from '../data/seedProducts.json';
import { generateSearchTerms } from '../utils/formatters';
import { matchCatalogMedia } from '../utils/mediaMatcher';

export class WonderchefDatabase extends Dexie {
  products!: Table<Product, number>;
  offers!: Table<Offer, number>;
  meta!: Table<{ key: string; value: any }, string>;

  constructor() {
    super('WonderchefDB');

    this.version(1).stores({
      products: '++id, &sku, name, category, searchTerms, createdAt',
      offers: '++id, &sku, isActive, startDate, endDate, createdAt',
      meta: '&key',
    });
  }
}

export const db = new WonderchefDatabase();

export const CATALOG_VERSION = 'v3_2026_11_03_nov_promos';

const nonEmptyStr = (val?: string | null): string | undefined => {
  if (!val) return undefined;
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed : undefined;
};

const nonEmptyArr = (arr?: string[] | null): string[] | undefined => {
  if (!arr || arr.length === 0) return undefined;
  const cleaned = arr.map(s => (s ? s.trim() : '')).filter(Boolean);
  return cleaned.length > 0 ? cleaned : undefined;
};

const seedReferenceCatalog: Array<Partial<Product>> = (seedData as any[]).map(item => ({
  sku: String(item.sku).trim(),
  name: String(item.name || '').trim(),
  images: nonEmptyArr(item.images),
  primaryImage: nonEmptyStr(item.primaryImage),
  imageUrl: nonEmptyStr(item.imageUrl),
  productUrl: nonEmptyStr(item.productUrl),
}));

const seedMediaMap: Map<string, Partial<Product>> = new Map(
  seedReferenceCatalog.map(item => [String(item.sku).trim(), item])
);

const checkedLiveSkus = new Set<string>();

/**
 * Resolves product media and store URLs by prioritizing non-empty incoming values,
 * then existing DB metadata, then built-in seed catalogue metadata,
 * then smart name/combo component matching against verified catalog items.
 */
export function resolveProductMedia(
  incoming: Partial<Product>,
  existing?: Partial<Product>,
  seed?: Partial<Product>,
  referenceCatalog?: Array<Partial<Product>>
): { images: string[]; primaryImage: string; imageUrl?: string; productUrl: string } {
  const matched =
    !nonEmptyArr(incoming.images) &&
    !nonEmptyArr(existing?.images) &&
    !nonEmptyArr(seed?.images) &&
    incoming.name &&
    referenceCatalog
      ? matchCatalogMedia(incoming.name, referenceCatalog)
      : null;

  const images =
    nonEmptyArr(incoming.images) ??
    nonEmptyArr(existing?.images) ??
    nonEmptyArr(seed?.images) ??
    nonEmptyArr(matched?.images) ??
    [];
  const primaryImage =
    nonEmptyStr(incoming.primaryImage) ??
    nonEmptyStr(existing?.primaryImage) ??
    nonEmptyStr(seed?.primaryImage) ??
    nonEmptyStr(matched?.primaryImage) ??
    images[0] ??
    '';
  const imageUrl =
    nonEmptyStr(incoming.imageUrl) ??
    nonEmptyStr(existing?.imageUrl) ??
    nonEmptyStr(seed?.imageUrl);
  const productUrl =
    nonEmptyStr(incoming.productUrl) ??
    nonEmptyStr(existing?.productUrl) ??
    nonEmptyStr(seed?.productUrl) ??
    nonEmptyStr(matched?.productUrl) ??
    '';

  return {
    images,
    primaryImage,
    ...(imageUrl ? { imageUrl } : {}),
    productUrl,
  };
}

/**
 * Builds a minimal patch to restore missing images/store links from seed or matched data
 * without modifying any imported product names, prices, categories, or custom SKUs.
 */
export function buildMediaRepairPatch(
  dbProduct: Product,
  seed?: Partial<Product>
): Partial<Product> | null {
  if (!seed) return null;

  const patch: Partial<Product> = {};
  let needsUpdate = false;

  // Replace stale non-existent local fallback (/products/8000xxxx.jpg) when seed provides verified HTTPS CDN media
  const staleLocalOnly =
    Boolean(dbProduct.primaryImage) &&
    dbProduct.primaryImage === `/products/${String(dbProduct.sku).trim()}.jpg` &&
    Boolean(seed.primaryImage && seed.primaryImage.startsWith('http'));

  if ((!nonEmptyArr(dbProduct.images) || staleLocalOnly) && nonEmptyArr(seed.images)) {
    patch.images = seed.images;
    needsUpdate = true;
  }
  if ((!nonEmptyStr(dbProduct.primaryImage) || staleLocalOnly) && nonEmptyStr(seed.primaryImage)) {
    patch.primaryImage = seed.primaryImage;
    needsUpdate = true;
  }
  if (!nonEmptyStr(dbProduct.imageUrl) && nonEmptyStr(seed.imageUrl)) {
    patch.imageUrl = seed.imageUrl;
    needsUpdate = true;
  }
  if (!nonEmptyStr(dbProduct.productUrl) && nonEmptyStr(seed.productUrl)) {
    patch.productUrl = seed.productUrl;
    needsUpdate = true;
  }

  return needsUpdate ? patch : null;
}

/**
 * Restores any missing images or store URLs in IndexedDB from built-in seed data and combo/variant matching
 * while keeping imported prices intact.
 */
export async function repairMissingProductMediaFromSeed(): Promise<number> {
  const allDbProducts = await db.products.toArray();
  const now = new Date().toISOString();
  const combinedCatalog = [...seedReferenceCatalog, ...allDbProducts];
  const updates: Array<{ id: number; patch: Partial<Product> }> = [];

  for (const p of allDbProducts) {
    if (!p.id) continue;
    const sku = String(p.sku).trim();
    const fallbackMedia = seedMediaMap.get(sku) ?? matchCatalogMedia(p.name, combinedCatalog) ?? undefined;
    const patch = buildMediaRepairPatch(p, fallbackMedia);
    if (patch) {
      updates.push({ id: p.id, patch: { ...patch, updatedAt: now } });
    }
  }

  if (updates.length > 0) {
    await db.transaction('rw', db.products, async () => {
      for (const u of updates) {
        await db.products.update(u.id, u.patch);
      }
    });
  }

  return updates.length;
}

/**
 * Queries /api/fetch-media in small batches for any products that still lack images
 * (e.g., brand-new monthly SKUs or store launches) and persists found media into IndexedDB.
 */
export async function enrichMissingProductMediaFromStore(force = false): Promise<number> {
  if (typeof fetch !== 'function') return 0;

  const allDbProducts = await db.products.toArray();
  const missing = allDbProducts.filter(p => {
    const sku = String(p.sku).trim();
    const hasMedia = Boolean(nonEmptyStr(p.primaryImage) && nonEmptyArr(p.images));
    return p.id && !hasMedia && (force || !checkedLiveSkus.has(sku));
  });

  if (missing.length === 0) return 0;

  let totalUpdated = 0;
  const now = new Date().toISOString();

  for (let i = 0; i < missing.length; i += 10) {
    const batch = missing.slice(i, i + 10);
    batch.forEach(p => checkedLiveSkus.add(String(p.sku).trim()));

    try {
      const resp = await fetch('/api/fetch-media', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: batch.map(p => ({ sku: p.sku, name: p.name })),
        }),
      });
      if (!resp.ok) continue;

      const data = await resp.json();
      const results: Record<string, { images?: string[]; primaryImage?: string; productUrl?: string }> = data?.results || {};

      const batchUpdates: Array<{ id: number; patch: Partial<Product> }> = [];
      for (const p of batch) {
        if (!p.id) continue;
        const found = results[String(p.sku).trim()];
        if (found && found.images && found.images.length > 0) {
          batchUpdates.push({
            id: p.id,
            patch: {
              images: found.images,
              primaryImage: found.primaryImage || found.images[0],
              imageUrl: found.primaryImage || found.images[0],
              ...(found.productUrl && !nonEmptyStr(p.productUrl) ? { productUrl: found.productUrl } : {}),
              updatedAt: now,
            },
          });
        }
      }

      if (batchUpdates.length > 0) {
        await db.transaction('rw', db.products, async () => {
          for (const u of batchUpdates) {
            await db.products.update(u.id, u.patch);
          }
        });
        totalUpdated += batchUpdates.length;
      }
    } catch {
      // Offline or serverless unavailable; silently continue without breaking offline mode
    }
  }

  return totalUpdated;
}

/**
 * Automatically seeds the database on initial launch if empty, or updates existing records if catalog version changed
 */
export async function seedInitialDataIfNeeded(): Promise<number> {
  const count = await db.products.count();
  const now = new Date().toISOString();
  const [versionMeta, importMeta] = await Promise.all([
    db.meta.get('catalogVersion'),
    db.meta.get('lastImportDate'),
  ]);

  // If already seeded on latest version OR user manually uploaded a monthly Excel, keep their catalogue intact and repair any missing media
  if (count > 0 && ((versionMeta && versionMeta.value === CATALOG_VERSION) || importMeta?.value)) {
    await repairMissingProductMediaFromSeed();
    if (!versionMeta || versionMeta.value !== CATALOG_VERSION) {
      await db.meta.put({ key: 'catalogVersion', value: CATALOG_VERSION });
    }
    return count;
  }

  const seedProducts: Product[] = (seedData as any[]).map((item, idx) => {
    const sku = String(item.sku).trim();
    const name = String(item.name).trim();
    const category = String(item.category || 'Uncategorized').trim();

    return {
      sno: item.sno ?? (idx + 1),
      sku,
      name,
      category,
      mop: item.mop ?? null,
      mrp: item.mrp ?? null,
      distributorAmount: item.distributorAmount ?? null,
      memberAmount: item.memberAmount ?? null,
      unit: item.unit || 'PCS',
      remarks: item.remarks || null,
      searchTerms: generateSearchTerms({ sku, name, category }),
      images: item.images || [`/products/${sku}.jpg`],
      primaryImage: item.primaryImage || (item.images && item.images[0]) || `/products/${sku}.jpg`,
      ...(item.imageUrl ? { imageUrl: item.imageUrl } : {}),
      productUrl: item.productUrl || '',
      createdAt: now,
      updatedAt: now,
    };
  });

  await db.transaction('rw', db.products, db.meta, async () => {
    if (count === 0) {
      // First time fresh seed
      await db.products.bulkAdd(seedProducts);
      await db.meta.put({ key: 'initialCount', value: seedProducts.length });
    } else {
      // Catalog version update: clear old cache and sync to authoritative updated catalog
      await db.products.clear();
      await db.products.bulkAdd(seedProducts);
      await db.meta.put({ key: 'initialCount', value: seedProducts.length });
    }
    await db.meta.put({ key: 'catalogVersion', value: CATALOG_VERSION });
    await db.meta.put({ key: 'lastSeeded', value: now });
  });

  return seedProducts.length;
}

/**
 * Import products from parsed Excel data
 * Mode 'merge': Updates existing by SKU, inserts new, preserves images/URLs & offers.
 * Mode 'replace': Full replacement of all products and old promotional offers while keeping images/URLs matching SKU.
 */
export async function importProductsToDb(
  incomingProducts: Product[],
  mode: 'merge' | 'replace' = 'merge'
): Promise<{ updatedCount: number; newCount: number; totalCount: number }> {
  return await db.transaction('rw', db.products, db.offers, db.meta, async () => {
    let updatedCount = 0;
    let newCount = 0;
    const now = new Date().toISOString();

    // Capture existing products before replace/merge so images & store links matching SKU are never lost
    const existingProducts = await db.products.toArray();
    const existingMap = new Map(existingProducts.map(p => [String(p.sku).trim(), p]));
    const referenceCatalog = [...seedReferenceCatalog, ...existingProducts];

    if (mode === 'replace') {
      const enrichedProducts: Product[] = incomingProducts.map(item => {
        const sku = String(item.sku).trim();
        const existing = existingMap.get(sku);
        const seed = seedMediaMap.get(sku);
        const media = resolveProductMedia(item, existing, seed, referenceCatalog);

        return {
          ...item,
          sku,
          searchTerms: generateSearchTerms({ sku, name: item.name, category: item.category }),
          ...media,
          createdAt: existing?.createdAt || item.createdAt || now,
          updatedAt: now,
        };
      });

      await db.products.clear();
      await db.offers.clear();
      await db.products.bulkAdd(enrichedProducts);
      newCount = enrichedProducts.length;
    } else {
      // Merge mode
      for (const item of incomingProducts) {
        const sku = String(item.sku).trim();
        const existing = existingMap.get(sku);
        const seed = seedMediaMap.get(sku);
        const media = resolveProductMedia(item, existing, seed, referenceCatalog);

        if (existing && existing.id) {
          await db.products.update(existing.id, {
            sno: item.sno,
            name: item.name,
            category: item.category,
            mop: item.mop,
            mrp: item.mrp,
            distributorAmount: item.distributorAmount,
            memberAmount: item.memberAmount,
            unit: item.unit,
            remarks: item.remarks,
            searchTerms: generateSearchTerms({ sku, name: item.name, category: item.category }),
            ...media,
            updatedAt: now,
          });
          updatedCount++;
        } else {
          await db.products.add({
            ...item,
            sku,
            searchTerms: generateSearchTerms({ sku, name: item.name, category: item.category }),
            ...media,
            createdAt: now,
            updatedAt: now,
          });
          newCount++;
        }
      }
    }

    await db.meta.put({ key: 'lastImportDate', value: now });
    const totalCount = await db.products.count();

    return {
      updatedCount,
      newCount,
      totalCount,
    };
  });
}

/**
 * Check if an offer is currently active and within valid dates
 */
export function isOfferValid(offer: Offer): boolean {
  if (!offer.isActive) return false;
  const today = new Date().toISOString().split('T')[0];

  if (offer.startDate && offer.startDate > today) {
    return false; // Not yet started
  }
  if (offer.endDate && offer.endDate < today) {
    return false; // Expired
  }
  return true;
}

/**
 * Retrieves all products joined with their active offers
 */
export async function getAllProductsWithOffers(): Promise<ProductWithOffer[]> {
  const [products, offers] = await Promise.all([
    db.products.toArray(),
    db.offers.toArray(),
  ]);

  const offerMap = new Map<string, Offer>();
  offers.forEach(o => {
    // Only map if valid or keep offer reference
    if (isOfferValid(o)) {
      offerMap.set(o.sku, o);
    }
  });

  return products.map(p => ({
    ...p,
    activeOffer: offerMap.get(p.sku),
  }));
}

/**
 * Add or update a promotional offer for a product
 */
export async function saveOffer(offerData: {
  sku: string;
  offerPrice: number;
  offerDescription: string;
  startDate?: string | null;
  endDate?: string | null;
  isActive: boolean;
}): Promise<void> {
  const now = new Date().toISOString();
  const existing = await db.offers.where('sku').equals(offerData.sku).first();

  if (existing && existing.id) {
    await db.offers.update(existing.id, {
      ...offerData,
      updatedAt: now,
    });
  } else {
    await db.offers.add({
      ...offerData,
      createdAt: now,
      updatedAt: now,
    });
  }
}

/**
 * Delete expired offers
 */
export async function purgeExpiredOffers(): Promise<number> {
  const today = new Date().toISOString().split('T')[0];
  const allOffers = await db.offers.toArray();
  const expiredIds = allOffers
    .filter(o => o.endDate && o.endDate < today)
    .map(o => o.id!)
    .filter(Boolean);

  if (expiredIds.length > 0) {
    await db.offers.bulkDelete(expiredIds);
  }
  return expiredIds.length;
}

/**
 * Create full application backup
 */
export async function exportDatabaseBackup(): Promise<AppBackup> {
  const [products, offers] = await Promise.all([
    db.products.toArray(),
    db.offers.toArray(),
  ]);

  return {
    version: 1,
    exportDate: new Date().toISOString(),
    products,
    offers,
  };
}

/**
 * Restore database from backup
 */
export async function restoreDatabaseBackup(backup: AppBackup): Promise<{ productsCount: number; offersCount: number }> {
  if (!backup || !Array.isArray(backup.products)) {
    throw new Error('Invalid backup file: Missing products array.');
  }

  await db.transaction('rw', db.products, db.offers, db.meta, async () => {
    await db.products.clear();
    await db.offers.clear();

    if (backup.products.length > 0) {
      await db.products.bulkAdd(backup.products);
    }
    if (backup.offers && Array.isArray(backup.offers) && backup.offers.length > 0) {
      await db.offers.bulkAdd(backup.offers);
    }

    await db.meta.put({ key: 'lastRestoreDate', value: new Date().toISOString() });
  });

  return {
    productsCount: backup.products.length,
    offersCount: backup.offers ? backup.offers.length : 0,
  };
}
