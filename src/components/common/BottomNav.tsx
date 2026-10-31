import React from 'react';
import { Home, Layers, Tag, Database, ShoppingBag } from 'lucide-react';
import { useSelection } from '../../context/SelectionContext';

interface BottomNavProps {
  activeTab: 'home' | 'catalogue' | 'offers' | 'data';
  setActiveTab: (tab: 'home' | 'catalogue' | 'offers' | 'data') => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({ activeTab, setActiveTab }) => {
  const { totalCount, setIsCartOpen } = useSelection();

  const navItems = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'catalogue', label: 'Catalogue', icon: Layers },
    { id: 'offers', label: 'Offers', icon: Tag },
    { id: 'data', label: 'Data', icon: Database },
  ] as const;

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 select-none pb-safe">
      <div className="max-w-lg mx-auto px-2 flex items-center justify-around h-16">
        {navItems.map(item => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`flex-1 flex flex-col items-center justify-center py-1 transition-colors duration-150 relative ${
                isActive ? 'text-rose-600 font-bold' : 'text-slate-500 hover:text-slate-800 font-medium'
              }`}
            >
              <div className="relative">
                <Icon className={`w-5 h-5 transition-transform ${isActive ? 'scale-110' : ''}`} />
                {item.id === 'offers' && (
                  <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-white" />
                )}
              </div>
              <span className="text-[11px] mt-1 tracking-tight">{item.label}</span>
              {isActive && (
                <span className="absolute bottom-1 w-5 h-1 bg-rose-600 rounded-full" />
              )}
            </button>
          );
        })}

        {/* Floating Cart Quick Launcher if items selected */}
        {totalCount > 0 && (
          <button
            onClick={() => setIsCartOpen(true)}
            aria-label="Open Quote"
            className="flex-1 flex flex-col items-center justify-center py-1 text-amber-700 font-bold relative active:scale-95 transition"
          >
            <div className="relative">
              <ShoppingBag className="w-5 h-5 text-amber-600" />
              <span className="absolute -top-1.5 -right-2 min-w-4 h-4 px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-white">
                {totalCount}
              </span>
            </div>
            <span className="text-[11px] mt-1 text-amber-800">Quote</span>
          </button>
        )}
      </div>
    </nav>
  );
};
