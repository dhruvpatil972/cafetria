import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  ChefHat,
  Clock,
  Printer,
  Search,
  Star,
  XCircle,
} from 'lucide-react';
import { BRAND_CONFIG } from '../config/brand';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import type { Order, OrderStatus } from '../types';

const STEPS: Array<{ key: OrderStatus; label: string; sub: string }> = [
  { key: 'PLACED', label: 'Placed', sub: 'Token confirmed in FIFO queue' },
  { key: 'PREPARING', label: 'Preparing', sub: 'Kitchen is cooking your order' },
  { key: 'READY', label: 'Ready', sub: 'Ready for pickup at counter' },
  { key: 'COMPLETED', label: 'Completed', sub: 'Collected & billed' },
];

export function TrackOrderPage() {
  const { tokenNumber: paramToken } = useParams();
  const navigate = useNavigate();
  const { config } = useAuth();

  const [tokenInput, setTokenInput] = useState(paramToken ?? '5006');
  const [order, setOrder] = useState<Order | null>(null);
  const [queuePosition, setQueuePosition] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Feedback form state
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [fbSubmitting, setFbSubmitting] = useState(false);
  const [fbError, setFbError] = useState<string | null>(null);

  const loadOrder = useCallback(async (tok: string) => {
    const clean = tok.trim();
    if (!clean) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{
        order: Order;
        queuePosition: number | null;
      }>(`/api/orders/track/${encodeURIComponent(clean)}`);
      setOrder(res.order);
      setQueuePosition(res.queuePosition);
    } catch (err) {
      setOrder(null);
      setQueuePosition(null);
      setError(err instanceof Error ? err.message : 'Unable to find order token.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (paramToken) {
      setTokenInput(paramToken);
      loadOrder(paramToken);
    } else {
      loadOrder('5006');
    }
  }, [paramToken, loadOrder]);

  // Real-time Server-Sent Events subscription
  useEffect(() => {
    if (!order) return;
    const es = new EventSource('/api/orders/stream');
    const onUpdate = (e: MessageEvent) => {
      try {
        const updated = JSON.parse(e.data) as Order;
        if (updated.tokenNumber === order.tokenNumber) {
          loadOrder(String(order.tokenNumber));
        }
      } catch {
        // Ignore parse error
      }
    };
    es.addEventListener('order:updated', onUpdate);
    return () => {
      es.close();
    };
  }, [order?.tokenNumber, loadOrder]);

  const handleLookup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tokenInput.trim()) return;
    navigate(`/track/${tokenInput.trim()}`);
  };

  const handleSubmitFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!order) return;
    setFbSubmitting(true);
    setFbError(null);
    try {
      await apiRequest('/api/feedback', {
        method: 'POST',
        body: JSON.stringify({
          tokenNumber: order.tokenNumber,
          rating,
          comment: comment.trim() || undefined,
        }),
      });
      await loadOrder(String(order.tokenNumber));
    } catch (err) {
      setFbError(err instanceof Error ? err.message : 'Could not save feedback.');
    } finally {
      setFbSubmitting(false);
    }
  };

  const currentStepIndex = order
    ? STEPS.findIndex((s) => s.key === order.status)
    : -1;

  return (
    <div className="bg-cream min-h-screen py-12 paper-grain">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Token Search Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 no-print">
          <div>
            <p className="text-xs uppercase tracking-[0.22em] text-terracotta font-semibold mb-1.5">
              Live Order Tracking
            </p>
            <h1 className="font-serif text-3xl sm:text-4xl text-forest">
              Track Your Token &amp; Receipt
            </h1>
          </div>

          <form onSubmit={handleLookup} className="flex gap-2">
            <div className="relative">
              <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="number"
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                placeholder="Token e.g. 5006"
                className="pl-9 pr-3 py-2.5 text-sm rounded-xl border border-borderc bg-surface w-44 focus:outline-none focus:border-forest"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2.5 rounded-xl bg-forest text-cream text-xs font-semibold hover:bg-terracotta transition"
            >
              Track
            </button>
          </form>
        </div>

        {loading && (
          <div className="p-8 rounded-2xl bg-surface border border-borderc text-center text-sm text-muted">
            Fetching live status for Token #{tokenInput}...
          </div>
        )}

        {error && (
          <div className="p-5 rounded-2xl bg-danger/10 border border-danger/30 text-danger text-sm flex items-center gap-3">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {order && (
          <>
            {/* Live Progress Card */}
            <div className="bg-surface rounded-3xl border border-borderc p-6 sm:p-8 shadow-card space-y-6 no-print">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-borderc pb-5">
                <div>
                  <span className="text-xs uppercase tracking-widest text-muted font-semibold">
                    Order Token
                  </span>
                  <div className="flex items-center gap-3 mt-1">
                    <h2 className="font-display text-4xl font-extrabold text-forest tabular-nums">
                      #{order.tokenNumber}
                    </h2>
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
                        order.status === 'CANCELLED'
                          ? 'bg-danger/15 text-danger'
                          : order.status === 'COMPLETED'
                            ? 'bg-success/15 text-success'
                            : order.status === 'READY'
                              ? 'bg-terracotta text-white'
                              : 'bg-gold/25 text-charcoal'
                      }`}
                    >
                      {order.status}
                    </span>
                  </div>
                  <p className="text-xs text-muted mt-1">
                    {order.customerName} ·{' '}
                    {order.orderType === 'DINE_IN'
                      ? `Dine-In (Table ${order.tableNumber})`
                      : 'Takeaway'}
                    {queuePosition !== null &&
                      ` · FIFO Queue Position #${queuePosition}`}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-borderc bg-cream text-forest text-xs font-semibold hover:border-forest transition"
                >
                  <Printer className="w-4 h-4 text-terracotta" />
                  Print / Save PDF Receipt
                </button>
              </div>

              {order.status === 'CANCELLED' ? (
                <div className="p-4 rounded-2xl bg-danger/10 border border-danger/25 flex items-center gap-3 text-danger text-sm">
                  <XCircle className="w-5 h-5 shrink-0" />
                  <div>
                    <p className="font-semibold">This order was cancelled.</p>
                    <p className="text-xs opacity-90">
                      Reserved ingredient stock has been automatically restored and payment status marked {order.paymentStatus}.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                  {STEPS.map((step, idx) => {
                    const reached = currentStepIndex >= idx;
                    const active = currentStepIndex === idx;
                    return (
                      <div
                        key={step.key}
                        className={`p-4 rounded-2xl border transition ${
                          active
                            ? 'bg-forest text-cream border-forest shadow-md'
                            : reached
                              ? 'bg-success/10 border-success/30 text-forest'
                              : 'bg-cream/60 border-borderc text-muted'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-2">
                          <span className="font-display text-xs font-bold">
                            0{idx + 1}
                          </span>
                          {reached ? (
                            <CheckCircle2 className="w-4 h-4 text-gold" />
                          ) : (
                            <Clock className="w-4 h-4 opacity-50" />
                          )}
                        </div>
                        <p className="font-serif text-lg">{step.label}</p>
                        <p className="text-[11px] opacity-80 mt-0.5">{step.sub}</p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Print-Friendly Itemized Receipt */}
            <div className="bg-surface rounded-3xl border border-borderc p-6 sm:p-8 shadow-card print-receipt space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-dashed border-borderc pb-4">
                <div>
                  <h3 className="font-serif text-2xl text-forest">
                    {config.brandName}
                  </h3>
                  <p className="text-xs text-muted">{BRAND_CONFIG.location}</p>
                </div>
                <div className="text-left sm:text-right text-xs text-muted space-y-0.5">
                  <p>
                    Receipt Token:{' '}
                    <strong className="text-forest font-mono">
                      #{order.tokenNumber}
                    </strong>
                  </p>
                  <p>{new Date(order.createdAt).toLocaleString()}</p>
                  <p>
                    Payment: {order.paymentMethod} ({order.paymentStatus})
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-cream/60 p-3.5 rounded-xl border border-borderc">
                <div>
                  <span className="text-muted block">Customer</span>
                  <strong className="text-charcoal">{order.customerName}</strong>
                </div>
                <div>
                  <span className="text-muted block">Service Type</span>
                  <strong className="text-charcoal">
                    {order.orderType === 'DINE_IN'
                      ? `Dine-In · Table ${order.tableNumber}`
                      : 'Takeaway'}
                  </strong>
                </div>
                <div>
                  <span className="text-muted block">Reference</span>
                  <strong className="font-mono text-charcoal">
                    {order.payment?.referenceCode ?? `CT-${order.tokenNumber}`}
                  </strong>
                </div>
                <div>
                  <span className="text-muted block">Status</span>
                  <strong className="text-forest">{order.status}</strong>
                </div>
              </div>

              {order.notes && (
                <p className="text-xs text-muted italic">
                  Kitchen Note: &ldquo;{order.notes}&rdquo;
                </p>
              )}

              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-borderc text-left text-xs uppercase tracking-wider text-muted">
                    <th className="py-2">Item</th>
                    <th className="py-2 text-center">Qty</th>
                    <th className="py-2 text-right">Unit Price</th>
                    <th className="py-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-borderc/60">
                  {order.items.map((line) => (
                    <tr key={line.id}>
                      <td className="py-2.5 font-medium text-charcoal">
                        {line.itemName}
                      </td>
                      <td className="py-2.5 text-center font-display tabular-nums">
                        {line.quantity}
                      </td>
                      <td className="py-2.5 text-right font-display tabular-nums text-muted">
                        {BRAND_CONFIG.currencySymbol}
                        {line.unitPrice.toFixed(2)}
                      </td>
                      <td className="py-2.5 text-right font-display font-semibold tabular-nums text-charcoal">
                        {BRAND_CONFIG.currencySymbol}
                        {line.lineTotal.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="border-t border-dashed border-borderc pt-4 space-y-1.5 text-xs max-w-xs ml-auto">
                <div className="flex justify-between text-muted">
                  <span>Subtotal</span>
                  <span className="font-display tabular-nums">
                    {BRAND_CONFIG.currencySymbol}
                    {order.subtotal.toFixed(2)}
                  </span>
                </div>
                {order.discountAmount > 0 && (
                  <div className="flex justify-between text-success font-medium">
                    <span>Discount ({order.couponCode})</span>
                    <span className="font-display tabular-nums">
                      -{BRAND_CONFIG.currencySymbol}
                      {order.discountAmount.toFixed(2)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between text-muted">
                  <span>Sample Tax ({order.taxRate.toFixed(1)}%)</span>
                  <span className="font-display tabular-nums">
                    {BRAND_CONFIG.currencySymbol}
                    {order.taxAmount.toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between text-base font-bold text-forest pt-2 border-t border-borderc">
                  <span>Grand Total</span>
                  <span className="font-display tabular-nums">
                    {BRAND_CONFIG.currencySymbol}
                    {order.grandTotal.toFixed(2)}
                  </span>
                </div>
              </div>

              <p className="text-[10px] text-center text-muted pt-2 border-t border-borderc/60">
                {config.taxDisclaimer}
              </p>
            </div>

            {/* Post-Completion Customer Feedback Box */}
            {order.status === 'COMPLETED' && (
              <div className="bg-surface rounded-3xl border border-borderc p-6 sm:p-8 shadow-card no-print">
                {order.feedback ? (
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="w-5 h-5 text-success shrink-0 mt-0.5" />
                    <div>
                      <h3 className="font-serif text-xl text-forest">
                        Thank You for Your Feedback!
                      </h3>
                      <div className="flex items-center gap-1 my-1.5">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star
                            key={s}
                            className={`w-4 h-4 ${
                              s <= order.feedback!.rating
                                ? 'fill-gold text-gold'
                                : 'text-borderc'
                            }`}
                          />
                        ))}
                      </div>
                      {order.feedback.comment && (
                        <p className="text-sm text-muted italic">
                          &ldquo;{order.feedback.comment}&rdquo;
                        </p>
                      )}
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleSubmitFeedback} className="space-y-4">
                    <div className="flex items-center gap-2">
                      <ChefHat className="w-5 h-5 text-terracotta" />
                      <h3 className="font-serif text-2xl text-forest">
                        How Was Your Meal?
                      </h3>
                    </div>
                    <p className="text-xs text-muted">
                      Share your experience for Order #{order.tokenNumber}. Ratings help
                      our campus kitchen improve daily.
                    </p>

                    <div className="flex items-center gap-2">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setRating(star)}
                          aria-label={`Rate ${star} stars`}
                          className="p-1.5 rounded-lg hover:bg-cream transition"
                        >
                          <Star
                            className={`w-7 h-7 transition ${
                              star <= rating
                                ? 'fill-gold text-gold scale-105'
                                : 'text-borderc'
                            }`}
                          />
                        </button>
                      ))}
                      <span className="text-xs font-semibold text-forest ml-2">
                        {rating} / 5
                      </span>
                    </div>

                    <textarea
                      rows={2}
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      placeholder="Optional note on taste, portion, or speed..."
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-borderc bg-cream/40 focus:outline-none focus:border-forest"
                    />

                    {fbError && <p className="text-xs text-danger">{fbError}</p>}

                    <button
                      type="submit"
                      disabled={fbSubmitting}
                      className="px-6 py-2.5 rounded-xl bg-forest text-cream text-xs font-semibold hover:bg-terracotta transition disabled:opacity-50"
                    >
                      {fbSubmitting ? 'Submitting...' : 'Submit Feedback'}
                    </button>
                  </form>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
