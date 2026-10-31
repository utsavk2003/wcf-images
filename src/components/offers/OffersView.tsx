import React, { useState, useEffect } from 'react';
import { Tag, Plus, Trash2, Calendar, CheckCircle2, XCircle, Search, AlertCircle, Edit, ArrowRight } from 'lucide-react';
import { ProductWithOffer, Offer } from '../../types';
import { db, purgeExpiredOffers, isOfferValid } from '../../db/db';
import { formatINR, formatDate } from '../../utils/formatters';

interface OffersViewProps {
  products: ProductWithOffer[];
  onOpenOfferModal: (product: ProductWithOffer) => void;
  onRefresh: () => void;
  onSelectProduct: (product: ProductWithOffer) => void;
}

export const OffersView: React.FC<OffersViewProps> = ({
  products,
  onOpenOfferModal,
  onRefresh,
  onSelectProduct,
}) => {
  const [offers, setOffers] = useState<Offer[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [purgedCount, setPurgedCount] = useState<number | null>(null);

  // Load all offers from DB
  const loadOffers = async () => {
    setIsLoading(true);
    const all = await db.offers.toArray();
    setOffers(all);
    setIsLoading(false);
  };

  useEffect(() => {
    loadOffers();
  }, []);

  const handleToggleActive = async (offer: Offer) => {
    if (!offer.id) return;
    await db.offers.update(offer.id, {
      isActive: !offer.isActive,
      updatedAt: new Date().toISOString(),
    });
    await loadOffers();
    onRefresh();
  };

  const handlePurgeExpired = async () => {
    const count = await purgeExpiredOffers();
    setPurgedCount(count);
    await loadOffers();
    onRefresh();
    setTimeout(() => setPurgedCount(null), 3000);
  };

  // Map offers with product information
  const productMap = new Map(products.map(p => [p.sku, p]));

  const offerItems = offers.map(o => ({
    offer: o,
    product: productMap.get(o.sku),
    isValid: isOfferValid(o),
  }));

  const filteredOffers = offerItems.filter(item => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    const nameMatch = item.product?.name.toLowerCase().includes(q);
    const skuMatch = item.offer.sku.toLowerCase().includes(q);
    const descMatch = item.offer.offerDescription?.toLowerCase().includes(q);
    return nameMatch || skuMatch || descMatch;
  });

  const activeCount = offerItems.filter(i => i.isValid).length;
  const expiredCount = offerItems.filter(i => {
    const today = new Date().toISOString().split('T')[0];
    return i.offer.endDate && i.offer.endDate < today;
  }).length;

  return (
    <div className="space-y-4 max-w-lg mx-auto px-4 pb-24 pt-2 animate-fade-in">
      {/* Offers Overview Card */}
      <div className="bg-gradient-to-br from-amber-500 to-amber-600 text-slate-950 p-5 rounded-3xl shadow-md">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-xs font-black uppercase tracking-wider text-amber-950/70">
              Promotions Hub
            </span>
            <h2 className="text-xl font-extrabold tracking-tight text-slate-950">
              Special Offers & Deals
            </h2>
          </div>
          <div className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center font-bold">
            <Tag className="w-5 h-5 text-slate-950" />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 mt-4 text-xs font-bold">
          <div className="bg-white/30 backdrop-blur-xs p-3 rounded-2xl">
            <span className="text-amber-950/70 block text-[11px]">Active Offers</span>
            <span className="text-xl font-black text-slate-950">{activeCount}</span>
          </div>
          <div className="bg-white/30 backdrop-blur-xs p-3 rounded-2xl">
            <span className="text-amber-950/70 block text-[11px]">Expired Offers</span>
            <span className="text-xl font-black text-slate-950">{expiredCount}</span>
          </div>
        </div>

        {expiredCount > 0 && (
          <button
            onClick={handlePurgeExpired}
            className="mt-3 w-full py-2 bg-rose-950/80 hover:bg-rose-950 text-white rounded-xl text-xs font-bold flex items-center justify-center space-x-1.5 transition"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Remove {expiredCount} Expired Offers</span>
          </button>
        )}
      </div>

      {purgedCount !== null && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl font-semibold flex items-center space-x-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>Removed {purgedCount} expired promotional offers.</span>
        </div>
      )}

      {/* Filter / Search within offers */}
      {offers.length > 0 && (
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search within offers..."
            className="w-full pl-9 pr-4 py-2 bg-white text-slate-900 rounded-xl border border-slate-200 text-xs font-semibold focus:ring-2 focus:ring-amber-500 focus:outline-none"
          />
        </div>
      )}

      {/* Offers List */}
      {isLoading ? (
        <div className="text-center py-10 text-slate-400 text-xs font-semibold">
          Loading offers...
        </div>
      ) : filteredOffers.length === 0 ? (
        <div className="bg-white rounded-2xl p-8 text-center border border-slate-200 text-slate-500 space-y-3">
          <Tag className="w-10 h-10 text-slate-300 mx-auto" />
          <div>
            <h4 className="text-sm font-bold text-slate-800">No promotional offers found</h4>
            <p className="text-xs text-slate-400 mt-1 max-w-xs mx-auto">
              You can create promotional offers with special pricing and validity dates on any product from the catalogue.
            </p>
          </div>
          <p className="text-xs text-amber-700 bg-amber-50 py-2 px-3 rounded-xl font-medium inline-block">
            Tip: Open any product in the Catalogue and tap "Offer" to set promotional price.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredOffers.map(({ offer, product, isValid }) => {
            return (
              <div
                key={offer.sku}
                className={`bg-white rounded-2xl p-4 border transition shadow-xs ${
                  isValid ? 'border-amber-300 ring-1 ring-amber-300/40' : 'border-slate-200 opacity-75'
                }`}
              >
                {/* Header: Status badge & Actions */}
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center space-x-1.5">
                    {isValid ? (
                      <span className="inline-flex items-center space-x-1 text-[11px] font-bold text-emerald-800 bg-emerald-100 px-2.5 py-0.5 rounded-full">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                        <span>Active</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center space-x-1 text-[11px] font-bold text-slate-600 bg-slate-100 px-2.5 py-0.5 rounded-full">
                        <XCircle className="w-3 h-3 text-slate-400" />
                        <span>{offer.isActive ? 'Expired' : 'Disabled'}</span>
                      </span>
                    )}

                    <span className="text-[11px] font-mono text-slate-500">
                      SKU: {offer.sku}
                    </span>
                  </div>

                  {product && (
                    <button
                      onClick={() => onOpenOfferModal({ ...product, activeOffer: offer })}
                      className="text-xs font-bold text-amber-700 hover:text-amber-800 flex items-center space-x-1 p-1 hover:bg-amber-50 rounded-lg transition"
                    >
                      <Edit className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                  )}
                </div>

                {/* Product Name */}
                <h3
                  onClick={() => product && onSelectProduct({ ...product, activeOffer: offer })}
                  className="font-bold text-slate-900 text-sm leading-snug hover:text-rose-600 cursor-pointer transition-colors"
                >
                  {product ? product.name : `Product SKU: ${offer.sku}`}
                </h3>

                {/* Description */}
                {offer.offerDescription && (
                  <p className="text-xs text-amber-800 font-medium mt-1 bg-amber-50/60 p-2 rounded-lg">
                    {offer.offerDescription}
                  </p>
                )}

                {/* Pricing comparison */}
                <div className="mt-3 pt-2.5 border-t border-slate-100 grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <span className="text-[10px] text-slate-400 block font-medium">MRP</span>
                    <span className="font-bold text-slate-700 line-through">
                      {product ? formatINR(product.mrp) : '—'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block font-medium">MOP</span>
                    <span className="font-semibold text-slate-600">
                      {product ? formatINR(product.mop) : '—'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-amber-800 block font-bold">Offer Price</span>
                    <span className="text-sm font-extrabold text-amber-600">
                      {formatINR(offer.offerPrice)}
                    </span>
                  </div>
                </div>

                {/* Validity dates and active toggle */}
                <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                  <div className="flex items-center space-x-1">
                    <Calendar className="w-3 h-3 text-slate-400" />
                    <span>
                      {offer.startDate ? formatDate(offer.startDate) : 'Start'}
                      {' → '}
                      {offer.endDate ? formatDate(offer.endDate) : 'Ongoing'}
                    </span>
                  </div>

                  <button
                    onClick={() => handleToggleActive(offer)}
                    className={`font-bold px-2 py-0.5 rounded text-xs transition ${
                      offer.isActive
                        ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {offer.isActive ? 'Active' : 'Paused'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
