import React, { useState, useEffect } from 'react';
import { ChefHat, ShoppingCart, WifiOff } from 'lucide-react';
import { useSelection } from '../../context/SelectionContext';
import { formatINR } from '../../utils/formatters';

interface HeaderProps {
  onOpenCart: () => void;
  activeTab: string;
  onNavigateHome: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onOpenCart, onNavigateHome }) => {
  const { totalCount, totalAmount } = useSelection();
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return (
    <header className="sticky top-0 z-30 bg-rose-700 text-white shadow-md select-none pt-safe">
      <div className="max-w-lg mx-auto px-4 py-3 flex items-center justify-between">
        {/* Logo and Brand */}
        <button
          onClick={onNavigateHome}
          className="flex items-center space-x-2 text-left active:opacity-80 transition"
        >
          <div className="w-9 h-9 rounded-xl bg-white/10 backdrop-blur-sm border border-white/20 flex items-center justify-center shadow-inner">
            <ChefHat className="w-5 h-5 text-amber-300" />
          </div>
          <div>
            <h1 className="text-base font-bold tracking-tight leading-tight flex items-center gap-1.5">
              Wonderchef
              <span className="text-xs px-1.5 py-0.5 rounded bg-amber-400 text-rose-950 font-black tracking-wider uppercase">
                Assistant
              </span>
            </h1>
            <p className="text-[11px] text-rose-200 font-medium">Distributor Pricing Portal</p>
          </div>
        </button>

        {/* Right Action: Offline status & Cart pill */}
        <div className="flex items-center space-x-2">
          {!isOnline && (
            <div className="flex items-center space-x-1 px-2 py-1 rounded-full bg-black/25 text-amber-200 text-xs font-medium" title="Operating Offline">
              <WifiOff className="w-3.5 h-3.5 text-amber-300" />
              <span className="hidden sm:inline">Offline</span>
            </div>
          )}

          {/* Selected Products Shortcut */}
          <button
            onClick={onOpenCart}
            aria-label="View selected products"
            className={`relative flex items-center space-x-1.5 px-3 py-1.5 rounded-full font-semibold text-xs transition shadow-sm active:scale-95 ${
              totalCount > 0
                ? 'bg-amber-400 text-rose-950 hover:bg-amber-300 shadow-amber-900/30 ring-2 ring-white/30'
                : 'bg-white/10 text-white/90 hover:bg-white/20'
            }`}
          >
            <ShoppingCart className="w-4 h-4" />
            {totalCount > 0 ? (
              <div className="flex items-center space-x-1">
                <span className="font-bold">{totalCount}</span>
                <span className="opacity-60">•</span>
                <span>{formatINR(totalAmount)}</span>
              </div>
            ) : (
              <span className="hidden xs:inline">0 Items</span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
};
