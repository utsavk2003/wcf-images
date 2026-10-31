import React, { useState, useEffect } from 'react';
import { X, Share2, Copy, Check, MessageSquare, ShieldCheck, Settings2, ExternalLink } from 'lucide-react';
import { SelectedItem, ShareConfig } from '../../types';
import { DEFAULT_SHARE_CONFIG, buildWhatsAppMessage, shareToWhatsApp } from '../../utils/whatsapp';
import { formatINR } from '../../utils/formatters';

interface ShareWhatsAppModalProps {
  isOpen: boolean;
  onClose: () => void;
  items: SelectedItem[];
}

export const ShareWhatsAppModal: React.FC<ShareWhatsAppModalProps> = ({
  isOpen,
  onClose,
  items,
}) => {
  const [config, setConfig] = useState<ShareConfig>(DEFAULT_SHARE_CONFIG);
  const [messageText, setMessageText] = useState<string>('');
  const [showConfig, setShowConfig] = useState(false);
  const [copied, setCopied] = useState(false);
  const [shareStatus, setShareStatus] = useState<string | null>(null);

  // Generate initial text whenever items or config changes
  useEffect(() => {
    if (items.length > 0) {
      const generated = buildWhatsAppMessage(items, config);
      setMessageText(generated);
    }
  }, [items, config]);

  if (!isOpen || items.length === 0) return null;

  const handleShare = async () => {
    setShareStatus('Preparing share...');
    const result = await shareToWhatsApp(messageText);

    if (result.success) {
      if (result.method === 'web-share') {
        setShareStatus('Opened Android Share Sheet! Select WhatsApp.');
      } else if (result.method === 'whatsapp-url') {
        setShareStatus('Redirected to WhatsApp.');
      } else {
        setShareStatus('Copied to clipboard! Paste into WhatsApp chat.');
      }
    } else {
      setShareStatus(result.error || 'Failed to share');
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(messageText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      alert('Unable to copy to clipboard.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
      <div
        className="w-full max-w-lg bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[94vh] flex flex-col overflow-hidden pb-safe"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-emerald-600 text-white">
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-lg bg-white/20 flex items-center justify-center">
              <MessageSquare className="w-4 h-4 text-white" />
            </div>
            <div>
              <h3 className="font-bold text-base leading-tight">Share on WhatsApp</h3>
              <p className="text-[11px] text-emerald-100">
                {items.length} product{items.length === 1 ? '' : 's'} included
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-1">
            <button
              onClick={() => setShowConfig(!showConfig)}
              className={`p-1.5 rounded-lg text-white hover:bg-white/20 transition ${
                showConfig ? 'bg-white/25' : ''
              }`}
              title="Message options"
            >
              <Settings2 className="w-5 h-5" />
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/20 transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content Container */}
        <div className="p-4 overflow-y-auto space-y-3">
          {/* Privacy Guarantee Banner */}
          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-2.5 flex items-center space-x-2.5 text-xs text-emerald-900">
            <ShieldCheck className="w-5 h-5 text-emerald-600 flex-shrink-0" />
            <div className="flex-1">
              <span className="font-bold">Distributor Privacy Protected:</span> Internal cost and member amounts are strictly hidden from this quotation.
            </div>
          </div>

          {/* Toggleable Settings / Field Options */}
          {showConfig && (
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 space-y-2 text-xs">
              <span className="font-bold text-slate-800 uppercase tracking-wider block mb-2">
                Included Price Fields
              </span>
              <div className="grid grid-cols-2 gap-2">
                <label className="flex items-center space-x-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.includeMrp}
                    onChange={e => setConfig({ ...config, includeMrp: e.target.checked })}
                    className="rounded text-rose-600 focus:ring-rose-500"
                  />
                  <span>Show MRP</span>
                </label>

                <label className="flex items-center space-x-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.includeOfferPrice}
                    onChange={e => setConfig({ ...config, includeOfferPrice: e.target.checked })}
                    className="rounded text-rose-600 focus:ring-rose-500"
                  />
                  <span>Show Offer Price</span>
                </label>

                <label className="flex items-center space-x-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.includeSellingPrice}
                    onChange={e => setConfig({ ...config, includeSellingPrice: e.target.checked })}
                    className="rounded text-rose-600 focus:ring-rose-500"
                  />
                  <span>Show Our Price</span>
                </label>

                <label className="flex items-center space-x-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.includeQuantity}
                    onChange={e => setConfig({ ...config, includeQuantity: e.target.checked })}
                    className="rounded text-rose-600 focus:ring-rose-500"
                  />
                  <span>Show Quantity</span>
                </label>

                <label className="flex items-center space-x-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.includeItemTotal}
                    onChange={e => setConfig({ ...config, includeItemTotal: e.target.checked })}
                    className="rounded text-rose-600 focus:ring-rose-500"
                  />
                  <span>Show Item Subtotal</span>
                </label>

                <label className="flex items-center space-x-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.includeSku}
                    onChange={e => setConfig({ ...config, includeSku: e.target.checked })}
                    className="rounded text-rose-600 focus:ring-rose-500"
                  />
                  <span>Show SKU</span>
                </label>
              </div>

              {/* Advanced Internal Overrides (Strictly warned) */}
              <div className="pt-2 border-t border-slate-200 mt-2">
                <span className="text-[11px] font-bold text-rose-700 block mb-1">
                  Internal Prices (Do not share with regular customers)
                </span>
                <div className="flex items-center space-x-4">
                  <label className="flex items-center space-x-1.5 text-rose-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.includeDistributorAmount}
                      onChange={e => setConfig({ ...config, includeDistributorAmount: e.target.checked })}
                      className="rounded text-rose-600 focus:ring-rose-500"
                    />
                    <span>Include Dist. Cost</span>
                  </label>
                  <label className="flex items-center space-x-1.5 text-rose-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.includeMemberAmount}
                      onChange={e => setConfig({ ...config, includeMemberAmount: e.target.checked })}
                      className="rounded text-rose-600 focus:ring-rose-500"
                    />
                    <span>Include Member Cost</span>
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* Message Preview and Live Editor */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Message Preview (Editable)
              </label>
              <button
                onClick={handleCopy}
                className="flex items-center space-x-1 text-xs text-slate-600 hover:text-slate-900 font-semibold px-2 py-0.5 rounded-md hover:bg-slate-100"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span className="text-emerald-700">Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-slate-500" />
                    <span>Copy Text</span>
                  </>
                )}
              </button>
            </div>

            <textarea
              value={messageText}
              onChange={e => setMessageText(e.target.value)}
              rows={11}
              className="w-full p-3 font-mono text-xs sm:text-sm bg-slate-50 text-slate-900 rounded-xl border border-slate-300 focus:bg-white focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 leading-relaxed resize-none"
              placeholder="Message will appear here..."
            />
            <p className="text-[11px] text-slate-400 mt-1">
              You can tap anywhere in the preview above to edit text, add customer name, or custom notes before sharing.
            </p>
          </div>

          {shareStatus && (
            <div className="p-2.5 rounded-xl bg-slate-100 border border-slate-200 text-xs text-slate-700 font-medium text-center">
              {shareStatus}
            </div>
          )}
        </div>

        {/* Modal Action Footer */}
        <div className="p-4 border-t border-slate-100 bg-slate-50 flex items-center gap-2">
          <button
            onClick={handleCopy}
            className="flex items-center justify-center space-x-1.5 px-4 py-3.5 rounded-xl border border-slate-300 bg-white text-slate-700 font-bold text-xs hover:bg-slate-100 active:scale-95 transition"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4 text-slate-600" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>

          <button
            onClick={handleShare}
            className="flex-1 flex items-center justify-center space-x-2 py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-lg shadow-emerald-600/30 active:scale-98 transition"
          >
            <Share2 className="w-4 h-4" />
            <span>Share on WhatsApp</span>
          </button>
        </div>
      </div>
    </div>
  );
};
