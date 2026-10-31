import React, { useState, useEffect, useCallback } from 'react';
import { ProductWithOffer, SelectedItem } from './types';
import { seedInitialDataIfNeeded, getAllProductsWithOffers } from './db/db';
import { Header } from './components/common/Header';
import { BottomNav } from './components/common/BottomNav';
import { PwaInstallBanner } from './components/common/PwaInstallBanner';
import { HomeView } from './components/home/HomeView';
import { CatalogueView } from './components/catalogue/CatalogueView';
import { OffersView } from './components/offers/OffersView';
import { DataManagementView } from './components/data/DataManagementView';
import { ProductDetailModal } from './components/catalogue/ProductDetailModal';
import { OfferModal } from './components/offers/OfferModal';
import { SelectionDrawer } from './components/selection/SelectionDrawer';
import { ShareWhatsAppModal } from './components/share/ShareWhatsAppModal';
import { useSelection } from './context/SelectionContext';
import { Loader2 } from 'lucide-react';

export const App: React.FC = () => {
  const [products, setProducts] = useState<ProductWithOffer[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'home' | 'catalogue' | 'offers' | 'data'>('home');

  // Modals state
  const [detailProduct, setDetailProduct] = useState<ProductWithOffer | null>(null);
  const [offerProduct, setOfferProduct] = useState<ProductWithOffer | null>(null);
  const [quickShareItems, setQuickShareItems] = useState<SelectedItem[]>([]);

  // Filtering navigation triggers from Home
  const [catalogueInitialCategory, setCatalogueInitialCategory] = useState<string | undefined>(undefined);
  const [catalogueInitialQuery, setCatalogueInitialQuery] = useState<string | undefined>(undefined);

  const {
    selectedItems,
    isCartOpen,
    setIsCartOpen,
    isShareModalOpen,
    setIsShareModalOpen,
  } = useSelection();

  // Load products & active offers
  const loadData = useCallback(async () => {
    try {
      await seedInitialDataIfNeeded();
      const list = await getAllProductsWithOffers();
      setProducts(list);
    } catch (err) {
      console.error('Error loading catalogue:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleNavigateToCatalogue = (category?: string, query?: string) => {
    setCatalogueInitialCategory(category || 'All');
    setCatalogueInitialQuery(query || '');
    setActiveTab('catalogue');
  };

  const handleQuickShareSingle = (product: ProductWithOffer, sellingPrice: number, quantity: number) => {
    setQuickShareItems([
      {
        product,
        customerSellingPrice: sellingPrice,
        quantity,
        activeOffer: product.activeOffer,
      },
    ]);
    setDetailProduct(null);
    setIsShareModalOpen(true);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-rose-700 flex flex-col items-center justify-center text-white p-6 space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-white/10 flex items-center justify-center animate-pulse shadow-lg">
          <Loader2 className="w-8 h-8 animate-spin text-amber-300" />
        </div>
        <div className="text-center space-y-1">
          <h2 className="text-xl font-bold tracking-tight">DG Enterprise</h2>
          <p className="text-xs text-amber-300 font-semibold">Wonderchef Authorized Distributor</p>
          <p className="text-[11px] text-rose-200">Initializing offline product database...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col selection:bg-rose-500 selection:text-white">
      {/* PWA Install Banner */}
      <PwaInstallBanner />

      {/* Main App Header */}
      <Header
        activeTab={activeTab}
        onNavigateHome={() => setActiveTab('home')}
        onOpenCart={() => setIsCartOpen(true)}
      />

      {/* Main View Area */}
      <main className="flex-1 w-full max-w-lg mx-auto">
        {activeTab === 'home' && (
          <HomeView
            products={products}
            onSelectProduct={p => setDetailProduct(p)}
            onNavigateToCatalogue={handleNavigateToCatalogue}
            onNavigateToOffers={() => setActiveTab('offers')}
            onNavigateToData={() => setActiveTab('data')}
          />
        )}

        {activeTab === 'catalogue' && (
          <CatalogueView
            products={products}
            onSelectProduct={p => setDetailProduct(p)}
            initialCategory={catalogueInitialCategory}
            initialQuery={catalogueInitialQuery}
          />
        )}

        {activeTab === 'offers' && (
          <OffersView
            products={products}
            onOpenOfferModal={p => setOfferProduct(p)}
            onRefresh={loadData}
            onSelectProduct={p => setDetailProduct(p)}
          />
        )}

        {activeTab === 'data' && (
          <DataManagementView
            products={products}
            onRefresh={loadData}
          />
        )}
      </main>

      {/* Mobile Bottom Navigation */}
      <BottomNav activeTab={activeTab} setActiveTab={setActiveTab} />

      {/* Product Details Modal */}
      <ProductDetailModal
        product={detailProduct}
        onClose={() => setDetailProduct(null)}
        onOpenOfferModal={p => {
          setDetailProduct(null);
          setOfferProduct(p);
        }}
        onQuickShare={handleQuickShareSingle}
      />

      {/* Offer Management Modal */}
      <OfferModal
        product={offerProduct}
        onClose={() => setOfferProduct(null)}
        onSaved={loadData}
      />

      {/* Multiple Product Selection / Quotation Drawer */}
      <SelectionDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        onProceedToShare={() => {
          setQuickShareItems([]);
          setIsShareModalOpen(true);
        }}
      />

      {/* WhatsApp Message Preview & Sharing Modal */}
      <ShareWhatsAppModal
        isOpen={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
        items={quickShareItems.length > 0 ? quickShareItems : selectedItems}
      />
    </div>
  );
};
export default App;
