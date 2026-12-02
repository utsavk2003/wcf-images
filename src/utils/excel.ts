import * as XLSX from 'xlsx';
import { Product, ImportResult, AppBackup, Offer } from '../types';
import { parseNumber, generateSearchTerms } from './formatters';

// Map of alternative column header names to standard keys
const COLUMN_ALIASES: Record<string, string> = {
  sno: 'sno',
  's.no': 'sno',
  's no': 'sno',
  'sr no': 'sno',
  'sr.no': 'sno',
  sku: 'sku',
  'sku code': 'sku',
  'item code': 'sku',
  product: 'name',
  'product name': 'name',
  name: 'name',
  item: 'name',
  category: 'category',
  cat: 'category',
  mop: 'mop',
  mrp: 'mrp',
  distributoramount: 'distributorAmount',
  'distributor amount': 'distributorAmount',
  distributor_amount: 'distributorAmount',
  distributorprice: 'distributorAmount',
  memberamount: 'memberAmount',
  'member amount': 'memberAmount',
  member_amount: 'memberAmount',
  memberprice: 'memberAmount',
  unit: 'unit',
  uom: 'unit',
  remarks: 'remarks',
  remark: 'remarks',
  image1: 'primaryImage',
  'image 1': 'primaryImage',
  'image_1': 'primaryImage',
  image: 'primaryImage',
  image2: 'image2',
  'image 2': 'image2',
  'image_2': 'image2',
  image3: 'image3',
  'image 3': 'image3',
  'image_3': 'image3',
  image4: 'image4',
  'image 4': 'image4',
  'image_4': 'image4',
  images: 'images',
  allimages: 'images',
  'all images': 'images',
  'all_images_list': 'images',
  url: 'productUrl',
  producturl: 'productUrl',
  'product url': 'productUrl',
  'product_page_url': 'productUrl',
};

/**
 * Normalizes header string to standard property name
 */
function normalizeHeader(raw: string): string | null {
  const clean = raw.toLowerCase().replace(/[^a-z0-9]/g, '');
  return COLUMN_ALIASES[clean] || null;
}

export interface ParsedExcelData {
  products: Product[];
  result: ImportResult;
}

/**
 * Parses an Excel file buffer or array buffer into structured Products with validation
 */
export function parseExcelWorkbook(data: ArrayBuffer | Uint8Array): ParsedExcelData {
  const workbook = XLSX.read(data, { type: 'array' });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) {
    throw new Error('Excel file has no worksheets.');
  }

  const sheet = workbook.Sheets[sheetName];
  // Parse rows as raw 2D array to inspect headers safely
  const rawRows: any[][] = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });

  if (rawRows.length < 2) {
    throw new Error('Excel worksheet contains no data rows.');
  }

  // Row 0 is header
  const headerRow = rawRows[0];
  const headerMap: Record<number, string> = {};

  headerRow.forEach((col, idx) => {
    if (col !== undefined && col !== null) {
      const field = normalizeHeader(String(col).trim());
      if (field) {
        headerMap[idx] = field;
      }
    }
  });

  const parsedProducts: Product[] = [];
  const duplicateSkusInFile: string[] = [];
  const errors: Array<{ row: number; sku?: string; reason: string }> = [];
  const seenSkus = new Set<string>();

  const now = new Date().toISOString();

  // Iterate rows (starting from row index 1)
  for (let r = 1; r < rawRows.length; r++) {
    const row = rawRows[r];
    // Check if entire row is empty
    const isEmpty = row.every((val: any) => val === '' || val === null || val === undefined);
    if (isEmpty) {
      continue;
    }

    const rowObj: Record<string, any> = {};
    for (let c = 0; c < row.length; c++) {
      const field = headerMap[c];
      if (field) {
        rowObj[field] = row[c];
      }
    }

    const rawSku = rowObj['sku'];
    const rawName = rowObj['name'];

    // Validation: SKU and Name are required
    const sku = rawSku !== undefined && rawSku !== null ? String(rawSku).trim() : '';
    const name = rawName !== undefined && rawName !== null ? String(rawName).trim() : '';

    if (!sku) {
      errors.push({ row: r + 1, reason: 'Missing SKU' });
      continue;
    }

    if (!name) {
      errors.push({ row: r + 1, sku, reason: 'Missing Product Name' });
      continue;
    }

    // Check duplicate SKU in file
    if (seenSkus.has(sku)) {
      duplicateSkusInFile.push(sku);
      errors.push({ row: r + 1, sku, reason: `Duplicate SKU in workbook: ${sku}` });
      // Keep going or update with later entry
    }
    seenSkus.add(sku);

    const category = rowObj['category'] ? String(rowObj['category']).trim() : 'General';
    const mop = parseNumber(rowObj['mop']);
    const mrp = parseNumber(rowObj['mrp']);
    const distributorAmount = parseNumber(rowObj['distributorAmount']);
    const memberAmount = parseNumber(rowObj['memberAmount']);
    const unit = rowObj['unit'] ? String(rowObj['unit']).trim() : 'PCS';
    const remarks = rowObj['remarks'] ? String(rowObj['remarks']).trim() : null;
    const sno = parseNumber(rowObj['sno']) ?? (parsedProducts.length + 1);

    const primaryImage = rowObj['primaryImage'] ? String(rowObj['primaryImage']).trim() : undefined;
    const extraImages = [rowObj['image2'], rowObj['image3'], rowObj['image4']]
      .map(v => (v ? String(v).trim() : ''))
      .filter(Boolean);

    let images: string[] | undefined = undefined;
    if (rowObj['images']) {
      const split = String(rowObj['images']).split(/[;\n]/).map(s => s.trim()).filter(Boolean);
      if (split.length > 0) {
        images = split;
      }
    }
    if (!images && (primaryImage || extraImages.length > 0)) {
      images = Array.from(new Set([primaryImage, ...extraImages].filter((v): v is string => Boolean(v))));
    }
    const resolvedPrimaryImage = primaryImage || (images && images[0]) || undefined;
    const productUrl = rowObj['productUrl'] ? String(rowObj['productUrl']).trim() : undefined;

    const product: Product = {
      sno,
      sku,
      name,
      category,
      mop,
      mrp,
      distributorAmount,
      memberAmount,
      unit,
      remarks,
      searchTerms: generateSearchTerms({ sku, name, category }),
      ...(images && images.length > 0 ? { images } : {}),
      ...(resolvedPrimaryImage ? { primaryImage: resolvedPrimaryImage } : {}),
      ...(productUrl ? { productUrl } : {}),
      createdAt: now,
      updatedAt: now,
    };

    parsedProducts.push(product);
  }

  const result: ImportResult = {
    totalRows: rawRows.length - 1,
    importedCount: parsedProducts.length,
    updatedCount: 0,
    newCount: 0,
    skippedCount: errors.length,
    duplicateSkusInFile,
    errors,
  };

  return {
    products: parsedProducts,
    result,
  };
}

/**
 * Export products to an Excel (.xlsx) file and trigger download
 */
export function exportProductsToExcel(products: Product[], filename = 'Wonderchef_Catalogue.xlsx') {
  const rows = products.map((p, index) => {
    const imgs = p.images || (p.primaryImage ? [p.primaryImage] : []);
    return {
      Sno: p.sno ?? (index + 1),
      SKU: p.sku,
      Product: p.name,
      Category: p.category,
      MOP: p.mop ?? '',
      MRP: p.mrp ?? '',
      DistributorAmount: p.distributorAmount ?? '',
      MemberAmount: p.memberAmount ?? '',
      Unit: p.unit ?? 'PCS',
      Remarks: p.remarks ?? '',
      Total_Images_Count: imgs.length,
      Image_1: imgs[0] || '',
      Image_2: imgs[1] || '',
      Image_3: imgs[2] || '',
      Image_4: imgs[3] || '',
      All_Images_List: imgs.join(' ; '),
      Product_Page_URL: p.productUrl || '',
    };
  });

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Products');

  // Trigger file download
  XLSX.writeFile(workbook, filename);
}

/**
 * Create full local JSON backup object
 */
export function createBackupPayload(products: Product[], offers: Offer[]): AppBackup {
  return {
    version: 1,
    exportDate: new Date().toISOString(),
    products,
    offers,
  };
}

/**
 * Download a backup JSON file
 */
export function downloadBackupFile(backup: AppBackup, filename = `Wonderchef_Backup_${new Date().toISOString().split('T')[0]}.json`) {
  const jsonStr = JSON.stringify(backup, null, 2);
  const blob = new Blob([jsonStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
