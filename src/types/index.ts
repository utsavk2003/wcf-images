export interface Product {
  id?: number;
  sno?: number;
  sku: string;
  name: string;
  category: string;
  mop: number | null;
  mrp: number | null;
  distributorAmount: number | null;
  memberAmount: number | null;
  unit: string;
  remarks: string | null;
  searchTerms: string;
  images?: string[];
  primaryImage?: string;
  imageUrl?: string;
  productUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Offer {
  id?: number;
  sku: string;
  offerPrice: number;
  offerDescription: string;
  startDate?: string | null;
  endDate?: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ProductWithOffer extends Product {
  activeOffer?: Offer;
}

export interface SelectedItem {
  product: Product;
  quantity: number;
  customerSellingPrice: number;
  customNote?: string;
  activeOffer?: Offer;
}

export interface ShareConfig {
  includeMrp: boolean;
  includeOfferPrice: boolean;
  includeSellingPrice: boolean;
  includeQuantity: boolean;
  includeItemTotal: boolean;
  includeGrandTotal: boolean;
  includeSku: boolean;
  includeImageLink: boolean;
  attachImages: boolean;
  includeDistributorAmount: boolean; // STRICT DEFAULT FALSE
  includeMemberAmount: boolean;      // STRICT DEFAULT FALSE
  customHeader: string;
  customFooter: string;
}

export interface ImportResult {
  totalRows: number;
  importedCount: number;
  updatedCount: number;
  newCount: number;
  skippedCount: number;
  duplicateSkusInFile: string[];
  errors: Array<{ row: number; sku?: string; reason: string }>;
}

export interface AppBackup {
  version: number;
  exportDate: string;
  products: Product[];
  offers: Offer[];
}
