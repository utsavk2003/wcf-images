import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { SelectedItem, ProductWithOffer } from '../types';

interface SelectionContextType {
  selectedItems: SelectedItem[];
  addItem: (product: ProductWithOffer, initialPrice?: number, quantity?: number) => void;
  removeItem: (sku: string) => void;
  updateQuantity: (sku: string, quantity: number) => void;
  updatePrice: (sku: string, price: number) => void;
  clearSelection: () => void;
  isSelected: (sku: string) => boolean;
  getItem: (sku: string) => SelectedItem | undefined;
  totalCount: number;
  totalAmount: number;
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  isShareModalOpen: boolean;
  setIsShareModalOpen: (open: boolean) => void;
}

const SelectionContext = createContext<SelectionContextType | undefined>(undefined);

const STORAGE_KEY = 'wonderchef_selected_items';

export const SelectionProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [selectedItems, setSelectedItems] = useState<SelectedItem[]>(() => {
    try {
      const saved = sessionStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);

  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(selectedItems));
    } catch {
      // Ignore storage errors
    }
  }, [selectedItems]);

  const addItem = (product: ProductWithOffer, initialPrice?: number, quantity: number = 1) => {
    setSelectedItems(prev => {
      const existingIdx = prev.findIndex(i => i.product.sku === product.sku);
      
      // Determine default customer selling price:
      // Priority: passed initialPrice -> active offer price -> MOP -> MRP -> 0
      const defaultPrice = initialPrice ?? (
        product.activeOffer?.offerPrice ??
        product.mop ??
        product.mrp ??
        0
      );

      if (existingIdx >= 0) {
        // Already in selection, increment quantity
        const updated = [...prev];
        updated[existingIdx] = {
          ...updated[existingIdx],
          quantity: updated[existingIdx].quantity + quantity,
          customerSellingPrice: initialPrice !== undefined ? initialPrice : updated[existingIdx].customerSellingPrice,
        };
        return updated;
      }

      return [
        ...prev,
        {
          product,
          quantity: Math.max(1, quantity),
          customerSellingPrice: defaultPrice,
          activeOffer: product.activeOffer,
        },
      ];
    });
  };

  const removeItem = (sku: string) => {
    setSelectedItems(prev => prev.filter(i => i.product.sku !== sku));
  };

  const updateQuantity = (sku: string, quantity: number) => {
    if (quantity <= 0) {
      removeItem(sku);
      return;
    }
    setSelectedItems(prev =>
      prev.map(item =>
        item.product.sku === sku ? { ...item, quantity } : item
      )
    );
  };

  const updatePrice = (sku: string, price: number) => {
    setSelectedItems(prev =>
      prev.map(item =>
        item.product.sku === sku ? { ...item, customerSellingPrice: Math.max(0, price) } : item
      )
    );
  };

  const clearSelection = () => {
    setSelectedItems([]);
  };

  const isSelected = (sku: string) => {
    return selectedItems.some(i => i.product.sku === sku);
  };

  const getItem = (sku: string) => {
    return selectedItems.find(i => i.product.sku === sku);
  };

  const totalCount = selectedItems.reduce((acc, item) => acc + item.quantity, 0);
  const totalAmount = selectedItems.reduce(
    (acc, item) => acc + (item.customerSellingPrice || 0) * (item.quantity || 1),
    0
  );

  return (
    <SelectionContext.Provider
      value={{
        selectedItems,
        addItem,
        removeItem,
        updateQuantity,
        updatePrice,
        clearSelection,
        isSelected,
        getItem,
        totalCount,
        totalAmount,
        isCartOpen,
        setIsCartOpen,
        isShareModalOpen,
        setIsShareModalOpen,
      }}
    >
      {children}
    </SelectionContext.Provider>
  );
};

export function useSelection() {
  const context = useContext(SelectionContext);
  if (!context) {
    throw new Error('useSelection must be used within a SelectionProvider');
  }
  return context;
}
