import React from 'react';
import { Tag, Lock, Plus, Check, ChevronRight } from 'lucide-react';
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

  return (
    <div
      onClick={() => onSelect(product)}
      className={`group relative bg-white rounded-2xl p-4 shadow-sm border transition-all duration-200 cursor-pointer active-press hover:shadow-md ${
        selected ? 'border-rose-400 bg-rose-50/20 ring-1 ring-rose-400' : 'border-slate-200/80 hover:border-slate-300'
      }`}
    >
      {/* Top row: Category tag & Offer badge */}
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className="text-[11px] font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md truncate max-w-[160px]">
          {product.category || 'General'}
        </span>

        {product.activeOffer && (
          <span className="inline-flex items-center space-x-1 text-[11px] font-bold text-amber-900 bg-gradient-to-r from-amber-200 to-amber-300 px-2 py-0.5 rounded-full shadow-xs">
            <Tag className="w-3 h-3 text-amber-800" />
            <span>Offer: {formatINR(product.activeOffer.offerPrice)}</span>
          </span>
        )}
      </div>

      {/* Product Name */}
      <h3 className="font-bold text-slate-900 text-sm sm:text-base leading-snug line-clamp-2 mb-1.5 group-hover:text-rose-700 transition-colors">
        {product.name}
      </h3>

      {/* SKU & Unit */}
      <div className="flex items-center text-xs text-slate-500 font-mono mb-3 space-x-2">
        <span className="bg-slate-100 px-1.5 py-0.5 rounded text-[11px] font-medium text-slate-600">
          SKU: {product.sku}
        </span>
        {product.unit && (
          <span className="text-[11px] text-slate-400 font-sans">
            ({product.unit})
          </span>
        )}
      </div>

      {/* Pricing Grid */}
      <div className="pt-2 border-t border-slate-100 flex items-end justify-between">
        <div>
          <div className="text-[11px] text-slate-400 font-medium">MRP</div>
          <div className="text-sm font-extrabold text-slate-800">
            {formatINR(product.mrp)}
          </div>
        </div>

        {/* Distributor Internal Cost */}
        <div className="text-right">
          <div className="text-[10px] text-slate-400 font-medium flex items-center justify-end gap-0.5">
            <Lock className="w-2.5 h-2.5 text-slate-400" />
            <span>Dist. Cost</span>
          </div>
          <div className="text-xs font-semibold text-slate-600 font-mono">
            {formatINR(product.distributorAmount)}
          </div>
        </div>

        {/* Quick Add Button */}
        <div className="pl-2">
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
