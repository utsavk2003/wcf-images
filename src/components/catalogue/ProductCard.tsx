import React, { useState, useEffect } from 'react';
import { Lock, Plus, Package } from 'lucide-react';
import { ProductWithOffer } from '../../types';
import { formatINR } from '../../utils/formatters';
import { useSelection } from '../../context/SelectionContext';

interface ProductCardProps {
  product: ProductWithOffer;
  onSelect: (product: ProductWithOffer) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product, onSelect }) => {
  const { isSelected, addItem, getItem } = useSelection();
  const selected = isSelected(product.sku);
  const selectedItem = getItem(product.sku);

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.stopPropagation();
    addItem(product);
  };

  const displayImage = product.primaryImage || (product.images && product.images[0]) || '';
  const cdnFallback = (product.images || []).find(img => img.startsWith('http')) || '';
  const imagesCount = product.images ? product.images.length : (displayImage ? 1 : 0);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [displayImage]);

  return (
    <div
      onClick={() => onSelect(product)}
      className={`group relative bg-white rounded-2xl p-3.5 sm:p-4 shadow-sm border transition-all duration-200 cursor-pointer active-press hover:shadow-md ${
        selected ? 'border-rose-400 bg-rose-50/20 ring-1 ring-rose-400' : 'border-slate-200/80 hover:border-slate-300'
      }`}
    >
      {/* Top row: Category tag */}
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <span className="text-[11px] font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md truncate max-w-[200px]">
          {product.category || 'General'}
        </span>
      </div>

      {/* Main product row: High-res Studio Image Thumbnail + Info */}
      <div className="flex gap-3 mb-3 items-center">
        <div className="relative w-16 h-16 sm:w-20 sm:h-20 flex-shrink-0 bg-slate-50/80 rounded-xl border border-slate-100 overflow-hidden flex items-center justify-center p-1 group-hover:border-slate-200 transition">
          {displayImage && !imgFailed ? (
            <img
              src={displayImage}
              alt={product.name}
              loading="lazy"
              className="w-full h-full object-contain mix-blend-multiply group-hover:scale-105 transition-transform duration-300"
              onError={(e) => {
                const target = e.target as HTMLImageElement;
                if (cdnFallback && target.src !== cdnFallback) {
                  target.src = cdnFallback;
                } else {
                  setImgFailed(true);
                }
              }}
            />
          ) : (
            <div className="text-slate-300 flex items-center justify-center">
              <Package className="w-7 h-7" />
            </div>
          )}
          {imagesCount > 1 && (
            <span className="absolute bottom-1 right-1 bg-slate-900/75 backdrop-blur-xs text-[9px] font-bold text-white px-1 py-0.2 rounded shadow-xs">
              +{imagesCount}
            </span>
          )}
        </div>

        <div className="flex-1 min-w-0">
          <h3 className="font-bold text-slate-900 text-sm sm:text-base leading-snug line-clamp-2 mb-1 group-hover:text-rose-700 transition-colors">
            {product.name}
          </h3>
          <div className="flex items-center text-xs text-slate-500 font-mono space-x-2">
            <span className="bg-slate-100 px-1.5 py-0.5 rounded text-[11px] font-medium text-slate-600">
              SKU: {product.sku}
            </span>
            {product.unit && (
              <span className="text-[11px] text-slate-400 font-sans">
                ({product.unit})
              </span>
            )}
          </div>
        </div>
      </div>

      {/* 3 Core Prices: MRP, Member Price (MOP), and Distributor Price */}
      <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-1.5">
        <div className="grid grid-cols-3 gap-1.5 flex-1 text-left">
          {/* 1. MRP */}
          <div className="bg-slate-50 px-2 py-1.5 rounded-xl border border-slate-100 flex flex-col justify-center">
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-tight">MRP</span>
            <span className="text-xs sm:text-sm font-extrabold text-slate-800 leading-tight">
              {formatINR(product.mrp)}
            </span>
          </div>

          {/* 2. Member Price (strictly MemberAmount) */}
          <div className="bg-amber-50/80 px-2 py-1.5 rounded-xl border border-amber-200/60 flex flex-col justify-center">
            <span className="text-[10px] text-amber-800 font-bold uppercase tracking-tight truncate">
              Member Price
            </span>
            <span className="text-xs sm:text-sm font-extrabold text-amber-950 leading-tight">
              {formatINR(product.memberAmount)}
            </span>
          </div>

          {/* 3. Distributor Price */}
          <div className="bg-rose-50/80 px-2 py-1.5 rounded-xl border border-rose-200/60 flex flex-col justify-center">
            <span className="text-[10px] text-rose-800 font-bold flex items-center gap-0.5 uppercase tracking-tight truncate">
              <Lock className="w-2.5 h-2.5 text-rose-600 flex-shrink-0" />
              <span>Distributor Price</span>
            </span>
            <span className="text-xs sm:text-sm font-extrabold text-rose-950 font-mono leading-tight">
              {formatINR(product.distributorAmount)}
            </span>
          </div>
        </div>

        {/* Quick Add Button */}
        <div className="pl-1 flex-shrink-0">
          <button
            onClick={handleQuickAdd}
            aria-label={selected ? 'Added to quote' : 'Add to quote'}
            className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold transition shadow-sm ${
              selected
                ? 'bg-rose-600 text-white hover:bg-rose-700 shadow-rose-200'
                : 'bg-slate-100 text-slate-700 hover:bg-rose-50 hover:text-rose-600 active:scale-95'
            }`}
          >
            {selected ? (
              <span className="text-xs font-bold flex items-center">
                {selectedItem?.quantity || 1}
              </span>
            ) : (
              <Plus className="w-4 h-4 stroke-[2.5]" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
