import React, { useState, useMemo } from 'react';
import { Search, ArrowUpDown, Tag, X } from 'lucide-react';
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
  const [onlyOffers, setOnlyOffers] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<'relevance' | 'price-asc' | 'price-desc' | 'name-asc' | 'name-desc'>('relevance');
  const [visibleCount, setVisibleCount] = useState<number>(30);

  // Extract categories dynamically from current products
  const categories = useMemo(() => {
    const set = new Set<string>();
    products.forEach(p => {
      if (p.category) set.add(p.category);
    });
    return ['All', ...Array.from(set).sort()];
  }, [products]);

  // Filtered and sorted products
  const filteredProducts = useMemo(() => {
    let list = products;
    if (onlyOffers) {
      list = list.filter(p => !!p.activeOffer);
    }
    return filterProducts(list, searchQuery, selectedCategory, sortBy);
  }, [products, searchQuery, selectedCategory, onlyOffers, sortBy]);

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
            setSearchQuery(e.target.value);
            setVisibleCount(30);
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

      {/* Category Pills Slider */}
      <div className="flex items-center space-x-2 overflow-x-auto pb-1 no-scrollbar text-xs">
        {/* Toggle Offers only button */}
        <button
          onClick={() => {
            setOnlyOffers(!onlyOffers);
            setVisibleCount(30);
          }}
          className={`flex-shrink-0 flex items-center space-x-1 px-3 py-1.5 rounded-full font-bold transition shadow-2xs ${
            onlyOffers
              ? 'bg-amber-400 text-rose-950 ring-2 ring-amber-300'
              : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
          }`}
        >
          <Tag className="w-3.5 h-3.5 text-amber-600" />
          <span>Offers Only</span>
        </button>

        {categories.map(cat => {
          const isSelected = selectedCategory === cat;
          return (
            <button
              key={cat}
              onClick={() => {
                setSelectedCategory(cat);
                setVisibleCount(30);
              }}
              className={`flex-shrink-0 px-3.5 py-1.5 rounded-full font-semibold transition shadow-2xs ${
                isSelected
                  ? 'bg-rose-600 text-white shadow-rose-200'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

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
        <div className="bg-white rounded-2xl p-8 text-center border border-slate-200 text-slate-500 space-y-2 mt-4">
          <p className="text-sm font-semibold text-slate-800">No matching products found</p>
          <p className="text-xs text-slate-400">
            Try adjusting your search terms or selecting a different category.
          </p>
          {(searchQuery || selectedCategory !== 'All' || onlyOffers) && (
            <button
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('All');
                setOnlyOffers(false);
              }}
              className="mt-2 px-3 py-1.5 rounded-lg bg-rose-50 text-rose-700 font-bold text-xs hover:bg-rose-100"
            >
              Reset Filters
            </button>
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
