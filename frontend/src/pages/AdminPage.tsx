import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  BarChart3,
  Boxes,
  Cpu,
  LayoutDashboard,
  MessageSquare,
  Plus,
  Receipt,
  RefreshCw,
  Settings,
  Star,
  Trash2,
  Users,
  Utensils,
} from 'lucide-react';
import { BRAND_CONFIG } from '../config/brand';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import type {
  Category,
  FeedbackRecord,
  Ingredient,
  InventoryMovement,
  MenuItem,
  Order,
  User,
  UserRole,
} from '../types';

type AdminTab =
  | 'overview'
  | 'menu'
  | 'orders'
  | 'inventory'
  | 'feedback'
  | 'staff'
  | 'dsa';

interface AnalyticsPayload {
  kpis: {
    todayRevenue: number;
    totalRevenue: number;
    totalTax: number;
    totalOrders: number;
    pendingOrders: number;
    completedOrders: number;
    cancelledOrders: number;
    averageOrderValue: number;
    lowStockCount: number;
    averageRating: number;
    feedbackCount: number;
  };
  charts: {
    dailySeries: Array<{ label: string; date: string; revenue: number; orders: number }>;
    weeklySeries: Array<{ label: string; revenue: number; orders: number }>;
    monthlySeries: Array<{ label: string; revenue: number; orders: number }>;
    categorySales: Array<{ category: string; revenue: number; units: number }>;
    statusDistribution: Array<{ status: string; count: number }>;
    popularItems: Array<{
      id: number;
      code: number;
      name: string;
      category: string;
      soldCount: number;
      revenue: number;
    }>;
  };
  dsaTelemetry: {
    circularQueue: {
      front: number;
      rear: number;
      count: number;
      capacity: number;
      slots: Array<{
        slotIndex: number;
        occupied: boolean;
        isFront: boolean;
        isRear: boolean;
        item: { tokenNumber: number; customerName: string; status: string } | null;
      }>;
    };
    linkedListHistory: {
      size: number;
      hasHead: boolean;
      hasTail: boolean;
      nodes: Array<{
        position: number;
        hasNext: boolean;
        data: { tokenNumber: number; customerName: string; grandTotal: number };
      }>;
    };
    mergeSortComparisons: number;
    complexityDocs: Array<{
      name: string;
      module: string;
      purpose: string;
      operations: string;
      spaceComplexity: string;
    }>;
  };
}

const AVAILABLE_IMAGES = [
  '/images/veg-burger.jpg',
  '/images/paneer-wrap.jpg',
  '/images/masala-dosa.jpg',
  '/images/herb-fries.jpg',
  '/images/cold-coffee.jpg',
  '/images/open-kitchen-craft.jpg',
  '/images/grilled-cheese.jpg',
  '/images/masala-chai-combo.jpg',
  '/images/dark-chocolate-tart.jpg',
  '/images/tiramisu-cup.jpg',
  '/images/campus-combo.jpg',
];

export function AdminPage() {
  const { user, loading: authLoading, config, refreshConfig } = useAuth();
  const [tab, setTab] = useState<AdminTab>('overview');
  const [chartWindow, setChartWindow] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [analytics, setAnalytics] = useState<AnalyticsPayload | null>(null);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [orderFilter, setOrderFilter] = useState('ALL');
  const [orderSearch, setOrderSearch] = useState('');
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [movements, setMovements] = useState<InventoryMovement[]>([]);
  const [feedback, setFeedback] = useState<FeedbackRecord[]>([]);
  const [staffUsers, setStaffUsers] = useState<User[]>([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  // New Menu Item Form
  const [newMenu, setNewMenu] = useState({
    name: '',
    description: '',
    price: '95',
    categoryId: '1',
    imageUrl: AVAILABLE_IMAGES[0],
    prepTimeMinutes: '8',
    isSpecial: false,
    ingredientId: '',
    ingredientQty: '1',
  });

  // New Ingredient Form
  const [newIng, setNewIng] = useState({
    name: '',
    unit: 'pcs',
    currentStock: '25',
    minStockLevel: '8',
    costPerUnit: '15',
  });

  // New Staff Form
  const [newStaff, setNewStaff] = useState({
    name: '',
    email: '',
    password: '',
    role: 'STAFF' as UserRole,
  });

  // Config Form
  const [cfgForm, setCfgForm] = useState({
    brandName: config.brandName,
    tagline: config.tagline,
    sampleTaxRate: String(config.sampleTaxRate),
  });

  const loadAll = useCallback(async () => {
    if (!user || !['ADMIN', 'STAFF'].includes(user.role)) return;
    try {
      const [anRes, menuRes, ordRes, invRes, fbRes] = await Promise.all([
        apiRequest<AnalyticsPayload>('/api/analytics/overview'),
        apiRequest<{ categories: Category[]; items: MenuItem[] }>('/api/menu'),
        apiRequest<{ orders: Order[] }>('/api/orders'),
        apiRequest<{ ingredients: Ingredient[]; movements: InventoryMovement[] }>(
          '/api/inventory',
        ),
        apiRequest<{ feedback: FeedbackRecord[] }>('/api/feedback'),
      ]);
      setAnalytics(anRes);
      setCategories(menuRes.categories);
      setMenuItems(menuRes.items);
      if (menuRes.categories[0]) {
        setNewMenu((p) => ({
          ...p,
          categoryId: p.categoryId || String(menuRes.categories[0].id),
        }));
      }
      setOrders(ordRes.orders);
      setIngredients(invRes.ingredients);
      setMovements(invRes.movements);
      setFeedback(fbRes.feedback);

      if (user.role === 'ADMIN') {
        const staffRes = await apiRequest<{ users: User[] }>('/api/staff');
        setStaffUsers(staffRes.users);
      }
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Failed to load dashboard data.');
    }
  }, [user]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  if (authLoading) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center bg-cream text-forest">
        Loading Operations Dashboard...
      </div>
    );
  }

  if (!user || !['ADMIN', 'STAFF'].includes(user.role)) {
    return (
      <div className="min-h-[75vh] flex items-center justify-center bg-cream px-4">
        <div className="max-w-md w-full bg-surface p-8 rounded-3xl border border-borderc text-center space-y-4 shadow-card">
          <LayoutDashboard className="w-10 h-10 text-terracotta mx-auto" />
          <h1 className="font-serif text-2xl text-forest">
            Management Portal Restricted
          </h1>
          <p className="text-sm text-muted">
            Sign in as Admin or Counter Staff to access analytics, inventory, and menu controls.
          </p>
          <Link
            to="/login"
            className="inline-flex px-6 py-2.5 rounded-xl bg-forest text-cream text-xs font-semibold hover:bg-terracotta transition"
          >
            Sign In
          </Link>
        </div>
      </div>
    );
  }

  const notify = (msg: string) => {
    setErrMsg(null);
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(null), 3000);
  };

  const handleCreateMenu = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/menu', {
        method: 'POST',
        body: JSON.stringify({
          name: newMenu.name,
          description: newMenu.description,
          price: Number(newMenu.price),
          categoryId: Number(newMenu.categoryId),
          imageUrl: newMenu.imageUrl,
          prepTimeMinutes: Number(newMenu.prepTimeMinutes),
          isSpecial: newMenu.isSpecial,
          recipes: newMenu.ingredientId
            ? [
                {
                  ingredientId: Number(newMenu.ingredientId),
                  quantityRequired: Number(newMenu.ingredientQty) || 1,
                },
              ]
            : [],
        }),
      });
      setNewMenu((p) => ({ ...p, name: '', description: '' }));
      notify('Menu item added to live database.');
      await loadAll();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Failed to create menu item.');
    }
  };

  const handleToggleAvailability = async (item: MenuItem) => {
    try {
      await apiRequest(`/api/menu/${item.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isAvailable: !item.isAvailable }),
      });
      notify(`${item.name} marked ${!item.isAvailable ? 'available' : 'unavailable'}.`);
      await loadAll();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const handlePriceBump = async (item: MenuItem, newPrice: number) => {
    if (!Number.isFinite(newPrice) || newPrice <= 0) return;
    try {
      await apiRequest(`/api/menu/${item.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ price: newPrice }),
      });
      notify(`Updated price for ${item.name}.`);
      await loadAll();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Price update failed.');
    }
  };

  const handleDeleteMenu = async (item: MenuItem) => {
    try {
      const res = await apiRequest<{ archived?: boolean; message?: string }>(
        `/api/menu/${item.id}`,
        { method: 'DELETE' },
      );
      notify(res.message ?? `Removed ${item.name}.`);
      await loadAll();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const handleCancelOrder = async (orderId: number) => {
    try {
      await apiRequest(`/api/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'CANCELLED' }),
      });
      notify('Order cancelled and reserved ingredient stock reversed once.');
      await loadAll();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Cancellation failed.');
    }
  };

  const handleReplenish = async (ingredientId: number, delta: number) => {
    try {
      await apiRequest(`/api/inventory/ingredients/${ingredientId}/replenish`, {
        method: 'POST',
        body: JSON.stringify({
          delta,
          reason: 'REPLENISH',
          notes: `Dashboard quick replenish (+${delta})`,
        }),
      });
      notify(`Replenished stock by +${delta}.`);
      await loadAll();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Replenish failed.');
    }
  };

  const handleCreateIngredient = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/inventory/ingredients', {
        method: 'POST',
        body: JSON.stringify({
          name: newIng.name,
          unit: newIng.unit,
          currentStock: Number(newIng.currentStock),
          minStockLevel: Number(newIng.minStockLevel),
          costPerUnit: Number(newIng.costPerUnit),
        }),
      });
      setNewIng({ name: '', unit: 'pcs', currentStock: '25', minStockLevel: '8', costPerUnit: '15' });
      notify('Ingredient added to pantry inventory.');
      await loadAll();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Failed to add ingredient.');
    }
  };

  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/staff', {
        method: 'POST',
        body: JSON.stringify(newStaff),
      });
      setNewStaff({ name: '', email: '', password: '', role: 'STAFF' });
      notify('Staff account created.');
      await loadAll();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Staff creation failed.');
    }
  };

  const handleToggleStaffActive = async (target: User) => {
    try {
      await apiRequest(`/api/staff/${target.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ active: !target.active }),
      });
      notify(`Updated account status for ${target.name}.`);
      await loadAll();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Status toggle failed.');
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/analytics/config', {
        method: 'PATCH',
        body: JSON.stringify({
          brandName: cfgForm.brandName,
          tagline: cfgForm.tagline,
          sampleTaxRate: Number(cfgForm.sampleTaxRate),
        }),
      });
      await refreshConfig();
      notify('Brand & sample tax configuration saved.');
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Config update failed.');
    }
  };

  const activeSeries =
    chartWindow === 'daily'
      ? analytics?.charts.dailySeries ?? []
      : chartWindow === 'weekly'
        ? analytics?.charts.weeklySeries ?? []
        : analytics?.charts.monthlySeries ?? [];
  const maxSeriesRev = Math.max(1, ...activeSeries.map((s) => s.revenue));

  const filteredOrders = orders.filter((o) => {
    if (orderFilter !== 'ALL' && o.status !== orderFilter) return false;
    if (orderSearch.trim()) {
      const q = orderSearch.toLowerCase();
      return (
        String(o.tokenNumber).includes(q) ||
        o.customerName.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const navItems: Array<{ id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'overview', label: 'Overview & Reports', icon: BarChart3 },
    { id: 'menu', label: 'Menu & Recipes', icon: Utensils },
    { id: 'orders', label: 'Orders & Billing', icon: Receipt },
    { id: 'inventory', label: 'Ingredients & Stock', icon: Boxes },
    { id: 'feedback', label: 'Feedback', icon: MessageSquare },
    ...(user.role === 'ADMIN'
      ? [{ id: 'staff' as AdminTab, label: 'Staff & Roles', icon: Users }]
      : []),
    { id: 'dsa', label: 'DSA Telemetry & Config', icon: Cpu },
  ];

  return (
    <div className="min-h-screen bg-cream flex flex-col lg:flex-row">
      {/* Dark Charcoal / Forest Sidebar */}
      <aside className="lg:w-64 bg-charcoal text-cream shrink-0 p-5 flex flex-col justify-between border-r border-forest">
        <div className="space-y-6">
          <div className="pb-4 border-b border-cream/15">
            <p className="text-[10px] uppercase tracking-[0.22em] text-gold font-semibold">
              Operations Console
            </p>
            <h1 className="font-serif text-xl text-cream mt-0.5">{config.brandName}</h1>
            <p className="text-xs text-cream/65 mt-0.5">
              {user.name} ({user.role})
            </p>
          </div>

          <nav className="space-y-1.5">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition ${
                  tab === item.id
                    ? 'bg-forest text-gold border border-gold/30'
                    : 'text-cream/80 hover:bg-forest/50 hover:text-cream'
                }`}
              >
                <item.icon className="w-4 h-4 shrink-0" />
                {item.label}
              </button>
            ))}
          </nav>
        </div>

        <div className="pt-6 border-t border-cream/15 space-y-2 text-xs">
          <Link
            to="/kitchen"
            className="block w-full py-2 px-3 rounded-lg bg-terracotta text-white font-semibold text-center hover:bg-gold hover:text-charcoal transition"
          >
            Open Kitchen Display
          </Link>
          <button
            type="button"
            onClick={loadAll}
            className="w-full py-2 px-3 rounded-lg border border-cream/20 text-cream/80 hover:text-cream flex items-center justify-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Sync Live Data
          </button>
        </div>
      </aside>

      {/* Main Warm Cream Dashboard Workspace */}
      <main className="flex-1 p-5 sm:p-8 space-y-6 overflow-x-hidden">
        {statusMsg && (
          <div className="p-3.5 rounded-xl bg-success/15 border border-success/30 text-success text-xs font-semibold">
            {statusMsg}
          </div>
        )}
        {errMsg && (
          <div className="p-3.5 rounded-xl bg-danger/15 border border-danger/30 text-danger text-xs font-semibold">
            {errMsg}
          </div>
        )}

        {/* ======================= TAB: OVERVIEW ======================= */}
        {tab === 'overview' && analytics && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-serif text-3xl text-forest">
                  Live Operations Overview
                </h2>
                <p className="text-xs text-muted">
                  Real-time metrics derived strictly from completed SQLite database transactions
                </p>
              </div>
              {analytics.kpis.lowStockCount > 0 && (
                <button
                  type="button"
                  onClick={() => setTab('inventory')}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-warning/20 border border-warning text-charcoal text-xs font-semibold"
                >
                  <AlertTriangle className="w-4 h-4 text-terracotta" />
                  {analytics.kpis.lowStockCount} Low-Stock Alert(s)
                </button>
              )}
            </div>

            {/* KPI Grid */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <KpiCard
                label="Today's Revenue"
                value={`${BRAND_CONFIG.currencySymbol}${analytics.kpis.todayRevenue.toFixed(2)}`}
                sub={`${analytics.kpis.completedOrders} completed total`}
              />
              <KpiCard
                label="Total Revenue"
                value={`${BRAND_CONFIG.currencySymbol}${analytics.kpis.totalRevenue.toFixed(2)}`}
                sub={`Avg Order: ${BRAND_CONFIG.currencySymbol}${analytics.kpis.averageOrderValue.toFixed(0)}`}
              />
              <KpiCard
                label="Active / Pending"
                value={String(analytics.kpis.pendingOrders)}
                sub={`Cancelled: ${analytics.kpis.cancelledOrders} · Total: ${analytics.kpis.totalOrders}`}
              />
              <KpiCard
                label="Guest Rating"
                value={`${analytics.kpis.averageRating.toFixed(1)} / 5`}
                sub={`${analytics.kpis.feedbackCount} verified reviews`}
              />
            </div>

            {/* Revenue Chart + Status Distribution */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-8 bg-surface rounded-2xl border border-borderc p-6 shadow-card space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-serif text-xl text-forest">
                      Revenue Performance
                    </h3>
                    <p className="text-xs text-muted">
                      Excludes cancelled orders · Live database query
                    </p>
                  </div>
                  <div className="inline-flex rounded-xl border border-borderc bg-cream p-1 text-xs">
                    {(['daily', 'weekly', 'monthly'] as const).map((win) => (
                      <button
                        key={win}
                        type="button"
                        onClick={() => setChartWindow(win)}
                        className={`px-3 py-1 rounded-lg capitalize font-semibold transition ${
                          chartWindow === win
                            ? 'bg-forest text-cream'
                            : 'text-charcoal'
                        }`}
                      >
                        {win}
                      </button>
                    ))}
                  </div>
                </div>

                {analytics.kpis.completedOrders === 0 ? (
                  <div className="h-48 flex items-center justify-center text-xs text-muted border border-dashed border-borderc rounded-xl">
                    No completed revenue recorded yet.
                  </div>
                ) : (
                  <div className="h-56 flex items-end gap-3 pt-4">
                    {activeSeries.map((pt) => {
                      const heightPct = Math.max(
                        6,
                        Math.round((pt.revenue / maxSeriesRev) * 100),
                      );
                      return (
                        <div
                          key={pt.label}
                          className="flex-1 flex flex-col items-center gap-2 h-full justify-end"
                        >
                          <span className="text-[11px] font-display font-bold text-forest tabular-nums">
                            {pt.revenue > 0
                              ? `${BRAND_CONFIG.currencySymbol}${pt.revenue.toFixed(0)}`
                              : '—'}
                          </span>
                          <div
                            className="w-full max-w-[44px] rounded-t-xl bg-gradient-to-t from-forest to-terracotta transition-all duration-300"
                            style={{ height: `${pt.revenue > 0 ? heightPct : 4}%` }}
                            title={`${pt.label}: ₹${pt.revenue} (${pt.orders} orders)`}
                          />
                          <span className="text-[11px] text-muted font-medium">
                            {pt.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="lg:col-span-4 bg-surface rounded-2xl border border-borderc p-6 shadow-card space-y-4">
                <h3 className="font-serif text-xl text-forest">
                  Category &amp; Status Mix
                </h3>
                <div className="space-y-2.5">
                  {analytics.charts.categorySales.map((cat) => (
                    <div
                      key={cat.category}
                      className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-cream/70 border border-borderc"
                    >
                      <span className="font-semibold text-charcoal">
                        {cat.category} ({cat.units} sold)
                      </span>
                      <span className="font-display font-bold text-forest tabular-nums">
                        {BRAND_CONFIG.currencySymbol}
                        {cat.revenue.toFixed(0)}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="pt-2 border-t border-borderc grid grid-cols-2 gap-2 text-xs">
                  {analytics.charts.statusDistribution.map((st) => (
                    <div key={st.status} className="flex justify-between text-muted">
                      <span>{st.status}</span>
                      <strong className="text-charcoal">{st.count}</strong>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Popular Items */}
            <div className="bg-surface rounded-2xl border border-borderc p-6 shadow-card space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-serif text-xl text-forest">
                  Popular Menu Items (Merge-Sorted)
                </h3>
                <span className="text-xs text-muted">
                  Sorted via Merge Sort ({analytics.dsaTelemetry.mergeSortComparisons} comparisons)
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {analytics.charts.popularItems.map((item, idx) => (
                  <div
                    key={item.id}
                    className="p-4 rounded-xl bg-cream/60 border border-borderc flex items-center justify-between"
                  >
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-terracotta">
                        Rank #{idx + 1} · {item.category}
                      </span>
                      <p className="font-serif text-lg text-forest">{item.name}</p>
                      <p className="text-xs text-muted">{item.soldCount} units sold</p>
                    </div>
                    <span className="font-display font-bold text-forest">
                      {BRAND_CONFIG.currencySymbol}
                      {item.revenue.toFixed(0)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ======================= TAB: MENU MANAGEMENT ======================= */}
        {tab === 'menu' && (
          <div className="space-y-6">
            <h2 className="font-serif text-3xl text-forest">Menu &amp; Recipe Management</h2>

            <form
              onSubmit={handleCreateMenu}
              className="bg-surface rounded-2xl border border-borderc p-6 shadow-card space-y-4"
            >
              <h3 className="font-serif text-xl text-forest flex items-center gap-2">
                <Plus className="w-4 h-4 text-terracotta" /> Add New Dish
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <input
                  type="text"
                  required
                  placeholder="Dish Name"
                  value={newMenu.name}
                  onChange={(e) => setNewMenu((p) => ({ ...p, name: e.target.value }))}
                  className="px-3 py-2 rounded-xl border border-borderc bg-cream/40"
                />
                <select
                  value={newMenu.categoryId}
                  onChange={(e) => setNewMenu((p) => ({ ...p, categoryId: e.target.value }))}
                  className="px-3 py-2 rounded-xl border border-borderc bg-cream/40"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  required
                  min={1}
                  placeholder="Price (Rs.)"
                  value={newMenu.price}
                  onChange={(e) => setNewMenu((p) => ({ ...p, price: e.target.value }))}
                  className="px-3 py-2 rounded-xl border border-borderc bg-cream/40"
                />
                <select
                  value={newMenu.imageUrl}
                  onChange={(e) => setNewMenu((p) => ({ ...p, imageUrl: e.target.value }))}
                  className="px-3 py-2 rounded-xl border border-borderc bg-cream/40"
                >
                  {AVAILABLE_IMAGES.map((img) => (
                    <option key={img} value={img}>
                      {img.replace('/images/', '')}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <input
                  type="text"
                  required
                  placeholder="Short editorial description"
                  value={newMenu.description}
                  onChange={(e) =>
                    setNewMenu((p) => ({ ...p, description: e.target.value }))
                  }
                  className="sm:col-span-2 px-3 py-2 rounded-xl border border-borderc bg-cream/40"
                />
                <select
                  value={newMenu.ingredientId}
                  onChange={(e) =>
                    setNewMenu((p) => ({ ...p, ingredientId: e.target.value }))
                  }
                  className="px-3 py-2 rounded-xl border border-borderc bg-cream/40"
                >
                  <option value="">Link Primary Ingredient (Optional)</option>
                  {ingredients.map((ing) => (
                    <option key={ing.id} value={ing.id}>
                      {ing.name} ({ing.unit})
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center justify-between">
                <label className="inline-flex items-center gap-2 text-xs font-medium">
                  <input
                    type="checkbox"
                    checked={newMenu.isSpecial}
                    onChange={(e) =>
                      setNewMenu((p) => ({ ...p, isSpecial: e.target.checked }))
                    }
                    className="accent-forest"
                  />
                  Feature in Today&apos;s Specials
                </label>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-forest text-cream text-xs font-semibold hover:bg-terracotta transition"
                >
                  Create Menu Item
                </button>
              </div>
            </form>

            <div className="bg-surface rounded-2xl border border-borderc overflow-x-auto shadow-card">
              <table className="w-full text-xs text-left">
                <thead className="bg-cream border-b border-borderc uppercase tracking-wider text-muted">
                  <tr>
                    <th className="p-3.5">Dish</th>
                    <th className="p-3.5">Category</th>
                    <th className="p-3.5">Price</th>
                    <th className="p-3.5">Stock Ready</th>
                    <th className="p-3.5">Status</th>
                    <th className="p-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-borderc">
                  {menuItems.map((item) => (
                    <tr key={item.id} className="hover:bg-cream/40">
                      <td className="p-3.5 font-semibold text-forest">
                        #{item.code} {item.name}
                      </td>
                      <td className="p-3.5 text-muted">{item.category.name}</td>
                      <td className="p-3.5">
                        <div className="inline-flex items-center gap-1.5">
                          <span>{BRAND_CONFIG.currencySymbol}{item.price.toFixed(0)}</span>
                          <button
                            type="button"
                            onClick={() => handlePriceBump(item, item.price + 5)}
                            className="px-1.5 py-0.5 rounded bg-cream border border-borderc text-[10px] hover:border-forest"
                          >
                            +5
                          </button>
                        </div>
                      </td>
                      <td className="p-3.5 font-display font-bold">
                        {item.availableQuantity}
                      </td>
                      <td className="p-3.5">
                        <button
                          type="button"
                          onClick={() => handleToggleAvailability(item)}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                            item.isAvailable
                              ? 'bg-success/15 text-success'
                              : 'bg-danger/15 text-danger'
                          }`}
                        >
                          {item.isAvailable ? 'Available' : 'Disabled'}
                        </button>
                      </td>
                      <td className="p-3.5 text-right">
                        {user.role === 'ADMIN' && (
                          <button
                            type="button"
                            onClick={() => handleDeleteMenu(item)}
                            className="p-1.5 rounded-lg text-danger hover:bg-danger/10"
                            title="Delete or Archive"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ======================= TAB: ORDERS & BILLING ======================= */}
        {tab === 'orders' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h2 className="font-serif text-3xl text-forest">Orders &amp; Billing Ledger</h2>
              <div className="flex flex-wrap gap-2 text-xs">
                <input
                  type="text"
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  placeholder="Search token or customer..."
                  className="px-3 py-2 rounded-xl border border-borderc bg-surface"
                />
                <select
                  value={orderFilter}
                  onChange={(e) => setOrderFilter(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-borderc bg-surface"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="PLACED">Placed</option>
                  <option value="PREPARING">Preparing</option>
                  <option value="READY">Ready</option>
                  <option value="COMPLETED">Completed</option>
                  <option value="CANCELLED">Cancelled</option>
                </select>
              </div>
            </div>

            <div className="bg-surface rounded-2xl border border-borderc overflow-x-auto shadow-card">
              <table className="w-full text-xs text-left">
                <thead className="bg-cream border-b border-borderc uppercase tracking-wider text-muted">
                  <tr>
                    <th className="p-3.5">Token</th>
                    <th className="p-3.5">Customer</th>
                    <th className="p-3.5">Items</th>
                    <th className="p-3.5">Total</th>
                    <th className="p-3.5">Status</th>
                    <th className="p-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-borderc">
                  {filteredOrders.map((o) => (
                    <tr key={o.id} className="hover:bg-cream/40">
                      <td className="p-3.5 font-display font-bold text-forest">
                        #{o.tokenNumber}
                      </td>
                      <td className="p-3.5">
                        <p className="font-semibold text-charcoal">{o.customerName}</p>
                        <p className="text-[11px] text-muted">
                          {o.orderType === 'DINE_IN'
                            ? `Dine-In T${o.tableNumber}`
                            : 'Takeaway'}{' '}
                          · {new Date(o.createdAt).toLocaleString()}
                        </p>
                      </td>
                      <td className="p-3.5 text-muted">
                        {o.items.map((i) => `${i.quantity}x ${i.itemName}`).join(', ')}
                      </td>
                      <td className="p-3.5 font-display font-bold text-charcoal">
                        {BRAND_CONFIG.currencySymbol}
                        {o.grandTotal.toFixed(2)}
                      </td>
                      <td className="p-3.5">
                        <span className="px-2.5 py-1 rounded-full bg-cream border border-borderc font-semibold">
                          {o.status}
                        </span>
                      </td>
                      <td className="p-3.5 text-right space-x-2">
                        <Link
                          to={`/track/${o.tokenNumber}`}
                          className="px-2.5 py-1 rounded-lg border border-borderc hover:border-forest font-semibold"
                        >
                          Receipt
                        </Link>
                        {['PLACED', 'PREPARING', 'READY'].includes(o.status) && (
                          <button
                            type="button"
                            onClick={() => handleCancelOrder(o.id)}
                            className="px-2.5 py-1 rounded-lg bg-danger/10 text-danger font-semibold hover:bg-danger hover:text-white transition"
                          >
                            Cancel &amp; Reverse
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ======================= TAB: INGREDIENT INVENTORY ======================= */}
        {tab === 'inventory' && (
          <div className="space-y-6">
            <h2 className="font-serif text-3xl text-forest">
              Ingredient Inventory &amp; Stock Ledger
            </h2>

            {user.role === 'ADMIN' && (
              <form
                onSubmit={handleCreateIngredient}
                className="bg-surface rounded-2xl border border-borderc p-5 shadow-card grid grid-cols-2 sm:grid-cols-6 gap-3 text-xs items-end"
              >
                <div className="col-span-2">
                  <label className="block text-[10px] font-semibold uppercase text-muted mb-1">
                    Ingredient Name
                  </label>
                  <input
                    type="text"
                    required
                    value={newIng.name}
                    onChange={(e) => setNewIng((p) => ({ ...p, name: e.target.value }))}
                    placeholder="e.g. Mozzarella Block"
                    className="w-full px-3 py-2 rounded-xl border border-borderc bg-cream/40"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold uppercase text-muted mb-1">
                    Unit
                  </label>
                  <input
                    type="text"
                    required
                    value={newIng.unit}
                    onChange={(e) => setNewIng((p) => ({ ...p, unit: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-borderc bg-cream/40"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold uppercase text-muted mb-1">
                    Opening Stock
                  </label>
                  <input
                    type="number"
                    required
                    value={newIng.currentStock}
                    onChange={(e) =>
                      setNewIng((p) => ({ ...p, currentStock: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-borderc bg-cream/40"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold uppercase text-muted mb-1">
                    Min Level
                  </label>
                  <input
                    type="number"
                    required
                    value={newIng.minStockLevel}
                    onChange={(e) =>
                      setNewIng((p) => ({ ...p, minStockLevel: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-borderc bg-cream/40"
                  />
                </div>
                <button
                  type="submit"
                  className="py-2 px-4 rounded-xl bg-forest text-cream font-semibold hover:bg-terracotta transition"
                >
                  + Add Ingredient
                </button>
              </form>
            )}

            <div className="bg-surface rounded-2xl border border-borderc overflow-x-auto shadow-card">
              <table className="w-full text-xs text-left">
                <thead className="bg-cream border-b border-borderc uppercase tracking-wider text-muted">
                  <tr>
                    <th className="p-3.5">Ingredient</th>
                    <th className="p-3.5">Current Stock</th>
                    <th className="p-3.5">Min Threshold</th>
                    <th className="p-3.5">Status</th>
                    <th className="p-3.5 text-right">Replenish</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-borderc">
                  {ingredients.map((ing) => (
                    <tr key={ing.id} className="hover:bg-cream/40">
                      <td className="p-3.5 font-semibold text-forest">
                        {ing.name}
                        <p className="text-[11px] font-normal text-muted">
                          Used in:{' '}
                          {ing.usedInItems.map((u) => u.name).join(', ') || 'Unlinked'}
                        </p>
                      </td>
                      <td className="p-3.5 font-display font-bold">
                        {ing.currentStock} {ing.unit}
                      </td>
                      <td className="p-3.5 text-muted">
                        {ing.minStockLevel} {ing.unit}
                      </td>
                      <td className="p-3.5">
                        {ing.isLowStock ? (
                          <span className="px-2.5 py-1 rounded-full bg-danger/15 text-danger font-semibold">
                            Low Stock
                          </span>
                        ) : (
                          <span className="px-2.5 py-1 rounded-full bg-success/15 text-success font-semibold">
                            Healthy
                          </span>
                        )}
                      </td>
                      <td className="p-3.5 text-right space-x-1.5">
                        <button
                          type="button"
                          onClick={() => handleReplenish(ing.id, 10)}
                          className="px-2.5 py-1 rounded-lg bg-forest text-cream font-semibold hover:bg-terracotta"
                        >
                          +10
                        </button>
                        <button
                          type="button"
                          onClick={() => handleReplenish(ing.id, 25)}
                          className="px-2.5 py-1 rounded-lg border border-borderc hover:border-forest font-semibold"
                        >
                          +25
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Stock Movement Audit History */}
            <div className="bg-surface rounded-2xl border border-borderc p-5 shadow-card space-y-3">
              <h3 className="font-serif text-xl text-forest">
                Recent Stock Movement History
              </h3>
              <div className="space-y-2 max-h-72 overflow-y-auto text-xs">
                {movements.map((mv) => (
                  <div
                    key={mv.id}
                    className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-cream/60 border border-borderc"
                  >
                    <div>
                      <span className="font-semibold text-forest">
                        {mv.ingredient.name}
                      </span>{' '}
                      <span
                        className={
                          mv.delta >= 0
                            ? 'text-success font-bold'
                            : 'text-terracotta font-bold'
                        }
                      >
                        ({mv.delta >= 0 ? `+${mv.delta}` : mv.delta} {mv.ingredient.unit})
                      </span>{' '}
                      · <span className="text-muted">{mv.reason}</span>
                      {mv.referenceOrder && (
                        <span className="text-muted">
                          {' '}
                          · Order #{mv.referenceOrder.tokenNumber}
                        </span>
                      )}
                    </div>
                    <span className="font-mono text-[11px] text-muted">
                      {mv.previousStock} → {mv.newStock}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ======================= TAB: FEEDBACK ======================= */}
        {tab === 'feedback' && (
          <div className="space-y-6">
            <h2 className="font-serif text-3xl text-forest">Customer Ratings &amp; Reviews</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {feedback.map((fb) => (
                <div
                  key={fb.id}
                  className="bg-surface rounded-2xl border border-borderc p-5 shadow-card space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-serif text-lg text-forest">{fb.customerName}</p>
                      <p className="text-[11px] text-muted">
                        Order #{fb.order?.tokenNumber ?? fb.orderId} ·{' '}
                        {new Date(fb.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    <div className="flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          className={`w-4 h-4 ${
                            s <= fb.rating ? 'fill-gold text-gold' : 'text-borderc'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                  <p className="text-sm text-charcoal/85 italic">
                    {fb.comment ? `"${fb.comment}"` : 'No written comment provided.'}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ======================= TAB: STAFF MANAGEMENT ======================= */}
        {tab === 'staff' && user.role === 'ADMIN' && (
          <div className="space-y-6">
            <h2 className="font-serif text-3xl text-forest">Staff &amp; Role Permissions</h2>
            <form
              onSubmit={handleCreateStaff}
              className="bg-surface rounded-2xl border border-borderc p-5 shadow-card grid grid-cols-1 sm:grid-cols-5 gap-3 text-xs items-end"
            >
              <input
                type="text"
                required
                placeholder="Full Name"
                value={newStaff.name}
                onChange={(e) => setNewStaff((p) => ({ ...p, name: e.target.value }))}
                className="px-3 py-2 rounded-xl border border-borderc bg-cream/40"
              />
              <input
                type="email"
                required
                placeholder="Email"
                value={newStaff.email}
                onChange={(e) => setNewStaff((p) => ({ ...p, email: e.target.value }))}
                className="px-3 py-2 rounded-xl border border-borderc bg-cream/40"
              />
              <input
                type="password"
                required
                placeholder="Password (6+ chars)"
                value={newStaff.password}
                onChange={(e) => setNewStaff((p) => ({ ...p, password: e.target.value }))}
                className="px-3 py-2 rounded-xl border border-borderc bg-cream/40"
              />
              <select
                value={newStaff.role}
                onChange={(e) =>
                  setNewStaff((p) => ({ ...p, role: e.target.value as UserRole }))
                }
                className="px-3 py-2 rounded-xl border border-borderc bg-cream/40"
              >
                <option value="STAFF">Counter Staff</option>
                <option value="KITCHEN">Kitchen Staff</option>
                <option value="ADMIN">Admin</option>
                <option value="CUSTOMER">Customer</option>
              </select>
              <button
                type="submit"
                className="py-2 px-4 rounded-xl bg-forest text-cream font-semibold hover:bg-terracotta transition"
              >
                + Add Account
              </button>
            </form>

            <div className="bg-surface rounded-2xl border border-borderc overflow-x-auto shadow-card">
              <table className="w-full text-xs text-left">
                <thead className="bg-cream border-b border-borderc uppercase tracking-wider text-muted">
                  <tr>
                    <th className="p-3.5">Name</th>
                    <th className="p-3.5">Email</th>
                    <th className="p-3.5">Role</th>
                    <th className="p-3.5">Status</th>
                    <th className="p-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-borderc">
                  {staffUsers.map((u) => (
                    <tr key={u.id}>
                      <td className="p-3.5 font-semibold text-forest">{u.name}</td>
                      <td className="p-3.5 font-mono text-muted">{u.email}</td>
                      <td className="p-3.5 font-bold">{u.role}</td>
                      <td className="p-3.5">
                        <span
                          className={`px-2 py-0.5 rounded-full font-semibold ${
                            u.active
                              ? 'bg-success/15 text-success'
                              : 'bg-danger/15 text-danger'
                          }`}
                        >
                          {u.active ? 'Active' : 'Disabled'}
                        </span>
                      </td>
                      <td className="p-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => handleToggleStaffActive(u)}
                          className="px-3 py-1 rounded-lg border border-borderc hover:border-forest font-semibold"
                        >
                          {u.active ? 'Disable' : 'Enable'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ======================= TAB: LIVE DSA TELEMETRY & CONFIG ======================= */}
        {tab === 'dsa' && analytics && (
          <div className="space-y-6">
            <div>
              <h2 className="font-serif text-3xl text-forest">
                Live DSA Telemetry &amp; Brand Config
              </h2>
              <p className="text-xs text-muted">
                Inspecting live Circular Queue ring pointers and Singly Linked List history nodes synchronized with SQLite
              </p>
            </div>

            {/* Circular Queue Visualizer */}
            <div className="bg-surface rounded-2xl border border-borderc p-6 shadow-card space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-serif text-xl text-forest">
                  1. CircularOrderQueue&lt;Order&gt; (FIFO Ring Buffer)
                </h3>
                <div className="flex gap-3 text-xs font-mono">
                  <span>front = {analytics.dsaTelemetry.circularQueue.front}</span>
                  <span>rear = {analytics.dsaTelemetry.circularQueue.rear}</span>
                  <span>
                    count = {analytics.dsaTelemetry.circularQueue.count} /{' '}
                    {analytics.dsaTelemetry.circularQueue.capacity}
                  </span>
                </div>
              </div>
              <div className="grid grid-cols-4 sm:grid-cols-8 gap-2.5">
                {analytics.dsaTelemetry.circularQueue.slots.map((slot) => (
                  <div
                    key={slot.slotIndex}
                    className={`p-2.5 rounded-xl border text-center text-[11px] ${
                      slot.occupied
                        ? 'bg-forest text-cream border-forest'
                        : 'bg-cream/50 text-muted border-borderc'
                    }`}
                  >
                    <p className="font-mono text-[10px] opacity-75">
                      [{slot.slotIndex}]
                      {slot.isFront ? ' F' : ''}
                      {slot.isRear ? ' R' : ''}
                    </p>
                    <p className="font-display font-bold mt-0.5">
                      {slot.item ? `#${slot.item.tokenNumber}` : 'empty'}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Linked List Visualizer */}
            <div className="bg-surface rounded-2xl border border-borderc p-6 shadow-card space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-serif text-xl text-forest">
                  2. SinglyLinkedHistoryList&lt;CompletedOrder&gt;
                </h3>
                <span className="text-xs font-mono text-muted">
                  nodes = {analytics.dsaTelemetry.linkedListHistory.size} · tail append O(1)
                </span>
              </div>
              <div className="flex items-center gap-2 overflow-x-auto pb-2">
                {analytics.dsaTelemetry.linkedListHistory.nodes.map((node) => (
                  <div key={node.position} className="flex items-center gap-2 shrink-0">
                    <div className="px-3.5 py-2.5 rounded-xl bg-cream border border-forest/30 text-xs">
                      <p className="font-display font-bold text-forest">
                        #{node.data.tokenNumber}
                      </p>
                      <p className="text-[11px] text-muted">{node.data.customerName}</p>
                      <p className="text-[10px] font-mono text-terracotta">
                        next* → {node.hasNext ? 'Node' : 'NULL'}
                      </p>
                    </div>
                    {node.hasNext && <span className="text-terracotta font-bold">→</span>}
                  </div>
                ))}
              </div>
            </div>

            {/* Complexity Reference */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {analytics.dsaTelemetry.complexityDocs.map((doc) => (
                <div
                  key={doc.name}
                  className="p-4 rounded-2xl bg-surface border border-borderc space-y-1.5 text-xs"
                >
                  <p className="font-serif text-base text-forest">{doc.name}</p>
                  <p className="font-mono text-[10px] text-terracotta">{doc.module}</p>
                  <p className="text-muted">{doc.purpose}</p>
                  <p className="font-semibold text-charcoal pt-1">{doc.operations}</p>
                </div>
              ))}
            </div>

            {/* Central Brand & Sample Tax Config */}
            {user.role === 'ADMIN' && (
              <form
                onSubmit={handleSaveConfig}
                className="bg-surface rounded-2xl border border-borderc p-6 shadow-card space-y-4"
              >
                <h3 className="font-serif text-xl text-forest flex items-center gap-2">
                  <Settings className="w-4 h-4 text-terracotta" />
                  Central Brand &amp; Sample Tax Configuration
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                  <div>
                    <label className="block font-semibold text-muted mb-1">
                      Brand Name
                    </label>
                    <input
                      type="text"
                      value={cfgForm.brandName}
                      onChange={(e) =>
                        setCfgForm((p) => ({ ...p, brandName: e.target.value }))
                      }
                      className="w-full px-3 py-2 rounded-xl border border-borderc bg-cream/40"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-muted mb-1">
                      Tagline
                    </label>
                    <input
                      type="text"
                      value={cfgForm.tagline}
                      onChange={(e) =>
                        setCfgForm((p) => ({ ...p, tagline: e.target.value }))
                      }
                      className="w-full px-3 py-2 rounded-xl border border-borderc bg-cream/40"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-muted mb-1">
                      Sample Tax Rate (%)
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      max="30"
                      value={cfgForm.sampleTaxRate}
                      onChange={(e) =>
                        setCfgForm((p) => ({ ...p, sampleTaxRate: e.target.value }))
                      }
                      className="w-full px-3 py-2 rounded-xl border border-borderc bg-cream/40"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-forest text-cream text-xs font-semibold hover:bg-terracotta transition"
                >
                  Save Settings
                </button>
              </form>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

function KpiCard({
  label,
  value,
  sub,
}: {
  label: string;
  value: string;
  sub: string;
}) {
  return (
    <div className="bg-surface rounded-2xl border border-borderc p-5 shadow-card space-y-1">
      <p className="text-[11px] uppercase tracking-wider text-muted font-semibold">
        {label}
      </p>
      <p className="font-display text-2xl sm:text-3xl font-extrabold text-forest tabular-nums">
        {value}
      </p>
      <p className="text-xs text-muted">{sub}</p>
    </div>
  );
}
