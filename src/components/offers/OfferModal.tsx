import React, { useState, useEffect } from 'react';
import { X, Tag, Calendar, Check, AlertCircle, Trash2 } from 'lucide-react';
import { ProductWithOffer, Offer } from '../../types';
import { saveOffer, db } from '../../db/db';
import { formatINR, parseNumber } from '../../utils/formatters';

interface OfferModalProps {
  product: ProductWithOffer | null;
  onClose: () => void;
  onSaved: () => void;
}

export const OfferModal: React.FC<OfferModalProps> = ({ product, onClose, onSaved }) => {
  if (!product) return null;

  const [offerPrice, setOfferPrice] = useState<string>('');
  const [offerDescription, setOfferDescription] = useState<string>('');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [isActive, setIsActive] = useState<boolean>(true);
  const [existingOffer, setExistingOffer] = useState<Offer | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    async function loadOffer() {
      if (!product) return;
      const found = await db.offers.where('sku').equals(product.sku).first();
      if (mounted) {
        if (found) {
          setExistingOffer(found);
          setOfferPrice(String(found.offerPrice));
          setOfferDescription(found.offerDescription || '');
          setStartDate(found.startDate || '');
          setEndDate(found.endDate || '');
          setIsActive(found.isActive);
        } else {
          setExistingOffer(null);
          // Suggest standard promotional price (e.g. MOP)
          setOfferPrice(product.mop ? String(product.mop) : '');
          setOfferDescription('Festival Special Offer');
          setStartDate(new Date().toISOString().split('T')[0]);
          setEndDate('');
          setIsActive(true);
        }
      }
    }
    loadOffer();
    return () => {
      mounted = false;
    };
  }, [product]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const numPrice = parseNumber(offerPrice);
    if (!numPrice || numPrice <= 0) {
      setError('Please enter a valid offer price.');
      return;
    }

    setIsSaving(true);
    setError(null);
    try {
      await saveOffer({
        sku: product.sku,
        offerPrice: numPrice,
        offerDescription: offerDescription.trim(),
        startDate: startDate || null,
        endDate: endDate || null,
        isActive,
      });
      onSaved();
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to save offer');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteOffer = async () => {
    if (!existingOffer || !existingOffer.id) return;
    if (confirm('Are you sure you want to delete this promotional offer?')) {
      await db.offers.delete(existingOffer.id);
      onSaved();
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
      <div
        className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[92vh] flex flex-col overflow-hidden pb-safe"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-amber-500 text-slate-950">
          <div className="flex items-center space-x-2">
            <Tag className="w-5 h-5 text-slate-950" />
            <h3 className="font-bold text-base">
              {existingOffer ? 'Edit Promotional Offer' : 'Add Promotional Offer'}
            </h3>
          </div>
          <button
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1.5 rounded-full hover:bg-black/10 text-slate-900 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSave} className="p-5 overflow-y-auto space-y-4">
          <div>
            <span className="text-xs font-mono text-slate-500">SKU: {product.sku}</span>
            <h4 className="font-bold text-slate-900 text-sm leading-tight mt-0.5">
              {product.name}
            </h4>
            <div className="flex items-center gap-2 mt-1 text-xs text-slate-500">
              <span>MRP: {formatINR(product.mrp)}</span>
              <span>•</span>
              <span>MOP: {formatINR(product.mop)}</span>
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Offer Price Input */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
              Promotional Offer Price (₹) *
            </label>
            <div className="relative flex items-center">
              <span className="absolute left-3.5 text-base font-bold text-slate-400">₹</span>
              <input
                type="number"
                inputMode="numeric"
                required
                value={offerPrice}
                onChange={e => setOfferPrice(e.target.value)}
                placeholder="e.g. 1999"
                className="w-full pl-9 pr-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl font-bold text-slate-900 text-base focus:bg-white focus:ring-2 focus:ring-amber-500 focus:border-amber-500"
              />
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              Note: This will not overwrite original distributor price or MRP.
            </p>
          </div>

          {/* Offer Description */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
              Offer Description / Title
            </label>
            <input
              type="text"
              value={offerDescription}
              onChange={e => setOfferDescription(e.target.value)}
              placeholder="e.g. Diwali Mega Discount + Free Spoon Set"
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm text-slate-900 focus:bg-white focus:ring-2 focus:ring-amber-500 focus:border-amber-500"
            />
          </div>

          {/* Validity Dates */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Start Date
              </label>
              <input
                type="date"
                value={startDate}
                onChange={e => setStartDate(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                End Date (Optional)
              </label>
              <input
                type="date"
                value={endDate}
                onChange={e => setEndDate(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:bg-white"
              />
            </div>
          </div>

          {/* Active Toggle */}
          <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200">
            <div>
              <span className="text-xs font-bold text-slate-800">Offer Status</span>
              <p className="text-[11px] text-slate-500">
                {isActive ? 'Active and visible across catalogue' : 'Deactivated / Inactive'}
              </p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={isActive}
                onChange={e => setIsActive(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-slate-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-500"></div>
            </label>
          </div>

          {/* Submit & Delete Buttons */}
          <div className="pt-2 flex items-center gap-2">
            {existingOffer && (
              <button
                type="button"
                onClick={handleDeleteOffer}
                className="p-2.5 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 transition"
                title="Delete Offer"
              >
                <Trash2 className="w-5 h-5" />
              </button>
            )}
            <button
              type="submit"
              disabled={isSaving}
              className="flex-1 py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm shadow-md active:scale-95 transition disabled:opacity-50"
            >
              {isSaving ? 'Saving...' : existingOffer ? 'Update Offer' : 'Save Offer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
