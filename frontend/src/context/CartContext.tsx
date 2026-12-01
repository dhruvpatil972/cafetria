import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { apiRequest } from '../lib/api';
import type { MenuItem } from '../types';
import { useAuth } from './AuthContext';

export interface CartItem {
  menuItemId: number;
  code: number;
  name: string;
  price: number;
  imageUrl: string;
  categoryName: string;
  availableQuantity: number;
  quantity: number;
}

interface AppliedCoupon {
  code: string;
  description: string;
  discountType: 'PERCENT' | 'FIXED';
  value: number;
  discountAmount: number;
}

interface CartContextValue {
  items: CartItem[];
  isOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  orderType: 'DINE_IN' | 'TAKEAWAY';
  setOrderType: (t: 'DINE_IN' | 'TAKEAWAY') => void;
  tableNumber: string;
  setTableNumber: (n: string) => void;
  coupon: AppliedCoupon | null;
  couponError: string | null;
  applyCoupon: (code: string) => Promise<boolean>;
  removeCoupon: () => void;
  addItem: (item: MenuItem, qty?: number) => { ok: boolean; error?: string };
  updateQuantity: (menuItemId: number, nextQty: number) => { ok: boolean; error?: string };
  removeItem: (menuItemId: number) => void;
  clearCart: () => void;
  syncMenuLimits: (latestMenu: MenuItem[]) => void;
  itemCount: number;
  subtotal: number;
  discountAmount: number;
  taxRate: number;
  taxAmount: number;
  grandTotal: number;
}

const CartContext = createContext<CartContextValue | null>(null);
const CART_STORAGE_KEY = 'campus_table_cart_v1';

export function CartProvider({ children }: { children: React.ReactNode }) {
  const { config } = useAuth();
  const [items, setItems] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as CartItem[]) : [];
    } catch {
      return [];
    }
  });
  const [isOpen, setIsOpen] = useState(false);
  const [orderType, setOrderType] = useState<'DINE_IN' | 'TAKEAWAY'>('DINE_IN');
  const [tableNumber, setTableNumber] = useState('4');
  const [coupon, setCoupon] = useState<AppliedCoupon | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage quota errors
    }
  }, [items]);

  const subtotal = useMemo(
    () =>
      Number(
        items.reduce((sum, item) => sum + item.price * item.quantity, 0).toFixed(2),
      ),
    [items],
  );

  const discountAmount = useMemo(() => {
    if (!coupon) return 0;
    if (coupon.discountType === 'PERCENT') {
      return Number(((subtotal * coupon.value) / 100).toFixed(2));
    }
    return Number(Math.min(subtotal, coupon.value).toFixed(2));
  }, [coupon, subtotal]);

  const taxRate = config.sampleTaxRate;
  const taxableAmount = Math.max(0, Number((subtotal - discountAmount).toFixed(2)));
  const taxAmount = Number(((taxableAmount * taxRate) / 100).toFixed(2));
  const grandTotal = Number((taxableAmount + taxAmount).toFixed(2));
  const itemCount = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items],
  );

  const addItem = useCallback(
    (menuItem: MenuItem, qty = 1): { ok: boolean; error?: string } => {
      if (!menuItem.isOrderable || menuItem.availableQuantity <= 0) {
        return { ok: false, error: `${menuItem.name} is currently out of stock.` };
      }

      let status: { ok: boolean; error?: string } = { ok: true };
      setItems((prev) => {
        const existing = prev.find((i) => i.menuItemId === menuItem.id);
        const currentQty = existing ? existing.quantity : 0;
        if (currentQty + qty > menuItem.availableQuantity) {
          status = {
            ok: false,
            error: `Only ${menuItem.availableQuantity} servings of ${menuItem.name} are available.`,
          };
          return prev;
        }
        if (existing) {
          return prev.map((i) =>
            i.menuItemId === menuItem.id
              ? {
                  ...i,
                  quantity: i.quantity + qty,
                  availableQuantity: menuItem.availableQuantity,
                  price: menuItem.price,
                }
              : i,
          );
        }
        return [
          ...prev,
          {
            menuItemId: menuItem.id,
            code: menuItem.code,
            name: menuItem.name,
            price: menuItem.price,
            imageUrl: menuItem.imageUrl,
            categoryName: menuItem.category.name,
            availableQuantity: menuItem.availableQuantity,
            quantity: qty,
          },
        ];
      });
      return status;
    },
    [],
  );

  const updateQuantity = useCallback(
    (menuItemId: number, nextQty: number): { ok: boolean; error?: string } => {
      if (nextQty <= 0) {
        setItems((prev) => prev.filter((i) => i.menuItemId !== menuItemId));
        return { ok: true };
      }

      let status: { ok: boolean; error?: string } = { ok: true };
      setItems((prev) =>
        prev.map((i) => {
          if (i.menuItemId !== menuItemId) return i;
          if (nextQty > i.availableQuantity) {
            status = {
              ok: false,
              error: `Maximum ${i.availableQuantity} servings available for ${i.name}.`,
            };
            return i;
          }
          return { ...i, quantity: nextQty };
        }),
      );
      return status;
    },
    [],
  );

  const removeItem = useCallback((menuItemId: number) => {
    setItems((prev) => prev.filter((i) => i.menuItemId !== menuItemId));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
    setCoupon(null);
    setCouponError(null);
  }, []);

  const syncMenuLimits = useCallback((latestMenu: MenuItem[]) => {
    const map = new Map(latestMenu.map((m) => [m.id, m]));
    setItems((prev) =>
      prev
        .map((c) => {
          const fresh = map.get(c.menuItemId);
          if (!fresh || !fresh.isOrderable || fresh.availableQuantity <= 0) {
            return null;
          }
          return {
            ...c,
            price: fresh.price,
            availableQuantity: fresh.availableQuantity,
            quantity: Math.min(c.quantity, fresh.availableQuantity),
          };
        })
        .filter((x): x is CartItem => x !== null),
    );
  }, []);

  const applyCoupon = useCallback(
    async (rawCode: string): Promise<boolean> => {
      setCouponError(null);
      try {
        const res = await apiRequest<{
          valid: boolean;
          coupon: {
            code: string;
            description: string;
            discountType: 'PERCENT' | 'FIXED';
            value: number;
          };
          discountAmount: number;
        }>('/api/orders/validate-coupon', {
          method: 'POST',
          body: JSON.stringify({ code: rawCode.trim(), subtotal }),
        });
        setCoupon({
          ...res.coupon,
          discountAmount: res.discountAmount,
        });
        return true;
      } catch (err) {
        setCoupon(null);
        setCouponError(err instanceof Error ? err.message : 'Invalid coupon code.');
        return false;
      }
    },
    [subtotal],
  );

  const removeCoupon = useCallback(() => {
    setCoupon(null);
    setCouponError(null);
  }, []);

  return (
    <CartContext.Provider
      value={{
        items,
        isOpen,
        openCart: () => setIsOpen(true),
        closeCart: () => setIsOpen(false),
        orderType,
        setOrderType,
        tableNumber,
        setTableNumber,
        coupon,
        couponError,
        applyCoupon,
        removeCoupon,
        addItem,
        updateQuantity,
        removeItem,
        clearCart,
        syncMenuLimits,
        itemCount,
        subtotal,
        discountAmount,
        taxRate,
        taxAmount,
        grandTotal,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used inside CartProvider');
  }
  return ctx;
}
