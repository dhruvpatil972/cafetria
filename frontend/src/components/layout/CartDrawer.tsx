import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  CheckCircle2,
  Minus,
  Plus,
  ShoppingBag,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { BRAND_CONFIG } from '../../config/brand';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { apiRequest } from '../../lib/api';
import type { Order } from '../../types';
import { FoodImage } from '../ui/FoodImage';

export function CartDrawer() {
  const {
    items,
    isOpen,
    closeCart,
    orderType,
    setOrderType,
    tableNumber,
    setTableNumber,
    coupon,
    couponError,
    applyCoupon,
    removeCoupon,
    updateQuantity,
    removeItem,
    clearCart,
    subtotal,
    discountAmount,
    taxRate,
    taxAmount,
    grandTotal,
  } = useCart();
  const { user, config } = useAuth();
  const navigate = useNavigate();

  const [customerName, setCustomerName] = useState(user?.name.split('(')[0].trim() ?? '');
  const [customerPhone, setCustomerPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'COUNTER_UPI' | 'CARD' | 'CASH'>(
    'COUNTER_UPI',
  );
  const [couponInput, setCouponInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (items.length === 0) {
      setError('Your cart is empty.');
      return;
    }

    const finalName = customerName.trim() || user?.name.split('(')[0].trim() || '';
    if (finalName.length < 2) {
      setError('Please enter your name for the order token.');
      return;
    }

    const parsedTable = orderType === 'DINE_IN' ? Number(tableNumber) : null;
    if (orderType === 'DINE_IN' && (!Number.isInteger(parsedTable) || (parsedTable ?? 0) < 1)) {
      setError('Please enter a valid table number (1–200) for dine-in service.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiRequest<{ order: Order }>('/api/orders', {
        method: 'POST',
        body: JSON.stringify({
          customerName: finalName,
          customerPhone: customerPhone.trim() || undefined,
          orderType,
          tableNumber: parsedTable,
          notes: notes.trim() || undefined,
          couponCode: coupon?.code,
          paymentMethod,
          items: items.map((i) => ({
            menuItemId: i.menuItemId,
            quantity: i.quantity,
          })),
        }),
      });
      clearCart();
      closeCart();
      navigate(`/track/${res.order.tokenNumber}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to place order.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeCart}
            className="fixed inset-0 z-[80] bg-charcoal/50 backdrop-blur-sm no-print"
          />

          {/* Slide-over Panel */}
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 280 }}
            className="fixed top-0 right-0 bottom-0 z-[90] w-full max-w-md bg-surface border-l border-borderc shadow-2xl flex flex-col no-print"
          >
            {/* Header */}
            <div className="px-6 py-4 border-b border-borderc flex items-center justify-between bg-cream/60">
              <div className="flex items-center gap-2.5">
                <ShoppingBag className="w-5 h-5 text-forest" />
                <div>
                  <h2 className="font-serif text-xl text-forest">Your Tray</h2>
                  <p className="text-xs text-muted">
                    Freshly cooked to order · {config.brandName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeCart}
                aria-label="Close Cart"
                className="p-2 rounded-lg hover:bg-cream text-muted hover:text-charcoal transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-6 py-4 space-y-5">
              {items.length === 0 ? (
                <div className="py-16 text-center space-y-3">
                  <div className="w-14 h-14 mx-auto rounded-full bg-cream border border-borderc flex items-center justify-center text-muted">
                    <ShoppingBag className="w-6 h-6" />
                  </div>
                  <p className="font-serif text-lg text-forest">Your tray is empty</p>
                  <p className="text-sm text-muted max-w-xs mx-auto">
                    Browse today&apos;s specials or explore our categories to add freshly prepared meals.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      closeCart();
                      navigate('/menu');
                    }}
                    className="mt-2 inline-flex px-5 py-2.5 rounded-lg bg-forest text-cream text-xs font-semibold hover:bg-terracotta transition"
                  >
                    Browse Menu
                  </button>
                </div>
              ) : (
                <>
                  {/* Line Items */}
                  <div className="space-y-3">
                    {items.map((item) => (
                      <div
                        key={item.menuItemId}
                        className="flex gap-3 p-3 rounded-xl bg-cream/60 border border-borderc"
                      >
                        <FoodImage
                          src={item.imageUrl}
                          alt={item.name}
                          className="w-16 h-16 rounded-lg shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex justify-between items-start gap-2">
                            <h3 className="font-semibold text-sm text-charcoal truncate">
                              {item.name}
                            </h3>
                            <button
                              type="button"
                              onClick={() => removeItem(item.menuItemId)}
                              aria-label={`Remove ${item.name}`}
                              className="text-muted hover:text-danger transition"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                          <p className="text-xs text-muted">
                            {BRAND_CONFIG.currencySymbol}
                            {item.price.toFixed(2)} · Max {item.availableQuantity} left
                          </p>
                          <div className="mt-2 flex items-center justify-between">
                            <div className="inline-flex items-center border border-borderc rounded-lg bg-surface">
                              <button
                                type="button"
                                onClick={() =>
                                  updateQuantity(item.menuItemId, item.quantity - 1)
                                }
                                className="p-1.5 text-charcoal hover:text-terracotta"
                                aria-label="Decrease quantity"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="px-2.5 text-xs font-display font-bold tabular-nums">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  const res = updateQuantity(
                                    item.menuItemId,
                                    item.quantity + 1,
                                  );
                                  if (!res.ok && res.error) setError(res.error);
                                }}
                                disabled={item.quantity >= item.availableQuantity}
                                className="p-1.5 text-charcoal hover:text-terracotta disabled:opacity-35"
                                aria-label="Increase quantity"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <span className="font-display font-bold text-sm text-forest tabular-nums">
                              {BRAND_CONFIG.currencySymbol}
                              {(item.price * item.quantity).toFixed(2)}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Promo Coupon */}
                  <div className="p-3.5 rounded-xl bg-cream/40 border border-borderc space-y-2">
                    <div className="flex items-center justify-between text-xs font-medium text-charcoal">
                      <span className="flex items-center gap-1.5">
                        <Tag className="w-3.5 h-3.5 text-terracotta" />
                        Promo Code
                      </span>
                      <span className="text-[11px] text-muted">
                        Try: CAMPUS10 or WELCOME25
                      </span>
                    </div>
                    {coupon ? (
                      <div className="flex items-center justify-between bg-success/10 border border-success/30 text-success px-3 py-2 rounded-lg text-xs">
                        <span className="flex items-center gap-1.5 font-semibold">
                          <CheckCircle2 className="w-4 h-4" />
                          {coupon.code} applied (-{BRAND_CONFIG.currencySymbol}
                          {discountAmount.toFixed(2)})
                        </span>
                        <button
                          type="button"
                          onClick={removeCoupon}
                          className="underline font-medium"
                        >
                          Remove
                        </button>
                      </div>
                    ) : (
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={couponInput}
                          onChange={(e) => setCouponInput(e.target.value)}
                          placeholder="Enter coupon code"
                          className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-borderc bg-surface focus:outline-none focus:border-forest"
                        />
                        <button
                          type="button"
                          onClick={() => applyCoupon(couponInput)}
                          disabled={!couponInput.trim()}
                          className="px-3 py-1.5 rounded-lg bg-charcoal text-cream text-xs font-semibold hover:bg-forest disabled:opacity-40 transition"
                        >
                          Apply
                        </button>
                      </div>
                    )}
                    {couponError && (
                      <p className="text-xs text-danger">{couponError}</p>
                    )}
                  </div>

                  {/* Checkout Form */}
                  <form id="checkout-form" onSubmit={handleCheckout} className="space-y-3">
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setOrderType('DINE_IN')}
                        className={`py-2 rounded-lg text-xs font-semibold border transition ${
                          orderType === 'DINE_IN'
                            ? 'bg-forest text-cream border-forest'
                            : 'bg-surface text-charcoal border-borderc'
                        }`}
                      >
                        Dine-In
                      </button>
                      <button
                        type="button"
                        onClick={() => setOrderType('TAKEAWAY')}
                        className={`py-2 rounded-lg text-xs font-semibold border transition ${
                          orderType === 'TAKEAWAY'
                            ? 'bg-forest text-cream border-forest'
                            : 'bg-surface text-charcoal border-borderc'
                        }`}
                      >
                        Takeaway
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-semibold uppercase tracking-wider text-muted mb-1">
                          Your Name *
                        </label>
                        <input
                          type="text"
                          required
                          value={customerName}
                          onChange={(e) => setCustomerName(e.target.value)}
                          placeholder="e.g. Aarav Mehta"
                          className="w-full px-3 py-2 text-sm rounded-lg border border-borderc bg-surface focus:outline-none focus:border-forest"
                        />
                      </div>

                      {orderType === 'DINE_IN' ? (
                        <div>
                          <label className="block text-[11px] font-semibold uppercase tracking-wider text-muted mb-1">
                            Table Number *
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={200}
                            required
                            value={tableNumber}
                            onChange={(e) => setTableNumber(e.target.value)}
                            className="w-full px-3 py-2 text-sm rounded-lg border border-borderc bg-surface focus:outline-none focus:border-forest"
                          />
                        </div>
                      ) : (
                        <div>
                          <label className="block text-[11px] font-semibold uppercase tracking-wider text-muted mb-1">
                            Phone (Optional)
                          </label>
                          <input
                            type="tel"
                            value={customerPhone}
                            onChange={(e) => setCustomerPhone(e.target.value)}
                            placeholder="10-digit mobile"
                            className="w-full px-3 py-2 text-sm rounded-lg border border-borderc bg-surface focus:outline-none focus:border-forest"
                          />
                        </div>
                      )}
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold uppercase tracking-wider text-muted mb-1">
                        Kitchen Notes (Optional)
                      </label>
                      <input
                        type="text"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Less spicy, extra chutney, no onions..."
                        className="w-full px-3 py-2 text-sm rounded-lg border border-borderc bg-surface focus:outline-none focus:border-forest"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold uppercase tracking-wider text-muted mb-1">
                        Payment Method
                      </label>
                      <select
                        value={paymentMethod}
                        onChange={(e) =>
                          setPaymentMethod(
                            e.target.value as 'COUNTER_UPI' | 'CARD' | 'CASH',
                          )
                        }
                        className="w-full px-3 py-2 text-sm rounded-lg border border-borderc bg-surface focus:outline-none focus:border-forest"
                      >
                        <option value="COUNTER_UPI">Campus UPI Scan</option>
                        <option value="CARD">Debit / Campus Card</option>
                        <option value="CASH">Pay at Counter (Cash)</option>
                      </select>
                    </div>

                    {error && (
                      <div className="p-3 rounded-lg bg-danger/10 border border-danger/30 text-danger text-xs flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{error}</span>
                      </div>
                    )}
                  </form>
                </>
              )}
            </div>

            {/* Footer Totals & Submit */}
            {items.length > 0 && (
              <div className="p-6 border-t border-borderc bg-cream/70 space-y-3">
                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between text-muted">
                    <span>Item Subtotal</span>
                    <span className="font-display tabular-nums">
                      {BRAND_CONFIG.currencySymbol}
                      {subtotal.toFixed(2)}
                    </span>
                  </div>
                  {discountAmount > 0 && (
                    <div className="flex justify-between text-success font-medium">
                      <span>Discount ({coupon?.code})</span>
                      <span className="font-display tabular-nums">
                        -{BRAND_CONFIG.currencySymbol}
                        {discountAmount.toFixed(2)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between text-muted">
                    <span>Sample Tax ({taxRate.toFixed(1)}% demo rate)</span>
                    <span className="font-display tabular-nums">
                      {BRAND_CONFIG.currencySymbol}
                      {taxAmount.toFixed(2)}
                    </span>
                  </div>
                  <div className="flex justify-between text-base font-bold text-forest pt-2 border-t border-borderc">
                    <span>Grand Total</span>
                    <span className="font-display tabular-nums">
                      {BRAND_CONFIG.currencySymbol}
                      {grandTotal.toFixed(2)}
                    </span>
                  </div>
                </div>

                <button
                  type="submit"
                  form="checkout-form"
                  disabled={submitting}
                  className="w-full py-3 rounded-xl bg-terracotta text-white font-semibold text-sm hover:bg-forest transition-colors disabled:opacity-50 shadow-sm"
                >
                  {submitting
                    ? 'Confirming Order & Reserving Stock...'
                    : `Place Order · ${BRAND_CONFIG.currencySymbol}${grandTotal.toFixed(2)}`}
                </button>
                <p className="text-[10px] text-center text-muted">
                  {config.taxDisclaimer}
                </p>
              </div>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
