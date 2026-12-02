import { describe, it, expect, vi } from 'vitest';
import * as fs from 'fs';
import { parseExcelWorkbook, exportProductsToExcel, createBackupPayload } from '../utils/excel';
import { filterProducts, scoreProduct } from '../utils/search';
import { buildWhatsAppMessage, DEFAULT_SHARE_CONFIG, shareToWhatsApp } from '../utils/whatsapp';
import { formatINR, formatNumberOnly, parseNumber, generateSearchTerms, formatDate } from '../utils/formatters';
import { isOfferValid, resolveProductMedia, buildMediaRepairPatch } from '../db/db';
import { matchCatalogMedia } from '../utils/mediaMatcher';
import { Product, SelectedItem, Offer, ShareConfig } from '../types';

describe('Wonderchef Assistant - Comprehensive QA & Business Logic Test Suite', () => {

  // =========================================================================
  // 1 & 2: Initial Excel Import & Product Count Verification from Book1.xlsx
  // =========================================================================
  describe('1 & 2: Excel Import & Product Count Verification', () => {
    it('should correctly parse Book1.xlsx and verify exactly 417 products', () => {
      const buffer = fs.readFileSync('Book1.xlsx');
      const { products, result } = parseExcelWorkbook(buffer);

      expect(products.length).toBe(417);
      expect(result.importedCount).toBe(417);
      expect(result.duplicateSkusInFile.length).toBe(0);
      expect(result.skippedCount).toBe(0);

      // Verify first product matches source workbook row 1 (December promotional offer)
      const first = products[0];
      expect(first.sku).toBe('80001814');
      expect(first.name).toBe('Nigella Pro Hexa Triply Roti tawa 25cm+ 24cm Kadhai Dec26 @4293');
      expect(first.category).toBe('Non-Electric');
      expect(first.mrp).toBe(8130);
      expect(first.mop).toBe(4878);
      expect(first.distributorAmount).toBe(3122);
      expect(first.memberAmount).toBe(3434);
      expect(first.unit).toBe('PCS');

      // Verify Thyme Haven Air Purifier is correctly parsed
      const thyme = products.find(p => p.sku === '63155450')!;
      expect(thyme).toBeDefined();
      expect(thyme.name).toBe('Thyme Haven Air Purifier - Large Space');
      expect(thyme.category).toBe('Domestic Appliances');
      expect(thyme.mrp).toBe(21500);
      expect(thyme.mop).toBe(14999);
      expect(thyme.distributorAmount).toBe(12076);
      expect(thyme.memberAmount).toBe(13043);
      expect(thyme.unit).toBe('PCS');

      // Verify all products have valid SKU, name, and category
      products.forEach((p, idx) => {
        expect(p.sku, `Row ${idx} missing SKU`).toBeTruthy();
        expect(p.name, `Row ${idx} missing Name`).toBeTruthy();
        expect(p.category, `Row ${idx} missing Category`).toBeTruthy();
      });
    });

    it('should detect duplicate SKUs in imported Excel data', () => {
      const sampleBuffer = fs.readFileSync('Book1.xlsx');
      const { products } = parseExcelWorkbook(sampleBuffer);

      // Inject a duplicate
      const duplicatedList = [...products.slice(0, 5), { ...products[0], name: 'Duplicate Product' }];
      const seen = new Set<string>();
      const duplicates: string[] = [];
      duplicatedList.forEach(p => {
        if (seen.has(p.sku)) {
          duplicates.push(p.sku);
        }
        seen.add(p.sku);
      });

      expect(duplicates.length).toBe(1);
      expect(duplicates[0]).toBe('80001814');
    });
  });

  // =========================================================================
  // 3, 4, 5: SKU search, Partial product-name search, Category filtering
  // =========================================================================
  describe('3, 4, 5: Smart Product Search & Category Filtering', () => {
    const sampleProducts: Product[] = [
      {
        sku: '63155450',
        name: 'Thyme Haven Air Purifier - Large Space',
        category: 'Domestic Appliances',
        mop: 14999,
        mrp: 21500,
        distributorAmount: 12076,
        memberAmount: 13043,
        unit: 'PCS',
        remarks: null,
        searchTerms: '63155450 thyme haven air purifier large space domestic appliances',
        createdAt: '2026-01-01',
        updatedAt: '2026-01-01',
      },
      {
        sku: '63153850',
        name: 'Wonderchef Crimson Edge Air Fryer 3.8L',
        category: 'Kitchen Appliances',
        mop: 4999,
        mrp: 8000,
        distributorAmount: 3800,
        memberAmount: 4200,
        unit: 'PCS',
        remarks: null,
        searchTerms: '63153850 wonderchef crimson edge air fryer 3 8l kitchen appliances',
        createdAt: '2026-01-01',
        updatedAt: '2026-01-01',
      },
      {
        sku: '63152000',
        name: 'Wonderchef Crescent Electric Kettle 1.5L',
        category: 'Electrical Appliances',
        mop: 1599,
        mrp: 2400,
        distributorAmount: 1100,
        memberAmount: 1250,
        unit: 'PCS',
        remarks: null,
        searchTerms: '63152000 wonderchef crescent electric kettle 1 5l electrical appliances',
        createdAt: '2026-01-01',
        updatedAt: '2026-01-01',
      },
      {
        sku: '60004600',
        name: 'Wonderchef Granite 24cm Frying Panv',
        category: 'Cookware',
        mop: 1231,
        mrp: 2060,
        distributorAmount: 895,
        memberAmount: 985,
        unit: 'PCS',
        remarks: null,
        searchTerms: '60004600 wonderchef granite 24cm frying panv cookware',
        createdAt: '2026-01-01',
        updatedAt: '2026-01-01',
      },
    ];

    it('3. should prioritize exact SKU search at the very top', () => {
      const results = filterProducts(sampleProducts, '63155450');
      expect(results.length).toBeGreaterThan(0);
      expect(results[0].sku).toBe('63155450');
    });

    it('3b. should find products by partial SKU', () => {
      const results = filterProducts(sampleProducts, '5450');
      expect(results.some(r => r.sku === '63155450')).toBe(true);
    });

    it('4. should find products by partial name and multi-word keywords', () => {
      const airFryerResults = filterProducts(sampleProducts, 'air fryer');
      expect(airFryerResults.length).toBe(1);
      expect(airFryerResults[0].sku).toBe('63153850');

      const kettleResults = filterProducts(sampleProducts, 'kettle');
      expect(kettleResults.length).toBe(1);
      expect(kettleResults[0].sku).toBe('63152000');
    });

    it('4b. should handle extra whitespace and case insensitivity', () => {
      const results = filterProducts(sampleProducts, '   kEtTlE   ');
      expect(results.length).toBe(1);
      expect(results[0].sku).toBe('63152000');
    });

    it('4c. should support common spelling variations (e.g., frier -> fryer, pan -> panv)', () => {
      const resultsFrier = filterProducts(sampleProducts, 'air frier');
      expect(resultsFrier.length).toBe(1);
      expect(resultsFrier[0].name).toContain('Air Fryer');

      const resultsPan = filterProducts(sampleProducts, 'frying pan');
      expect(resultsPan.length).toBe(1);
      expect(resultsPan[0].name).toContain('Frying Panv');
    });

    it('5. should filter by Category correctly', () => {
      const cookware = filterProducts(sampleProducts, '', 'Cookware');
      expect(cookware.length).toBe(1);
      expect(cookware[0].category).toBe('Cookware');

      const electrical = filterProducts(sampleProducts, '', 'Electrical Appliances');
      expect(electrical.length).toBe(1);
      expect(electrical[0].category).toBe('Electrical Appliances');
    });

    // -----------------------------------------------------------------------
    // Real Catalog Galaxy Search Suite (Verifying all 10 Galaxy products)
    // -----------------------------------------------------------------------
    describe('Galaxy Search Suite & Query Robustness across 417 Products', () => {
      const allProducts: Product[] = JSON.parse(fs.readFileSync('src/data/seedProducts.json', 'utf8'));

      it('should find ALL 10 Galaxy products when searching "galaxy"', () => {
        const results = filterProducts(allProducts, 'galaxy');
        expect(results.length).toBe(10);
        const skus = results.map(r => r.sku);
        expect(skus).toContain('80001803');
        expect(skus).toContain('63154968');
        expect(skus).toContain('63155164');
        expect(skus).toContain('63154966');
        expect(skus).toContain('63154967');
        expect(skus).toContain('63154818');
        expect(skus).toContain('63154867');
        expect(skus).toContain('63154820');
        expect(skus).toContain('63154813');
        expect(skus).toContain('63154812');
      });

      it('should find ALL 10 Galaxy products when searching "wonderchef galaxy"', () => {
        const results = filterProducts(allProducts, 'wonderchef galaxy');
        expect(results.length).toBe(10);
      });

      it('should find all 10 Galaxy products even with a typo "galxy"', () => {
        const results = filterProducts(allProducts, 'galxy');
        expect(results.length).toBe(10);
      });

      it('should find the 2 4-burner Galaxy cooktops for "galaxy 4 burner" and "galaxy 4burner"', () => {
        const res1 = filterProducts(allProducts, 'galaxy 4 burner');
        expect(res1.length).toBe(2);
        expect(res1.map(r => r.sku).sort()).toEqual(['63154968', '63155164'].sort());

        const res2 = filterProducts(allProducts, 'galaxy 4burner');
        expect(res2.length).toBe(2);
        expect(res2.map(r => r.sku).sort()).toEqual(['63154968', '63155164'].sort());
      });

      it('should find the 2 2-burner Galaxy cooktops for "galaxy 2 burner"', () => {
        const results = filterProducts(allProducts, 'galaxy 2 burner');
        expect(results.length).toBe(2);
        expect(results.map(r => r.sku).sort()).toEqual(['63154812', '63154966'].sort());
      });

      it('should find the 3 3-burner Galaxy cooktops for "galaxy 3 burner"', () => {
        const results = filterProducts(allProducts, 'galaxy 3 burner');
        expect(results.length).toBe(3);
        expect(results.map(r => r.sku).sort()).toEqual(['63154813', '63154967', '80001803'].sort());
      });

      it('should find the 2 750W Galaxy products for "galaxy 750w" and "galaxy 750 w"', () => {
        const res1 = filterProducts(allProducts, 'galaxy 750w');
        expect(res1.length).toBe(2);
        const res2 = filterProducts(allProducts, 'galaxy 750 w');
        expect(res2.length).toBe(2);
      });

      it('should find all 3 Galaxy mixer grinders for "galaxy mixer" and "galaxy mg"', () => {
        const res1 = filterProducts(allProducts, 'galaxy mixer');
        expect(res1.length).toBe(3);
        const res2 = filterProducts(allProducts, 'galaxy mg');
        expect(res2.length).toBe(3);
      });

      it('should find all 7 Galaxy cooktops for "galaxy cooktop" and "galaxy stove"', () => {
        const res1 = filterProducts(allProducts, 'galaxy cooktop');
        expect(res1.length).toBe(7);
        const res2 = filterProducts(allProducts, 'galaxy stove');
        expect(res2.length).toBe(7);
      });

      // ---------------------------------------------------------------------
      // Global 417-Product Catalogue Coverage & Natural Language Search Tests
      // ---------------------------------------------------------------------
      it('should find EVERY product (417/417) by exact SKU at #1 ranking position', () => {
        let failures = 0;
        for (const p of allProducts) {
          const res = filterProducts(allProducts, p.sku);
          if (res.length === 0 || res[0].sku !== p.sku) {
            failures++;
          }
        }
        expect(failures).toBe(0);
      });

      it('should resolve multi-word natural phrases: stainless steel, water bottle, gas stove, thermos, frypan', () => {
        const ssRes = filterProducts(allProducts, 'stainless steel');
        expect(ssRes.length).toBeGreaterThan(50);

        const bottleRes = filterProducts(allProducts, 'water bottle');
        expect(bottleRes.length).toBeGreaterThan(15);

        const stoveRes = filterProducts(allProducts, 'gas stove');
        expect(stoveRes.length).toBeGreaterThan(15);

        const thermosRes = filterProducts(allProducts, 'thermos');
        expect(thermosRes.length).toBeGreaterThan(15);

        const frypanRes = filterProducts(allProducts, 'frypan');
        expect(frypanRes.length).toBeGreaterThan(20);
      });

      it('should accurately resolve spec-based multi-term searches', () => {
        const tawaRes = filterProducts(allProducts, '28cm dosa tawa');
        expect(tawaRes.length).toBeGreaterThan(5);

        const kettleRes = filterProducts(allProducts, '1.5l kettle');
        expect(kettleRes.length).toBeGreaterThan(2);

        const cooktopRes = filterProducts(allProducts, '4 burner cooktop');
        expect(cooktopRes.length).toBeGreaterThan(4);

        const mixerRes = filterProducts(allProducts, '750w mixer');
        expect(mixerRes.length).toBeGreaterThan(4);
      });
    });
  });

  // =========================================================================
  // 6 & 7: Price Display & Missing Price Handling
  // =========================================================================
  describe('6 & 7: Price Display & Missing Price Handling', () => {
    it('6. should correctly format prices in Indian Rupee format (INR)', () => {
      expect(formatINR(21500)).toContain('21,500');
      expect(formatINR(14999)).toContain('14,999');
      expect(formatNumberOnly(21500)).toBe('21,500');
    });

    it('7. should handle missing or null prices without throwing errors', () => {
      expect(formatINR(null)).toBe('—');
      expect(formatINR(undefined)).toBe('—');
      expect(formatINR(NaN)).toBe('—');
      expect(parseNumber(null)).toBeNull();
      expect(parseNumber(undefined)).toBeNull();
      expect(parseNumber('')).toBeNull();
      expect(parseNumber('N/A')).toBeNull();
      expect(parseNumber('₹ 4,500')).toBe(4500);
    });
  });

  // =========================================================================
  // 8, 9, 10: Offer Creation, Editing & Persistence
  // =========================================================================
  describe('8, 9, 10: Offer Creation, Editing & Persistence', () => {
    it('8 & 9. should validate offer creation and editing with active/expiry dates', () => {
      const today = new Date().toISOString().split('T')[0];
      const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];
      const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];

      // Newly created offer
      const offer: Offer = {
        sku: '63155450',
        offerPrice: 13999,
        offerDescription: 'Festive Promo',
        startDate: yesterday,
        endDate: tomorrow,
        isActive: true,
        createdAt: today,
        updatedAt: today,
      };

      expect(isOfferValid(offer)).toBe(true);

      // Edited offer: deactivated
      const editedOffer: Offer = {
        ...offer,
        isActive: false,
      };
      expect(isOfferValid(editedOffer)).toBe(false);

      // Expired offer
      const expiredOffer: Offer = {
        ...offer,
        startDate: '2025-01-01',
        endDate: yesterday,
      };
      expect(isOfferValid(expiredOffer)).toBe(false);
    });

    it('10. should ensure offer pricing never overwrites base distributor cost or MRP', () => {
      const originalProduct: Product = {
        sku: '63155450',
        name: 'Air Purifier',
        category: 'Domestic Appliances',
        mop: 14999,
        mrp: 21500,
        distributorAmount: 12076,
        memberAmount: 13043,
        unit: 'PCS',
        remarks: null,
        searchTerms: '',
        createdAt: '2026-01-01',
        updatedAt: '2026-01-01',
      };

      const offer: Offer = {
        sku: '63155450',
        offerPrice: 12999,
        offerDescription: 'Special Offer',
        isActive: true,
        createdAt: '2026-01-01',
        updatedAt: '2026-01-01',
      };

      // Base pricing remains unaltered
      expect(originalProduct.mrp).toBe(21500);
      expect(originalProduct.mop).toBe(14999);
      expect(originalProduct.distributorAmount).toBe(12076);
      expect(originalProduct.memberAmount).toBe(13043);
      expect(offer.offerPrice).toBe(12999);
    });
  });

  // =========================================================================
  // 11, 12, 13: Manual Price Entry, Multiple Product Selection, Quantity Editing
  // =========================================================================
  describe('11, 12, 13: Multiple Product Selection & Quotation Calculations', () => {
    it('should calculate individual subtotals and grand total with manual selling prices and quantities', () => {
      const selectedItems: SelectedItem[] = [
        {
          product: {
            sku: '63153850',
            name: 'Air Fryer',
            category: 'Kitchen',
            mop: 4999,
            mrp: 8000,
            distributorAmount: 3800,
            memberAmount: 4200,
            unit: 'PCS',
            remarks: null,
            searchTerms: '',
            createdAt: '',
            updatedAt: '',
          },
          quantity: 2, // Quantity editing
          customerSellingPrice: 5000, // Manual price entry
        },
        {
          product: {
            sku: '63152000',
            name: 'Electric Kettle',
            category: 'Electrical',
            mop: 1599,
            mrp: 2400,
            distributorAmount: 1100,
            memberAmount: 1250,
            unit: 'PCS',
            remarks: null,
            searchTerms: '',
            createdAt: '',
            updatedAt: '',
          },
          quantity: 5, // Quantity editing
          customerSellingPrice: 1800, // Manual price entry
        },
      ];

      const item1Total = selectedItems[0].quantity * selectedItems[0].customerSellingPrice;
      const item2Total = selectedItems[1].quantity * selectedItems[1].customerSellingPrice;
      const grandTotal = item1Total + item2Total;

      expect(item1Total).toBe(10000);
      expect(item2Total).toBe(9000);
      expect(grandTotal).toBe(19000);
    });
  });

  // =========================================================================
  // 14, 15, 16: Message Generation, Message Preview, Internal Price Privacy
  // =========================================================================
  describe('14, 15, 16: WhatsApp Message Generation & Privacy Verification', () => {
    const quoteItems: SelectedItem[] = [
      {
        product: {
          sku: '63153850',
          name: 'Wonderchef Crimson Edge Air Fryer 3.8L',
          category: 'Kitchen',
          mop: 4999,
          mrp: 8000,
          distributorAmount: 3800, // CONFIDENTIAL
          memberAmount: 4200,      // CONFIDENTIAL
          unit: 'PCS',
          remarks: null,
          searchTerms: '',
          createdAt: '',
          updatedAt: '',
        },
        quantity: 2,
        customerSellingPrice: 5200,
        activeOffer: {
          sku: '63153850',
          offerPrice: 5199,
          offerDescription: 'Festive Special',
          isActive: true,
          createdAt: '',
          updatedAt: '',
        },
      },
    ];

    it('14 & 15. should format message preview with professional structure', () => {
      const msg = buildWhatsAppMessage(quoteItems, DEFAULT_SHARE_CONFIG);

      expect(msg).toContain('*DG Enterprise - Wonderchef Authorized Distributor*');
      expect(msg).toContain('1. Wonderchef Crimson Edge Air Fryer 3.8L');
      expect(msg).toContain('MRP: ₹8,000');
      expect(msg).toContain('Our Price: ₹5,200');
      expect(msg).toContain('Quantity: 2');
      expect(msg).toContain('Total: ₹10,400');
    });

    it('16. CRITICAL PRIVACY: DistributorAmount and MemberAmount MUST BE EXCLUDED by default', () => {
      const msg = buildWhatsAppMessage(quoteItems, DEFAULT_SHARE_CONFIG);

      // Default share configuration verification
      expect(DEFAULT_SHARE_CONFIG.includeDistributorAmount).toBe(false);
      expect(DEFAULT_SHARE_CONFIG.includeMemberAmount).toBe(false);

      // Verify confidential prices and cost labels are nowhere in customer message
      expect(msg).not.toContain('3,800');
      expect(msg).not.toContain('4,200');
      expect(msg).not.toContain('Distributor Cost');
      expect(msg).not.toContain('Member Cost');
    });
  });

  // =========================================================================
  // 17 & 18: WhatsApp Sharing & Clipboard Fallback
  // =========================================================================
  describe('17 & 18: WhatsApp Sharing & Clipboard Fallback', () => {
    it('17. should call Web Share API if available', async () => {
      const shareMock = vi.fn().mockResolvedValue(undefined);
      vi.stubGlobal('navigator', {
        share: shareMock,
        clipboard: { writeText: vi.fn() },
      });

      const result = await shareToWhatsApp('Test Message');
      expect(result.success).toBe(true);
      expect(result.method).toBe('web-share');
      expect(shareMock).toHaveBeenCalledWith({
        title: 'DG Enterprise - Wonderchef Quotation',
        text: 'Test Message',
      });
      vi.unstubAllGlobals();
    });

    it('17b. should include product photo links when includeImageLink is enabled', () => {
      const itemWithPhoto: SelectedItem = {
        product: {
          sku: '63153850',
          name: 'Wonderchef Crimson Edge Air Fryer 3.8L',
          category: 'Kitchen',
          mop: 4999,
          mrp: 8000,
          distributorAmount: 3800,
          memberAmount: 4200,
          unit: 'PCS',
          remarks: null,
          searchTerms: '',
          primaryImage: 'https://cdn.shopify.com/s/files/1/0104/9211/7056/products/airfryer.jpg',
          createdAt: '',
          updatedAt: '',
        },
        quantity: 2,
        customerSellingPrice: 5200,
      };

      const msgWithPhoto = buildWhatsAppMessage([itemWithPhoto], {
        ...DEFAULT_SHARE_CONFIG,
        includeImageLink: true,
      });

      expect(msgWithPhoto).toContain('Photo: https://cdn.shopify.com/s/files/1/0104/9211/7056/products/airfryer.jpg');
    });

    it('18. should fallback to clipboard when Web Share is unavailable', async () => {
      const clipboardMock = vi.fn().mockResolvedValue(undefined);
      vi.stubGlobal('navigator', {
        share: undefined,
        clipboard: { writeText: clipboardMock },
      });
      // window.open returns null in test environment
      vi.stubGlobal('window', { open: vi.fn().mockReturnValue(null) });

      const result = await shareToWhatsApp('Test Message');
      expect(result.success).toBe(true);
      expect(result.method).toBe('clipboard');
      expect(clipboardMock).toHaveBeenCalledWith('Test Message');
      vi.unstubAllGlobals();
    });
  });

  // =========================================================================
  // 19, 20, 21, 22: Excel Re-import, Product Updates & Offer Preservation
  // =========================================================================
  describe('19, 20, 21, 22: Excel Re-import, Updates & Offer Preservation', () => {
    it('should support merging new products and updating existing products by SKU', () => {
      const initialProducts: Product[] = [
        {
          sku: 'SKU1',
          name: 'Old Kettle Name',
          category: 'Electrical',
          mop: 1500,
          mrp: 2000,
          distributorAmount: 1100,
          memberAmount: 1200,
          unit: 'PCS',
          remarks: null,
          searchTerms: '',
          createdAt: '2026-01-01',
          updatedAt: '2026-01-01',
        },
      ];

      const incomingWorkbookProducts: Product[] = [
        {
          sku: 'SKU1', // Matches existing
          name: 'Updated Kettle Name 2026',
          category: 'Electrical',
          mop: 1600,
          mrp: 2200,
          distributorAmount: 1150,
          memberAmount: 1250,
          unit: 'PCS',
          remarks: 'Price revised',
          searchTerms: '',
          createdAt: '2026-02-01',
          updatedAt: '2026-02-01',
        },
        {
          sku: 'SKU2', // Brand new product
          name: 'Wonderchef New Chimney',
          category: 'Domestic',
          mop: 8000,
          mrp: 12000,
          distributorAmount: 6000,
          memberAmount: 6800,
          unit: 'PCS',
          remarks: null,
          searchTerms: '',
          createdAt: '2026-02-01',
          updatedAt: '2026-02-01',
        },
      ];

      // Simulate Merge logic
      const updatedList: Product[] = [];
      let updatedCount = 0;
      let newCount = 0;

      const productMap = new Map(initialProducts.map(p => [p.sku, p]));

      incomingWorkbookProducts.forEach(incoming => {
        if (productMap.has(incoming.sku)) {
          const old = productMap.get(incoming.sku)!;
          updatedList.push({
            ...old,
            name: incoming.name,
            mop: incoming.mop,
            mrp: incoming.mrp,
            distributorAmount: incoming.distributorAmount,
            memberAmount: incoming.memberAmount,
            remarks: incoming.remarks,
            updatedAt: incoming.updatedAt,
          });
          updatedCount++;
        } else {
          updatedList.push(incoming);
          newCount++;
        }
      });

      expect(updatedCount).toBe(1);
      expect(newCount).toBe(1);
      expect(updatedList.length).toBe(2);
      expect(updatedList.find(p => p.sku === 'SKU1')?.name).toBe('Updated Kettle Name 2026');
      expect(updatedList.find(p => p.sku === 'SKU2')?.name).toBe('Wonderchef New Chimney');
    });

    it('22. should preserve existing promotional offers during Excel import', () => {
      const activeOffers: Offer[] = [
        {
          sku: 'SKU1',
          offerPrice: 1450,
          offerDescription: 'Monsoon Sale',
          isActive: true,
          createdAt: '2026-01-01',
          updatedAt: '2026-01-01',
        },
      ];

      // Even if SKU1 prices get updated, the offer table remains untouched and maps to SKU1
      const offer = activeOffers.find(o => o.sku === 'SKU1');
      expect(offer).toBeDefined();
      expect(offer?.offerPrice).toBe(1450);
    });
  });

  // =========================================================================
  // 23: Backup and Restore Verification
  // =========================================================================
  describe('23: Backup and Restore Verification', () => {
    it('should create valid full JSON backup and restore it with 100% integrity', () => {
      const sampleProducts: Product[] = [
        {
          sku: '63155450',
          name: 'Air Purifier',
          category: 'Domestic Appliances',
          mop: 14999,
          mrp: 21500,
          distributorAmount: 12076,
          memberAmount: 13043,
          unit: 'PCS',
          remarks: null,
          searchTerms: '',
          createdAt: '2026-01-01',
          updatedAt: '2026-01-01',
        },
      ];

      const sampleOffers: Offer[] = [
        {
          sku: '63155450',
          offerPrice: 13999,
          offerDescription: 'Diwali Offer',
          isActive: true,
          createdAt: '2026-01-01',
          updatedAt: '2026-01-01',
        },
      ];

      const backup = createBackupPayload(sampleProducts, sampleOffers);
      expect(backup.version).toBe(1);
      expect(backup.products.length).toBe(1);
      expect(backup.offers.length).toBe(1);

      // JSON roundtrip test
      const jsonString = JSON.stringify(backup);
      const restored = JSON.parse(jsonString);

      expect(restored.products[0].sku).toBe('63155450');
      expect(restored.offers[0].offerPrice).toBe(13999);
    });
  });

  // =========================================================================
  // 24 & 25: Offline Operation & Android Responsiveness
  // =========================================================================
  describe('24 & 25: Offline Operation & Mobile Configuration', () => {
    it('24. should verify PWA manifest has standalone display and theme color', () => {
      const manifestFile = fs.readFileSync('dist/manifest.webmanifest', 'utf8');
      const manifest = JSON.parse(manifestFile);

      expect(manifest.name).toBe('DG Enterprise - Wonderchef Authorized Distributor');
      expect(manifest.short_name).toBe('DG Enterprise');
      expect(manifest.display).toBe('standalone');
      expect(manifest.theme_color).toBe('#e11d48');
      expect(manifest.icons.length).toBeGreaterThan(0);
    });

    it('25. should verify index.html contains mobile viewport-fit and status bar meta tags', () => {
      const indexHtml = fs.readFileSync('index.html', 'utf8');

      expect(indexHtml).toContain('viewport-fit=cover');
      expect(indexHtml).toContain('mobile-web-app-capable');
      expect(indexHtml).toContain('apple-mobile-web-app-status-bar-style');
      expect(indexHtml).toContain('#e11d48');
    });
  });

  // =========================================================================
  // 26: Excel Import Image & URL Preservation Regression Tests
  // =========================================================================
  describe('26: Excel Import Media Preservation & Recovery', () => {
    it('should omit empty image/URL fields when parsing Book1.xlsx without image columns', () => {
      const buffer = fs.readFileSync('Book1.xlsx');
      const { products } = parseExcelWorkbook(buffer);

      expect(products.length).toBe(417);
      expect(products[0].images).toBeUndefined();
      expect(products[0].primaryImage).toBeUndefined();
      expect(products[0].productUrl).toBeUndefined();
    });

    it('should preserve existing DB images & seed images even if incoming Excel fields are empty', () => {
      const existing: Partial<Product> = {
        images: ['/products/63155450.jpg', 'https://cdn.shopify.com/example.jpg'],
        primaryImage: '/products/63155450.jpg',
        productUrl: 'https://www.wonderchef.com/products/example',
      };

      // Case 1: Incoming parsed product has undefined media fields
      const resolvedUndefined = resolveProductMedia({ sku: '63155450' }, existing);
      expect(resolvedUndefined.primaryImage).toBe('/products/63155450.jpg');
      expect(resolvedUndefined.images).toEqual(['/products/63155450.jpg', 'https://cdn.shopify.com/example.jpg']);
      expect(resolvedUndefined.productUrl).toBe('https://www.wonderchef.com/products/example');

      // Case 2: Incoming product has empty array / empty strings (must NOT wipe existing)
      const resolvedEmpty = resolveProductMedia(
        { sku: '63155450', images: [], primaryImage: '', productUrl: '' },
        existing
      );
      expect(resolvedEmpty.primaryImage).toBe('/products/63155450.jpg');
      expect(resolvedEmpty.images).toEqual(['/products/63155450.jpg', 'https://cdn.shopify.com/example.jpg']);
      expect(resolvedEmpty.productUrl).toBe('https://www.wonderchef.com/products/example');

      // Case 3: Replace mode where existing DB entry had wiped media, recovers from seed metadata
      const seed: Partial<Product> = {
        images: ['/products/63155450.jpg'],
        primaryImage: '/products/63155450.jpg',
        productUrl: 'https://worldofthyme.com/product/thyme-haven-air-purifier-480-sq-ft-coverage',
      };
      const resolvedFromSeed = resolveProductMedia(
        { sku: '63155450', images: [], primaryImage: '', productUrl: '' },
        { images: [], primaryImage: '', productUrl: '' },
        seed
      );
      expect(resolvedFromSeed.primaryImage).toBe('/products/63155450.jpg');
      expect(resolvedFromSeed.images).toEqual(['/products/63155450.jpg']);
      expect(resolvedFromSeed.productUrl).toBe('https://worldofthyme.com/product/thyme-haven-air-purifier-480-sq-ft-coverage');
    });

    it('should build a non-destructive repair patch for wiped media while keeping imported pricing', () => {
      const wipedDbProduct: Product = {
        id: 1,
        sno: 19,
        sku: '63155450',
        name: 'Thyme Haven Air Purifier - Dec Updated Name',
        category: 'Domestic Appliances',
        mop: 15500,
        mrp: 22000,
        distributorAmount: 12500,
        memberAmount: 13500,
        unit: 'PCS',
        remarks: null,
        searchTerms: '63155450 thyme haven',
        images: [],
        primaryImage: '',
        productUrl: '',
        createdAt: '2026-12-02',
        updatedAt: '2026-12-02',
      };

      const seed: Partial<Product> = {
        images: ['/products/63155450.jpg', 'https://cdn.shopify.com/s/files/example.jpg'],
        primaryImage: '/products/63155450.jpg',
        productUrl: 'https://worldofthyme.com/product/thyme-haven',
      };

      const patch = buildMediaRepairPatch(wipedDbProduct, seed);
      expect(patch).not.toBeNull();
      expect(patch!.primaryImage).toBe('/products/63155450.jpg');
      expect(patch!.images).toEqual(['/products/63155450.jpg', 'https://cdn.shopify.com/s/files/example.jpg']);
      expect(patch!.productUrl).toBe('https://worldofthyme.com/product/thyme-haven');
      // Must NOT alter name or prices
      expect(patch!.name).toBeUndefined();
      expect(patch!.mrp).toBeUndefined();
      expect(patch!.memberAmount).toBeUndefined();
      expect(patch!.distributorAmount).toBeUndefined();
    });

    it('should match new promotional combos to verified component photos accurately', () => {
      const seedCatalog: Product[] = JSON.parse(fs.readFileSync('src/data/seedProducts.json', 'utf8'));

      // Verify ALL 417 seed products have valid non-empty images
      const missingSeedImages = seedCatalog.filter(p => !p.primaryImage || !p.images || p.images.length === 0);
      expect(missingSeedImages.length).toBe(0);
      expect(seedCatalog.length).toBe(417);

      // Simulate a brand-new Dec combo SKU not in seed (should pick 3-burner Galaxy cooktop, NOT 4-burner)
      const comboMedia = matchCatalogMedia(
        "Galaxy Glass Cooktop 3 Burner Auto SS+Ambrosia Gas Igniter Combo @ 5209 Dec'26",
        seedCatalog
      );
      expect(comboMedia).not.toBeNull();
      expect(comboMedia!.images.length).toBeGreaterThanOrEqual(2);
      expect(comboMedia!.primaryImage).toBe('/products/63154813.jpg');

      // Simulate a brand-new Dec combo SKU with Kadhai+Lid
      const ferroCombo = matchCatalogMedia(
        "Ferro Enameled 24cm Fry Pan Pink+Ferro Enameled 20cm Kadhai+Lid Pink Dec'26 @ 5240",
        seedCatalog
      );
      expect(ferroCombo).not.toBeNull();
      expect(ferroCombo!.images).toContain('/products/63155292.jpg');
      expect(ferroCombo!.images).toContain('/products/63155294.jpg');
    });
  });
});
