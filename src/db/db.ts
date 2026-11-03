import Dexie, { Table } from 'dexie';
import { Product, Offer, ProductWithOffer, AppBackup, ImportResult } from '../types';
import seedData from '../data/seedProducts.json';
import { generateSearchTerms } from '../utils/formatters';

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

export const CATALOG_VERSION = 'v2_2026_11_03_clean';

/**
 * Automatically seeds the database on initial launch if empty, or updates existing records if catalog version changed
 */
export async function seedInitialDataIfNeeded(): Promise<number> {
  const count = await db.products.count();
  const now = new Date().toISOString();
  const versionMeta = await db.meta.get('catalogVersion');

  // If already seeded and on the latest catalog version, return immediately
  if (count > 0 && versionMeta && versionMeta.value === CATALOG_VERSION) {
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
      productUrl: item.productUrl || '',
      createdAt: now,
      updatedAt: now,
    };
  });

  const seedMap = new Map(seedProducts.map(s => [s.sku, s]));

  await db.transaction('rw', db.products, db.meta, async () => {
    if (count === 0) {
      // First time fresh seed
      await db.products.bulkAdd(seedProducts);
      await db.meta.put({ key: 'initialCount', value: seedProducts.length });
    } else {
      // Catalog version update: update existing products to sync new names/prices/cleanups
      const allDbProducts = await db.products.toArray();
      for (const p of allDbProducts) {
        const seedItem = seedMap.get(p.sku);
        if (seedItem && p.id) {
          await db.products.update(p.id, {
            sno: seedItem.sno,
            name: seedItem.name,
            category: seedItem.category,
            mop: seedItem.mop,
            mrp: seedItem.mrp,
            distributorAmount: seedItem.distributorAmount,
            memberAmount: seedItem.memberAmount,
            unit: seedItem.unit,
            remarks: seedItem.remarks,
            searchTerms: generateSearchTerms(seedItem),
            images: seedItem.images || p.images,
            primaryImage: seedItem.primaryImage || p.primaryImage,
            productUrl: seedItem.productUrl || p.productUrl,
            updatedAt: now,
          });
        }
      }
    }
    await db.meta.put({ key: 'catalogVersion', value: CATALOG_VERSION });
    await db.meta.put({ key: 'lastSeeded', value: now });
  });

  return seedProducts.length;
}

/**
 * Import products from parsed Excel data
 * Mode 'merge': Updates existing by SKU, inserts new, preserves offers.
 * Mode 'replace': Replaces all products, preserves offers.
 */
export async function importProductsToDb(
  incomingProducts: Product[],
  mode: 'merge' | 'replace' = 'merge'
): Promise<{ updatedCount: number; newCount: number; totalCount: number }> {
  return await db.transaction('rw', db.products, db.meta, async () => {
    let updatedCount = 0;
    let newCount = 0;
    const now = new Date().toISOString();

    if (mode === 'replace') {
      await db.products.clear();
      await db.products.bulkAdd(incomingProducts);
      newCount = incomingProducts.length;
    } else {
      // Merge mode
      for (const item of incomingProducts) {
        const existing = await db.products.where('sku').equals(item.sku).first();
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
            searchTerms: generateSearchTerms(item),
            images: item.images ?? existing.images,
            primaryImage: item.primaryImage ?? existing.primaryImage,
            productUrl: item.productUrl ?? existing.productUrl,
            updatedAt: now,
          });
          updatedCount++;
        } else {
          await db.products.add({
            ...item,
            searchTerms: generateSearchTerms(item),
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
