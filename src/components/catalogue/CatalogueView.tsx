import React, { useState, useMemo, useEffect } from 'react';
import { Search, ArrowUpDown, X, Sparkles } from 'lucide-react';
import { ProductWithOffer } from '../../types';
import { filterProducts } from '../../utils/search';
import { ProductCard } from './ProductCard';

interface CatalogueViewProps {
  products: ProductWithOffer[];
  onSelectProduct: (product: ProductWithOffer) => void;
  initialCategory?: string;
  initialQuery?: string;
}

export const CatalogueView: React.FC<CatalogueViewProps> = ({
  products,
  onSelectProduct,
  initialCategory,
  initialQuery,
}) => {
  const [searchQuery, setSearchQuery] = useState(initialQuery || '');
  const [selectedCategory, setSelectedCategory] = useState<string>(initialCategory || 'All');
  const [sortBy, setSortBy] = useState<'relevance' | 'price-asc' | 'price-desc' | 'name-asc' | 'name-desc'>('relevance');
  const [visibleCount, setVisibleCount] = useState<number>(50);

  // Synchronize state if parent navigation triggers update props
  useEffect(() => {
    if (initialQuery !== undefined) {
      setSearchQuery(initialQuery);
      setVisibleCount(50);
    }
  }, [initialQuery]);

  useEffect(() => {
    if (initialCategory !== undefined) {
      setSelectedCategory(initialCategory);
      setVisibleCount(50);
    }
  }, [initialCategory]);

  // Extract categories dynamically from current products
  const categories = useMemo(() => {
    const set = new Set<string>();
    products.forEach(p => {
      if (p.category) set.add(p.category);
    });
    return ['All', ...Array.from(set).sort()];
  }, [products]);

  // Filtered and sorted products across ALL categories (to detect if matches exist elsewhere)
  const allCategoryMatches = useMemo(() => {
    return filterProducts(products, searchQuery, 'All', sortBy);
  }, [products, searchQuery, sortBy]);

  // Filtered and sorted products for currently selected category
  const filteredProducts = useMemo(() => {
    return filterProducts(products, searchQuery, selectedCategory, sortBy);
  }, [products, searchQuery, selectedCategory, sortBy]);

  // Dynamic match counts per category when search is active
  const categoryMatchCounts = useMemo(() => {
    if (!searchQuery.trim()) return null;
    const counts: Record<string, number> = { All: allCategoryMatches.length };
    for (const p of allCategoryMatches) {
      const cat = p.category || 'Uncategorized';
      counts[cat] = (counts[cat] || 0) + 1;
    }
    return counts;
  }, [searchQuery, allCategoryMatches]);

  const displayedProducts = filteredProducts.slice(0, visibleCount);

  return (
    <div className="space-y-4 max-w-lg mx-auto px-4 pb-24 pt-2 animate-fade-in">
      {/* Search Input Bar */}
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5 pointer-events-none" />
        <input
          type="text"
          value={searchQuery}
          onChange={e => {
            const val = e.target.value;
            setSearchQuery(val);
            setVisibleCount(50);
            // Auto-switch to 'All' when user enters a search query so no products are locked out by an old category
            if (val.trim() && selectedCategory !== 'All') {
              setSelectedCategory('All');
            }
          }}
          placeholder="Filter by name, SKU, air fryer, kettle..."
          className="w-full pl-10 pr-10 py-2.5 bg-white text-slate-900 rounded-xl border border-slate-200 text-sm font-semibold shadow-xs focus:ring-2 focus:ring-rose-500 focus:outline-none"
        />
        {searchQuery && (
          <button
            onClick={() => setSearchQuery('')}
            className="absolute right-3.5 top-3 text-slate-400 hover:text-slate-600"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Category Pills Slider with live match counts */}
      <div className="flex items-center space-x-2 overflow-x-auto pb-1 no-scrollbar text-xs">
        {categories.map(cat => {
          const isSelected = selectedCategory === cat;
          const count = categoryMatchCounts ? (categoryMatchCounts[cat] || 0) : null;
          const isZeroMatch = count === 0 && !isSelected;

          return (
            <button
              key={cat}
              onClick={() => {
                setSelectedCategory(cat);
                setVisibleCount(50);
              }}
              className={`flex-shrink-0 px-3 py-1.5 rounded-full font-semibold transition shadow-2xs flex items-center gap-1.5 ${
                isSelected
                  ? 'bg-rose-600 text-white shadow-rose-200'
                  : isZeroMatch
                  ? 'bg-slate-50 border border-slate-200 text-slate-400 hover:bg-slate-100 opacity-60'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <span>{cat}</span>
              {count !== null && (
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                    isSelected
                      ? 'bg-white/20 text-white'
                      : isZeroMatch
                      ? 'bg-slate-200 text-slate-400'
                      : 'bg-rose-50 text-rose-700'
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Cross-Category Discovery Prompt if results exist in other categories */}
      {selectedCategory !== 'All' && searchQuery.trim() && allCategoryMatches.length > filteredProducts.length && (
        <div className="bg-amber-50/90 border border-amber-200 rounded-xl p-3 flex items-center justify-between text-xs text-amber-950 shadow-2xs animate-fade-in">
          <div className="flex-1 pr-2">
            <span className="font-medium">
              Showing <strong>{filteredProducts.length}</strong> in {selectedCategory}.
            </span>
            <span className="text-amber-800 block sm:inline sm:ml-1">
              ({allCategoryMatches.length - filteredProducts.length} more in other categories)
            </span>
          </div>
          <button
            onClick={() => setSelectedCategory('All')}
            className="shrink-0 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold shadow-2xs transition active:scale-95 flex items-center gap-1"
          >
            <Sparkles className="w-3 h-3 text-amber-300" />
            <span>Show All ({allCategoryMatches.length})</span>
          </button>
        </div>
      )}

      {/* Results Header: Count & Sorting */}
      <div className="flex items-center justify-between text-xs text-slate-500 font-medium px-1">
        <div>
          Showing <span className="font-bold text-slate-900">{filteredProducts.length}</span> products
          {selectedCategory !== 'All' && <span> in <strong className="text-rose-600">{selectedCategory}</strong></span>}
        </div>

        {/* Sort selector */}
        <div className="flex items-center space-x-1">
          <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
          <select
            value={sortBy}
            onChange={e => setSortBy(e.target.value as any)}
            className="bg-transparent text-slate-700 font-semibold focus:outline-none cursor-pointer"
          >
            <option value="relevance">Relevance</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
            <option value="name-asc">Name: A to Z</option>
            <option value="name-desc">Name: Z to A</option>
          </select>
        </div>
      </div>

      {/* Product List */}
      {filteredProducts.length === 0 ? (
        <div className="bg-white rounded-2xl p-8 text-center border border-slate-200 text-slate-500 space-y-3 mt-4">
          {searchQuery.trim() && allCategoryMatches.length > 0 ? (
            <>
              <p className="text-sm font-bold text-slate-800">
                No "{searchQuery}" products found in <span className="text-rose-600">{selectedCategory}</span>
              </p>
              <p className="text-xs text-slate-500">
                However, <strong>{allCategoryMatches.length}</strong> matching products are available in other categories!
              </p>
              <button
                onClick={() => setSelectedCategory('All')}
                className="mt-2 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-md transition"
              >
                View All {allCategoryMatches.length} Products
              </button>
            </>
          ) : (
            <>
              <p className="text-sm font-semibold text-slate-800">No matching products found</p>
              <p className="text-xs text-slate-400">
                Try adjusting your search terms or selecting a different category.
              </p>
              {(searchQuery || selectedCategory !== 'All') && (
                <button
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedCategory('All');
                  }}
                  className="mt-2 px-3 py-1.5 rounded-lg bg-rose-50 text-rose-700 font-bold text-xs hover:bg-rose-100"
                >
                  Reset Filters
                </button>
              )}
            </>
          )}
        </div>
      ) : (
        <div className="space-y-2.5">
          {displayedProducts.map(product => (
            <ProductCard
              key={product.sku}
              product={product}
              onSelect={onSelectProduct}
            />
          ))}

          {/* Load More Button */}
          {displayedProducts.length < filteredProducts.length && (
            <div className="pt-2 text-center">
              <button
                onClick={() => setVisibleCount(c => c + 30)}
                className="w-full py-3 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 shadow-2xs active:scale-98 transition"
              >
                Load More ({filteredProducts.length - displayedProducts.length} remaining)
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
