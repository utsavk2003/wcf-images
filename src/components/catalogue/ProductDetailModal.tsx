import React, { useState, useEffect } from 'react';
import { X, Lock, Tag, ShoppingCart, Share2, Plus, Minus, AlertCircle, Edit, ExternalLink, ChevronLeft, ChevronRight, Image as ImageIcon } from 'lucide-react';
import { ProductWithOffer } from '../../types';
import { formatINR, parseNumber } from '../../utils/formatters';
import { useSelection } from '../../context/SelectionContext';

interface ProductDetailModalProps {
  product: ProductWithOffer | null;
  onClose: () => void;
  onOpenOfferModal: (product: ProductWithOffer) => void;
  onQuickShare: (product: ProductWithOffer, sellingPrice: number, quantity: number) => void;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  onClose,
  onOpenOfferModal,
  onQuickShare,
}) => {
  const { isSelected, getItem, addItem, updateQuantity, updatePrice } = useSelection();

  if (!product) return null;

  const existingItem = getItem(product.sku);
  
  // Default customer selling price: initial price priority:
  // 1. Existing quotation price
  // 2. Active offer price
  // 3. MOP
  // 4. MRP
  const initialSellingPrice = existingItem
    ? existingItem.customerSellingPrice
    : (product.activeOffer?.offerPrice ?? product.mop ?? product.mrp ?? 0);

  const [sellingPriceInput, setSellingPriceInput] = useState<string>(
    initialSellingPrice ? String(initialSellingPrice) : ''
  );
  const [quantity, setQuantity] = useState<number>(existingItem ? existingItem.quantity : 1);
  const [addedSuccess, setAddedSuccess] = useState(false);
  const [activeImageIndex, setActiveImageIndex] = useState<number>(0);

  const productImages = product.images && product.images.length > 0
    ? product.images
    : (product.primaryImage ? [product.primaryImage] : []);

  useEffect(() => {
    setActiveImageIndex(0);
    if (existingItem) {
      setSellingPriceInput(String(existingItem.customerSellingPrice));
      setQuantity(existingItem.quantity);
    } else {
      const defaultP = product.activeOffer?.offerPrice ?? product.mop ?? product.mrp ?? 0;
      setSellingPriceInput(defaultP ? String(defaultP) : '');
      setQuantity(1);
    }
  }, [product, existingItem]);

  const numericSellingPrice = parseNumber(sellingPriceInput) || 0;

  const handleSaveToQuote = () => {
    addItem(product, numericSellingPrice, quantity);
    setAddedSuccess(true);
    setTimeout(() => {
      setAddedSuccess(false);
      onClose();
    }, 400);
  };

  const handleShareNow = () => {
    onQuickShare(product, numericSellingPrice, quantity);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
      <div
        className="w-full max-w-lg bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[92vh] flex flex-col overflow-hidden pb-safe"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 pt-4 pb-3 border-b border-slate-100 flex items-start justify-between bg-slate-50/50">
          <div>
            <div className="flex items-center space-x-2">
              <span className="text-xs font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-md">
                {product.category || 'General'}
              </span>
              <span className="text-xs font-mono text-slate-500">
                SKU: {product.sku}
              </span>
            </div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900 mt-1 leading-snug">
              {product.name}
            </h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1.5 rounded-full hover:bg-slate-200 text-slate-400 hover:text-slate-700 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="px-5 py-4 overflow-y-auto space-y-4">
          {/* Interactive Image Gallery Carousel */}
          {productImages.length > 0 && (
            <div className="bg-slate-50/80 rounded-2xl p-3 border border-slate-100 flex flex-col items-center">
              {/* Active Large Image Display */}
              <div className="relative w-full h-56 sm:h-64 rounded-xl bg-white border border-slate-100 overflow-hidden flex items-center justify-center p-3 shadow-inner">
                <img
                  src={productImages[activeImageIndex]}
                  alt={`${product.name} - view ${activeImageIndex + 1}`}
                  className="w-full h-full object-contain mix-blend-multiply transition-all duration-300"
                />

                {/* Left/Right Carousel Nav Arrows if > 1 images */}
                {productImages.length > 1 && (
                  <>
                    <button
                      type="button"
                      aria-label="Previous image"
                      onClick={() => setActiveImageIndex((prev) => (prev > 0 ? prev - 1 : productImages.length - 1))}
                      className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/90 hover:bg-white text-slate-700 shadow-md flex items-center justify-center border border-slate-200/80 transition active:scale-90"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      aria-label="Next image"
                      onClick={() => setActiveImageIndex((prev) => (prev < productImages.length - 1 ? prev + 1 : 0))}
                      className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/90 hover:bg-white text-slate-700 shadow-md flex items-center justify-center border border-slate-200/80 transition active:scale-90"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </>
                )}

                {/* Photo counter badge */}
                <span className="absolute bottom-2 right-2 bg-slate-900/75 backdrop-blur-xs text-[11px] font-semibold text-white px-2 py-0.5 rounded-full shadow-xs">
                  {activeImageIndex + 1} / {productImages.length}
                </span>

                {/* View on Store link */}
                {product.productUrl && (
                  <a
                    href={product.productUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="absolute top-2 right-2 inline-flex items-center space-x-1 bg-white/95 hover:bg-white text-slate-700 hover:text-rose-600 text-[11px] font-semibold px-2.5 py-1 rounded-lg shadow-sm border border-slate-200 transition"
                  >
                    <ExternalLink className="w-3 h-3" />
                    <span>View Store</span>
                  </a>
                )}
              </div>

              {/* Thumbnail Strip */}
              {productImages.length > 1 && (
                <div className="w-full mt-2.5 flex items-center gap-2 overflow-x-auto pb-1 pt-0.5 no-scrollbar">
                  {productImages.map((img, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setActiveImageIndex(idx)}
                      className={`relative flex-shrink-0 w-12 h-12 rounded-lg bg-white border-2 p-0.5 overflow-hidden transition ${
                        activeImageIndex === idx
                          ? 'border-rose-500 ring-2 ring-rose-200'
                          : 'border-slate-200 opacity-60 hover:opacity-100'
                      }`}
                    >
                      <img src={img} alt="" className="w-full h-full object-contain mix-blend-multiply" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Active Offer Banner if present */}
          {product.activeOffer && (
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3 flex items-start justify-between gap-2">
              <div className="flex items-start space-x-2">
                <Tag className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
                <div>
                  <div className="text-xs font-bold text-amber-900">
                    Active Offer: {formatINR(product.activeOffer.offerPrice)}
                  </div>
                  <div className="text-xs text-amber-700 mt-0.5">
                    {product.activeOffer.offerDescription || 'Special promotional price'}
                  </div>
                </div>
              </div>
              <button
                onClick={() => {
                  setSellingPriceInput(String(product.activeOffer!.offerPrice));
                }}
                className="text-xs font-bold text-amber-800 bg-amber-200/80 px-2.5 py-1 rounded-lg hover:bg-amber-300 transition"
              >
                Use
              </button>
            </div>
          )}

          {/* Pricing Grid - 3 Core Prices: MRP, Member Price (MOP), and Distributor Price */}
          <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100">
            <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">
              Official Price Hierarchy
            </h4>

            <div className="grid grid-cols-3 gap-2 text-sm">
              {/* 1. MRP */}
              <div className="bg-white p-2.5 rounded-xl border border-slate-100 shadow-xs flex flex-col justify-center">
                <span className="text-[10px] text-slate-400 font-bold uppercase tracking-tight">1. MRP</span>
                <p className="text-sm sm:text-base font-extrabold text-slate-900 mt-0.5">
                  {formatINR(product.mrp)}
                </p>
              </div>

              {/* 2. Member Price (MOP) */}
              <div className="bg-amber-50/70 p-2.5 rounded-xl border border-amber-200/80 shadow-xs flex flex-col justify-center">
                <span className="text-[10px] text-amber-800 font-bold uppercase tracking-tight truncate">
                  2. Member (MOP)
                </span>
                <p className="text-sm sm:text-base font-extrabold text-amber-950 mt-0.5">
                  {formatINR(product.mop ?? product.memberAmount)}
                </p>
              </div>

              {/* 3. Distributor Price */}
              <div className="bg-rose-50/70 p-2.5 rounded-xl border border-rose-200/80 shadow-xs flex flex-col justify-center">
                <span className="text-[10px] text-rose-800 font-bold uppercase tracking-tight flex items-center gap-0.5 truncate">
                  <Lock className="w-2.5 h-2.5 text-rose-600 flex-shrink-0" />
                  <span>3. Dist. Price</span>
                </span>
                <p className="text-sm sm:text-base font-extrabold text-rose-950 font-mono mt-0.5">
                  {formatINR(product.distributorAmount)}
                </p>
              </div>
            </div>

            {/* Additional details if Member Amount is listed separately from MOP */}
            {product.memberAmount !== null && product.memberAmount !== product.mop && (
              <div className="mt-2.5 px-3 py-1.5 rounded-lg bg-white border border-slate-100 text-[11px] text-slate-500 flex items-center justify-between">
                <span>Member Base Cost:</span>
                <span className="font-semibold text-slate-700 font-mono">{formatINR(product.memberAmount)}</span>
              </div>
            )}

            {product.remarks && (
              <div className="mt-3 pt-2 text-xs text-slate-500 italic border-t border-slate-200/60">
                Remark: {product.remarks}
              </div>
            )}
          </div>

          {/* Customer Selling Price Manual Entry */}
          <div className="bg-rose-50/30 rounded-2xl p-4 border-2 border-rose-200">
            <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5">
              Customer Selling Price (Manual Entry)
            </label>
            <div className="relative flex items-center">
              <span className="absolute left-3.5 text-lg font-bold text-slate-500">₹</span>
              <input
                type="number"
                inputMode="numeric"
                pattern="[0-9]*"
                value={sellingPriceInput}
                onChange={e => setSellingPriceInput(e.target.value)}
                placeholder="Enter customer price..."
                className="w-full pl-9 pr-4 py-3 bg-white text-lg font-bold text-slate-900 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:border-rose-500 shadow-inner"
              />
            </div>

            {/* Quick Price Shortcuts */}
            <div className="flex flex-wrap items-center gap-1.5 mt-2.5">
              <span className="text-[11px] text-slate-400 font-medium">Fill from:</span>
              {product.mop && (
                <button
                  type="button"
                  onClick={() => setSellingPriceInput(String(product.mop))}
                  className="text-xs px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700 font-semibold hover:bg-slate-100"
                >
                  MOP ({formatINR(product.mop)})
                </button>
              )}
              {product.mrp && (
                <button
                  type="button"
                  onClick={() => setSellingPriceInput(String(product.mrp))}
                  className="text-xs px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700 font-semibold hover:bg-slate-100"
                >
                  MRP ({formatINR(product.mrp)})
                </button>
              )}
              {product.activeOffer && (
                <button
                  type="button"
                  onClick={() => setSellingPriceInput(String(product.activeOffer!.offerPrice))}
                  className="text-xs px-2 py-0.5 rounded-md bg-amber-100 border border-amber-300 text-amber-900 font-semibold hover:bg-amber-200"
                >
                  Offer ({formatINR(product.activeOffer.offerPrice)})
                </button>
              )}
            </div>

            {/* Quantity Stepper */}
            <div className="flex items-center justify-between mt-4 pt-3 border-t border-rose-100">
              <span className="text-xs font-bold text-slate-700">Quantity</span>
              <div className="flex items-center space-x-2 bg-white rounded-xl border border-slate-200 p-1 shadow-xs">
                <button
                  type="button"
                  onClick={() => setQuantity(q => Math.max(1, q - 1))}
                  className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center font-bold hover:bg-slate-200 active:scale-90 transition"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="w-8 text-center font-bold text-slate-900 text-sm">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity(q => q + 1)}
                  className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center font-bold hover:bg-slate-200 active:scale-90 transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Total Calculation */}
            {numericSellingPrice > 0 && (
              <div className="mt-3 flex items-center justify-between text-xs font-semibold text-slate-600 bg-white/70 p-2.5 rounded-xl border border-rose-100">
                <span>Subtotal for {quantity} item(s):</span>
                <span className="text-sm font-extrabold text-rose-700">
                  {formatINR(numericSellingPrice * quantity)}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Modal Action Buttons */}
        <div className="p-4 border-t border-slate-100 bg-slate-50 flex items-center gap-2">
          {/* Manage Offer Button */}
          <button
            type="button"
            onClick={() => onOpenOfferModal(product)}
            className="flex items-center justify-center space-x-1 px-3 py-3 rounded-xl border border-slate-300 bg-white text-slate-700 font-semibold text-xs hover:bg-slate-100 active:scale-95 transition"
            title="Manage Offer for this product"
          >
            <Edit className="w-4 h-4 text-amber-600" />
            <span className="hidden xs:inline">Offer</span>
          </button>

          {/* Quick Share on WhatsApp for this single item */}
          <button
            type="button"
            onClick={handleShareNow}
            className="flex-1 flex items-center justify-center space-x-1.5 py-3 rounded-xl border border-emerald-600 bg-emerald-50 text-emerald-800 font-bold text-xs hover:bg-emerald-100 active:scale-95 transition"
          >
            <Share2 className="w-4 h-4 text-emerald-600" />
            <span>Instant Share</span>
          </button>

          {/* Add to Quotation Cart */}
          <button
            type="button"
            onClick={handleSaveToQuote}
            className={`flex-1 flex items-center justify-center space-x-1.5 py-3 rounded-xl font-bold text-xs shadow-md active:scale-95 transition ${
              addedSuccess
                ? 'bg-emerald-600 text-white'
                : 'bg-rose-600 text-white hover:bg-rose-700 shadow-rose-200'
            }`}
          >
            <ShoppingCart className="w-4 h-4" />
            <span>{existingItem ? 'Update Quote' : 'Add to Quote'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
