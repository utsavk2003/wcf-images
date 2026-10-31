import React, { useState, useEffect } from 'react';
import { Search, Sparkles, Tag, Database, ShoppingBag, ArrowRight, Clock, ChevronRight, Layers } from 'lucide-react';
import { ProductWithOffer } from '../../types';
import { filterProducts } from '../../utils/search';
import { formatINR } from '../../utils/formatters';
import { useSelection } from '../../context/SelectionContext';
import { ProductCard } from '../catalogue/ProductCard';

interface HomeViewProps {
  products: ProductWithOffer[];
  onSelectProduct: (product: ProductWithOffer) => void;
  onNavigateToCatalogue: (category?: string, query?: string) => void;
  onNavigateToOffers: () => void;
  onNavigateToData: () => void;
}

const CATEGORIES = [
  'Domestic Appliances',
  'Electrical Appliances',
  'Non-Electric',
  'Cookware',
  'Kitchen Appliances',
  'Kitchen Tools',
  'Food Container',
  'Promotional Offer',
  'Wonderchef',
];

export const HomeView: React.FC<HomeViewProps> = ({
  products,
  onSelectProduct,
  onNavigateToCatalogue,
  onNavigateToOffers,
  onNavigateToData,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [recentSearches, setRecentSearches] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('wonderchef_recent_searches');
      return saved ? JSON.parse(saved) : ['Air Fryer', 'Kettle', 'Nutri-blend', 'Cookware'];
    } catch {
      return ['Air Fryer', 'Kettle', 'Nutri-blend', 'Cookware'];
    }
  });

  const { totalCount, totalAmount, setIsCartOpen } = useSelection();

  // Instant home search preview
  const searchResults = searchQuery.trim()
    ? filterProducts(products, searchQuery).slice(0, 8)
    : [];

  const handleSearchSubmit = (queryToRun: string) => {
    const q = queryToRun.trim();
    if (!q) return;

    // Save to recents
    const updated = [q, ...recentSearches.filter(s => s.toLowerCase() !== q.toLowerCase())].slice(0, 6);
    setRecentSearches(updated);
    try {
      localStorage.setItem('wonderchef_recent_searches', JSON.stringify(updated));
    } catch {}

    onNavigateToCatalogue(undefined, q);
  };

  const activeOffersCount = products.filter(p => p.activeOffer).length;

  return (
    <div className="space-y-6 pb-24 animate-fade-in">
      {/* Hero Section with Prominent Search */}
      <div className="bg-gradient-to-b from-rose-700 via-rose-700 to-rose-800 text-white pt-3 pb-8 px-4 rounded-b-[2.5rem] shadow-lg shadow-rose-950/20">
        <div className="max-w-lg mx-auto space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-rose-200 uppercase tracking-wider">
                Quick Price & Product Search
              </p>
              <h2 className="text-xl font-extrabold tracking-tight">
                Find in &lt; 15 Seconds
              </h2>
            </div>
            <div className="text-right">
              <span className="text-xs text-rose-200 block font-medium">Catalogue Size</span>
              <span className="text-lg font-black text-amber-300">
                {products.length} Products
              </span>
            </div>
          </div>

          {/* Prominent Instant Search Box */}
          <div className="relative">
            <div className="relative flex items-center">
              <Search className="w-5 h-5 text-slate-400 absolute left-4 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    handleSearchSubmit(searchQuery);
                  }
                }}
                placeholder="Search SKU, kettle, air fryer, blender..."
                className="w-full pl-12 pr-12 py-3.5 bg-white text-slate-900 rounded-2xl shadow-xl border-2 border-amber-400 focus:outline-none focus:ring-4 focus:ring-amber-400/40 text-sm sm:text-base font-semibold placeholder:text-slate-400 placeholder:font-normal"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-4 text-xs font-bold bg-slate-200 text-slate-700 w-6 h-6 rounded-full flex items-center justify-center hover:bg-slate-300"
                >
                  ✕
                </button>
              )}
            </div>

            {/* Quick search hints */}
            <div className="flex items-center justify-between px-1 mt-2 text-[11px] text-rose-200">
              <span>Try exact SKU like <span className="underline font-mono">63155450</span> or product name</span>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-lg mx-auto px-4 space-y-6">
        {/* Instant Search Results Dropdown/List when typing */}
        {searchQuery.trim() !== '' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Instant Matches ({searchResults.length})
              </h3>
              {searchResults.length > 0 && (
                <button
                  onClick={() => handleSearchSubmit(searchQuery)}
                  className="text-xs font-bold text-rose-600 hover:text-rose-700 flex items-center gap-1"
                >
                  <span>View all in Catalogue</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {searchResults.length === 0 ? (
              <div className="bg-white p-6 rounded-2xl text-center border border-slate-200 text-slate-500">
                <p className="text-sm font-semibold">No products found matching "{searchQuery}"</p>
                <p className="text-xs text-slate-400 mt-1">Check SKU or spelling variations</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2.5">
                {searchResults.map(p => (
                  <ProductCard
                    key={p.sku}
                    product={p}
                    onSelect={onSelectProduct}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* Selected Products Banner if active items exist */}
        {totalCount > 0 && (
          <div
            onClick={() => setIsCartOpen(true)}
            className="bg-gradient-to-r from-amber-400 to-amber-500 text-rose-950 p-4 rounded-2xl shadow-md cursor-pointer flex items-center justify-between active:scale-98 transition"
          >
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-xl bg-rose-900 text-amber-300 flex items-center justify-center font-bold">
                <ShoppingBag className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-extrabold text-sm leading-tight">
                  {totalCount} Item{totalCount === 1 ? '' : 's'} in Current Quote
                </h4>
                <p className="text-xs text-rose-900/80 font-medium">
                  Grand Total: {formatINR(totalAmount)}
                </p>
              </div>
            </div>
            <div className="flex items-center space-x-1 font-bold text-xs bg-rose-900 text-white px-3 py-1.5 rounded-xl shadow-xs">
              <span>View Quote</span>
              <ChevronRight className="w-4 h-4" />
            </div>
          </div>
        )}

        {/* Recent Search Chips */}
        {recentSearches.length > 0 && searchQuery.trim() === '' && (
          <div className="space-y-2">
            <div className="flex items-center space-x-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
              <Clock className="w-3.5 h-3.5 text-slate-400" />
              <span>Recent Searches</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {recentSearches.map(term => (
                <button
                  key={term}
                  onClick={() => {
                    setSearchQuery(term);
                    handleSearchSubmit(term);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:border-rose-400 hover:text-rose-600 shadow-2xs transition active:scale-95"
                >
                  {term}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Quick Action Cards Grid */}
        <div className="grid grid-cols-3 gap-3">
          {/* Catalogue Shortcut */}
          <button
            onClick={() => onNavigateToCatalogue()}
            className="p-3.5 bg-white rounded-2xl border border-slate-200/80 shadow-xs flex flex-col items-center text-center hover:border-rose-300 hover:shadow-sm active:scale-95 transition"
          >
            <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center mb-2">
              <Layers className="w-5 h-5" />
            </div>
            <span className="text-xs font-bold text-slate-800">Catalogue</span>
            <span className="text-[10px] text-slate-400 mt-0.5">{products.length} Items</span>
          </button>

          {/* Offers Shortcut */}
          <button
            onClick={onNavigateToOffers}
            className="p-3.5 bg-white rounded-2xl border border-slate-200/80 shadow-xs flex flex-col items-center text-center hover:border-amber-300 hover:shadow-sm active:scale-95 transition relative"
          >
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center mb-2">
              <Tag className="w-5 h-5" />
            </div>
            <span className="text-xs font-bold text-slate-800">Offers</span>
            <span className="text-[10px] text-amber-600 font-semibold mt-0.5">
              {activeOffersCount} Active
            </span>
            {activeOffersCount > 0 && (
              <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-amber-500" />
            )}
          </button>

          {/* Data Management Shortcut */}
          <button
            onClick={onNavigateToData}
            className="p-3.5 bg-white rounded-2xl border border-slate-200/80 shadow-xs flex flex-col items-center text-center hover:border-blue-300 hover:shadow-sm active:scale-95 transition"
          >
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mb-2">
              <Database className="w-5 h-5" />
            </div>
            <span className="text-xs font-bold text-slate-800">Data</span>
            <span className="text-[10px] text-slate-400 mt-0.5">Excel & Backup</span>
          </button>
        </div>

        {/* Browse by Category */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Browse Categories
            </h3>
            <button
              onClick={() => onNavigateToCatalogue()}
              className="text-xs font-bold text-rose-600 hover:text-rose-700"
            >
              See All
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {CATEGORIES.map(category => {
              const count = products.filter(p => p.category === category).length;
              return (
                <button
                  key={category}
                  onClick={() => onNavigateToCatalogue(category)}
                  className="p-3 bg-white rounded-2xl border border-slate-200/80 shadow-xs flex items-center justify-between text-left hover:border-rose-300 active:scale-98 transition group"
                >
                  <div className="truncate mr-2">
                    <span className="text-xs font-bold text-slate-800 group-hover:text-rose-600 block truncate">
                      {category}
                    </span>
                    <span className="text-[10px] text-slate-400 font-medium">
                      {count} Products
                    </span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-rose-500 flex-shrink-0" />
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
