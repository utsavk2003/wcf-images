import React from 'react';
import { X, Trash2, Plus, Minus, Share2, ShoppingBag, ArrowRight } from 'lucide-react';
import { useSelection } from '../../context/SelectionContext';
import { formatINR } from '../../utils/formatters';

interface SelectionDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onProceedToShare: () => void;
}

export const SelectionDrawer: React.FC<SelectionDrawerProps> = ({
  isOpen,
  onClose,
  onProceedToShare,
}) => {
  const {
    selectedItems,
    removeItem,
    updateQuantity,
    updatePrice,
    clearSelection,
    totalCount,
    totalAmount,
  } = useSelection();

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/60 backdrop-blur-sm animate-fade-in">
      <div
        className="w-full max-w-md bg-white h-full flex flex-col shadow-2xl overflow-hidden pb-safe animate-slide-left"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50 pt-safe">
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-lg bg-rose-100 text-rose-700 flex items-center justify-center font-bold">
              <ShoppingBag className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-base">Selected Products</h3>
              <p className="text-xs text-slate-500">
                {totalCount} item{totalCount === 1 ? '' : 's'} ready for quote
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-1">
            {selectedItems.length > 0 && (
              <button
                onClick={() => {
                  if (confirm('Clear all selected products?')) {
                    clearSelection();
                  }
                }}
                className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                title="Clear Selection"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            <button
              onClick={onClose}
              aria-label="Close selection drawer"
              className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Selected Items List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {selectedItems.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-400">
              <ShoppingBag className="w-12 h-12 stroke-[1.5] mb-2 text-slate-300" />
              <p className="text-sm font-semibold text-slate-600">No products selected yet</p>
              <p className="text-xs text-slate-400 mt-1 max-w-[200px]">
                Search products in the catalogue and tap the "+" button to add them here.
              </p>
              <button
                onClick={onClose}
                className="mt-4 px-4 py-2 bg-rose-600 text-white rounded-xl text-xs font-bold hover:bg-rose-700"
              >
                Browse Catalogue
              </button>
            </div>
          ) : (
            selectedItems.map((item, index) => {
              const itemTotal = (item.customerSellingPrice || 0) * (item.quantity || 1);

              return (
                <div
                  key={item.product.sku}
                  className="bg-slate-50/80 rounded-2xl p-3.5 border border-slate-200/80 shadow-xs relative"
                >
                  {/* Top line: index, name, delete */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start space-x-2.5 flex-1 min-w-0">
                      <span className="w-5 h-5 rounded-full bg-slate-200 text-slate-700 text-xs font-bold flex items-center justify-center flex-shrink-0 mt-0.5">
                        {index + 1}
                      </span>
                      {/* Product Thumbnail */}
                      {(item.product.primaryImage || item.product.imageUrl || (item.product.images && item.product.images[0])) ? (
                        <div className="w-11 h-11 rounded-lg bg-white border border-slate-200/80 p-0.5 flex-shrink-0 overflow-hidden">
                          <img
                            src={item.product.primaryImage || item.product.imageUrl || item.product.images![0]}
                            alt={item.product.name}
                            className="w-full h-full object-contain mix-blend-multiply"
                          />
                        </div>
                      ) : null}
                      <div className="flex-1 min-w-0">
                        <h4 className="text-xs sm:text-sm font-bold text-slate-900 leading-snug line-clamp-2">
                          {item.product.name}
                        </h4>
                        <div className="flex items-center space-x-2 text-[11px] text-slate-500 font-mono mt-0.5">
                          <span>SKU: {item.product.sku}</span>
                          <span>•</span>
                          <span>MRP: {formatINR(item.product.mrp)}</span>
                        </div>
                      </div>
                    </div>

                    <button
                      onClick={() => removeItem(item.product.sku)}
                      className="p-1 text-slate-400 hover:text-rose-600 rounded-md"
                      title="Remove"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Quantity and Selling Price Controls */}
                  <div className="mt-3 pt-2.5 border-t border-slate-200/60 flex items-center justify-between gap-3">
                    {/* Quantity Stepper */}
                    <div className="flex items-center space-x-1.5 bg-white border border-slate-200 rounded-xl p-1 shadow-xs">
                      <button
                        onClick={() => updateQuantity(item.product.sku, item.quantity - 1)}
                        className="w-7 h-7 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center font-bold hover:bg-slate-200 active:scale-90 transition"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <input
                        type="number"
                        min="1"
                        value={item.quantity}
                        onChange={e => {
                          const val = parseInt(e.target.value, 10);
                          if (!isNaN(val) && val > 0) {
                            updateQuantity(item.product.sku, val);
                          }
                        }}
                        className="w-9 text-center text-xs font-bold text-slate-900 focus:outline-none"
                      />
                      <button
                        onClick={() => updateQuantity(item.product.sku, item.quantity + 1)}
                        className="w-7 h-7 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center font-bold hover:bg-slate-200 active:scale-90 transition"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>

                    {/* Customer Selling Price Input */}
                    <div className="flex-1 max-w-[140px]">
                      <div className="text-[10px] text-slate-500 font-semibold mb-0.5">
                        Customer Price:
                      </div>
                      <div className="relative flex items-center">
                        <span className="absolute left-2 text-xs font-bold text-slate-500">₹</span>
                        <input
                          type="number"
                          inputMode="numeric"
                          value={item.customerSellingPrice || ''}
                          onChange={e => {
                            const val = Number(e.target.value);
                            updatePrice(item.product.sku, val);
                          }}
                          placeholder="Price"
                          className="w-full pl-5 pr-2 py-1 text-xs font-bold text-slate-900 bg-white border border-slate-300 rounded-lg focus:ring-1 focus:ring-rose-500"
                        />
                      </div>
                    </div>

                    {/* Item Subtotal */}
                    <div className="text-right min-w-[70px]">
                      <div className="text-[10px] text-slate-400 font-medium">Subtotal</div>
                      <div className="text-xs sm:text-sm font-extrabold text-slate-900">
                        {formatINR(itemTotal)}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer with Grand Total & Share Button */}
        {selectedItems.length > 0 && (
          <div className="p-4 border-t border-slate-200 bg-slate-50 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs text-slate-500 font-medium">Grand Total</span>
                <p className="text-xs text-slate-400">
                  {totalCount} item{totalCount === 1 ? '' : 's'} across {selectedItems.length} product{selectedItems.length === 1 ? '' : 's'}
                </p>
              </div>
              <div className="text-xl font-extrabold text-rose-700">
                {formatINR(totalAmount)}
              </div>
            </div>

            <button
              onClick={() => {
                onClose();
                onProceedToShare();
              }}
              className="w-full py-3.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm flex items-center justify-center space-x-2 shadow-lg shadow-rose-600/30 active:scale-98 transition"
            >
              <Share2 className="w-4 h-4" />
              <span>Review & Share via WhatsApp</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
