import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Bell,
  BellOff,
  CheckCircle2,
  ChefHat,
  Clock,
  Flame,
  Play,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import type { Order, OrderStatus } from '../types';

function playKitchenChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes = [587.33, 880]; // D5 -> A5 warm chime
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.14);
      gain.gain.setValueAtTime(0.08, now + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 0.36);
    });
  } catch {
    // Ignore browser autoplay restrictions
  }
}

export function KitchenPage() {
  const { user, loading: authLoading } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [loading, setLoading] = useState(true);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;

  const fetchActiveOrders = useCallback(async () => {
    try {
      const res = await apiRequest<{ orders: Order[] }>('/api/orders?status=ACTIVE');
      setOrders(res.orders);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to fetch kitchen orders.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user || !['ADMIN', 'STAFF', 'KITCHEN'].includes(user.role)) {
      setLoading(false);
      return;
    }

    fetchActiveOrders();
    const es = new EventSource('/api/orders/stream');

    const handleNew = () => {
      if (soundRef.current) playKitchenChime();
      fetchActiveOrders();
    };
    const handleUpdate = () => {
      fetchActiveOrders();
    };

    es.addEventListener('order:created', handleNew);
    es.addEventListener('order:updated', handleUpdate);

    return () => {
      es.close();
    };
  }, [user, fetchActiveOrders]);

  const handleTransition = async (orderId: number, status: OrderStatus) => {
    setActionError(null);
    setBusyId(orderId);
    try {
      await apiRequest(`/api/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      await fetchActiveOrders();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to update status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleAdvanceNext = async () => {
    setActionError(null);
    try {
      await apiRequest('/api/orders/kitchen/advance-next', { method: 'POST' });
      await fetchActiveOrders();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Queue advance failed.');
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center bg-charcoal text-cream">
        Loading Kitchen Display...
      </div>
    );
  }

  if (!user || !['ADMIN', 'STAFF', 'KITCHEN'].includes(user.role)) {
    return (
      <div className="min-h-[75vh] flex items-center justify-center bg-cream px-4">
        <div className="max-w-md w-full bg-surface p-8 rounded-3xl border border-borderc text-center space-y-4 shadow-card">
          <ChefHat className="w-10 h-10 text-terracotta mx-auto" />
          <h1 className="font-serif text-2xl text-forest">
            Kitchen Display Access Required
          </h1>
          <p className="text-sm text-muted">
            Sign in with Kitchen, Counter Staff, or Admin credentials to manage incoming
            FIFO orders.
          </p>
          <Link
            to="/login"
            className="inline-flex px-6 py-2.5 rounded-xl bg-forest text-cream text-xs font-semibold hover:bg-terracotta transition"
          >
            Go to Portal Sign In
          </Link>
        </div>
      </div>
    );
  }

  const placed = orders.filter((o) => o.status === 'PLACED');
  const preparing = orders.filter((o) => o.status === 'PREPARING');
  const ready = orders.filter((o) => o.status === 'READY');

  return (
    <div className="min-h-screen bg-charcoal text-cream py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Top KDS Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-cream/15">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-forest text-gold flex items-center justify-center border border-gold/30">
              <ChefHat className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-serif text-2xl sm:text-3xl text-cream">
                  Kitchen Display System (KDS)
                </h1>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-success/20 text-sage text-[11px] font-semibold">
                  <span className="w-1.5 h-1.5 rounded-full bg-sage animate-pulse" />
                  Live FIFO Stream
                </span>
              </div>
              <p className="text-xs text-cream/70">
                Strict FIFO queue processing · {orders.length} active tickets
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleAdvanceNext}
              disabled={orders.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-terracotta text-white text-xs font-semibold hover:bg-gold hover:text-charcoal transition disabled:opacity-40"
            >
              <Play className="w-3.5 h-3.5" />
              Advance Head of FIFO Queue
            </button>

            <button
              type="button"
              onClick={() => setSoundEnabled((s) => !s)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-forest/70 border border-cream/15 text-xs font-semibold hover:border-gold transition"
            >
              {soundEnabled ? (
                <>
                  <Bell className="w-4 h-4 text-gold" /> Sound On
                </>
              ) : (
                <>
                  <BellOff className="w-4 h-4 text-cream/60" /> Muted
                </>
              )}
            </button>

            <button
              type="button"
              onClick={fetchActiveOrders}
              className="p-2.5 rounded-xl bg-forest/70 border border-cream/15 hover:border-gold transition"
              title="Refresh queue"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {actionError && (
          <div className="p-3.5 rounded-xl bg-danger/20 border border-danger text-cream text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-terracotta" />
            <span>{actionError}</span>
          </div>
        )}

        {/* 3-Column Kanban Board */}
        {loading ? (
          <div className="py-16 text-center text-cream/60 text-sm">
            Loading live kitchen queue...
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Column 1: PLACED */}
            <KdsColumn
              title="1. Queued (Placed)"
              count={placed.length}
              accentClass="border-gold/40 bg-forest/35"
              badgeClass="bg-gold/20 text-gold"
              orders={placed}
              nextStatus="PREPARING"
              nextLabel="Start Preparing"
              nextIcon={<Flame className="w-3.5 h-3.5" />}
              canCancel={user.role !== 'KITCHEN'}
              busyId={busyId}
              onTransition={handleTransition}
            />

            {/* Column 2: PREPARING */}
            <KdsColumn
              title="2. In Kitchen (Preparing)"
              count={preparing.length}
              accentClass="border-terracotta/50 bg-forest/45"
              badgeClass="bg-terracotta/25 text-terracotta"
              orders={preparing}
              nextStatus="READY"
              nextLabel="Mark Ready"
              nextIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
              canCancel={user.role !== 'KITCHEN'}
              busyId={busyId}
              onTransition={handleTransition}
            />

            {/* Column 3: READY */}
            <KdsColumn
              title="3. Pickup Pass (Ready)"
              count={ready.length}
              accentClass="border-sage/50 bg-forest/55"
              badgeClass="bg-sage/20 text-sage"
              orders={ready}
              nextStatus="COMPLETED"
              nextLabel="Complete Order"
              nextIcon={<ArrowRight className="w-3.5 h-3.5" />}
              canCancel={user.role !== 'KITCHEN'}
              busyId={busyId}
              onTransition={handleTransition}
            />
          </div>
        )}
      </div>
    </div>
  );
}

interface KdsColumnProps {
  title: string;
  count: number;
  accentClass: string;
  badgeClass: string;
  orders: Order[];
  nextStatus: OrderStatus;
  nextLabel: string;
  nextIcon: React.ReactNode;
  canCancel: boolean;
  busyId: number | null;
  onTransition: (id: number, status: OrderStatus) => void;
}

function KdsColumn({
  title,
  count,
  accentClass,
  badgeClass,
  orders,
  nextStatus,
  nextLabel,
  nextIcon,
  canCancel,
  busyId,
  onTransition,
}: KdsColumnProps) {
  return (
    <div className={`rounded-2xl border p-4 space-y-4 ${accentClass}`}>
      <div className="flex items-center justify-between">
        <h2 className="font-serif text-xl text-cream">{title}</h2>
        <span className={`px-2.5 py-1 rounded-full text-xs font-display font-bold ${badgeClass}`}>
          {count}
        </span>
      </div>

      {orders.length === 0 ? (
        <div className="py-12 text-center text-xs text-cream/45 border border-dashed border-cream/15 rounded-xl">
          No tickets in this stage
        </div>
      ) : (
        <div className="space-y-3.5">
          {orders.map((order, idx) => (
            <div
              key={order.id}
              className="p-4 rounded-xl bg-cream text-charcoal shadow-md space-y-3"
            >
              <div className="flex items-start justify-between gap-2 border-b border-borderc pb-2.5">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-display text-2xl font-extrabold text-forest tabular-nums">
                      #{order.tokenNumber}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-forest/10 text-forest text-[10px] font-bold">
                      FIFO #{idx + 1}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-charcoal mt-0.5">
                    {order.customerName} ·{' '}
                    <span className="text-terracotta">
                      {order.orderType === 'DINE_IN'
                        ? `Table ${order.tableNumber}`
                        : 'Takeaway'}
                    </span>
                  </p>
                </div>

                <span className="inline-flex items-center gap-1 text-[11px] text-muted font-mono">
                  <Clock className="w-3 h-3" />
                  {new Date(order.createdAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>

              <ul className="space-y-1.5 text-sm">
                {order.items.map((line) => (
                  <li key={line.id} className="flex justify-between font-medium">
                    <span>
                      <strong className="font-display text-terracotta mr-1.5">
                        {line.quantity}×
                      </strong>
                      {line.itemName}
                    </span>
                  </li>
                ))}
              </ul>

              {order.notes && (
                <div className="p-2 rounded-lg bg-warning/15 border border-warning/30 text-xs text-charcoal">
                  <strong>Note:</strong> {order.notes}
                </div>
              )}

              <div className="pt-1 flex items-center gap-2">
                <button
                  type="button"
                  disabled={busyId === order.id}
                  onClick={() => onTransition(order.id, nextStatus)}
                  className="flex-1 py-2.5 rounded-lg bg-forest text-cream text-xs font-semibold hover:bg-terracotta transition inline-flex items-center justify-center gap-1.5 disabled:opacity-45"
                >
                  {nextIcon}
                  {nextLabel}
                </button>

                {canCancel && (
                  <button
                    type="button"
                    disabled={busyId === order.id}
                    onClick={() => onTransition(order.id, 'CANCELLED')}
                    title="Cancel & Reverse Stock"
                    className="p-2.5 rounded-lg border border-danger/40 text-danger hover:bg-danger hover:text-white transition"
                  >
                    <XCircle className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
