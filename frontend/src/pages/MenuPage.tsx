import { useEffect, useState } from 'react';
import {
  Check,
  Clock,
  Cpu,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { BRAND_CONFIG } from '../config/brand';
import { useCart } from '../context/CartContext';
import { apiRequest } from '../lib/api';
import type { Category, MenuItem } from '../types';
import { TiltCard3D } from '../components/motion/TiltCard3D';
import { FoodImage } from '../components/ui/FoodImage';

interface DsaSortMeta {
  algorithm: string;
  comparisons: number;
  shifts?: number;
  complexity: string;
}

interface LinearSearchResponse {
  algorithm: string;
  timeComplexity: string;
  totalRecords: number;
  found: boolean;
  index: number;
  comparisons: number;
  visitedIndices: number[];
  item: {
    id: number;
    code: number;
    name: string;
    category: string;
    price: number;
    availableQuantity: number;
  } | null;
}

export function MenuPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [items, setItems] = useState<MenuItem[]>([]);
  const [activeCat, setActiveCat] = useState('all');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('featured');
  const [availableOnly, setAvailableOnly] = useState(false);
  const [sortMeta, setSortMeta] = useState<DsaSortMeta | null>(null);
  const [selectedItem, setSelectedItem] = useState<MenuItem | null>(null);
  const [addedId, setAddedId] = useState<number | null>(null);

  // Explicit DSA Linear Search Lookup Bar (preserves SRS FR-02)
  const [codeQuery, setCodeQuery] = useState('1001');
  const [dsaSearchRes, setDsaSearchRes] = useState<LinearSearchResponse | null>(null);
  const [dsaSearchErr, setDsaSearchErr] = useState<string | null>(null);

  const { addItem, syncMenuLimits } = useCart();

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams();
    if (activeCat !== 'all') params.set('category', activeCat);
    if (search.trim()) params.set('search', search.trim());
    if (sort !== 'featured') params.set('sort', sort);
    if (availableOnly) params.set('availableOnly', 'true');

    (async () => {
      try {
        const res = await apiRequest<{
          categories: Category[];
          items: MenuItem[];
          dsaSortMeta: DsaSortMeta | null;
        }>(`/api/menu?${params.toString()}`);
        if (!active) return;
        setCategories(res.categories);
        setItems(res.items);
        setSortMeta(res.dsaSortMeta);
        if (activeCat === 'all' && !search && !availableOnly) {
          syncMenuLimits(res.items);
        }
      } catch {
        // Ignore transient network error
      }
    })();

    return () => {
      active = false;
    };
  }, [activeCat, search, sort, availableOnly, syncMenuLimits]);

  const runLinearSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setDsaSearchErr(null);
    try {
      const res = await apiRequest<LinearSearchResponse>(
        `/api/menu/dsa-search?code=${encodeURIComponent(codeQuery.trim())}`,
      );
      setDsaSearchRes(res);
    } catch (err) {
      setDsaSearchRes(null);
      setDsaSearchErr(err instanceof Error ? err.message : 'Search failed.');
    }
  };

  const handleAdd = (item: MenuItem) => {
    const res = addItem(item, 1);
    if (!res.ok) return;
    setAddedId(item.id);
    setTimeout(() => setAddedId((prev) => (prev === item.id ? null : prev)), 1000);
  };

  return (
    <div className="bg-cream min-h-screen py-12 paper-grain">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-borderc pb-8">
          <div>
            <p className="text-xs uppercase tracking-[0.22em] text-terracotta font-semibold mb-2">
              {BRAND_CONFIG.name} · Kitchen Catalogue
            </p>
            <h1 className="font-serif text-4xl sm:text-5xl text-forest">
              Explore the Menu
            </h1>
            <p className="text-sm text-muted mt-2 max-w-xl">
              Every dish shows live serving counts computed directly from our kitchen
              ingredient inventory.
            </p>
          </div>

          {/* DSA Code Linear Search Utility (Academic FR-02) */}
          <form
            onSubmit={runLinearSearch}
            className="p-3.5 rounded-2xl bg-surface border border-borderc space-y-2 w-full md:w-auto"
          >
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-forest">
              <Cpu className="w-3.5 h-3.5 text-terracotta" />
              DSA Linear Search by Item Code (1001–1011)
            </div>
            <div className="flex gap-2">
              <input
                type="number"
                value={codeQuery}
                onChange={(e) => setCodeQuery(e.target.value)}
                placeholder="Code e.g. 1003"
                className="w-32 px-3 py-1.5 text-xs rounded-lg border border-borderc bg-cream focus:outline-none focus:border-forest"
              />
              <button
                type="submit"
                className="px-3.5 py-1.5 rounded-lg bg-forest text-cream text-xs font-semibold hover:bg-terracotta transition"
              >
                Search O(M)
              </button>
            </div>
            {dsaSearchErr && <p className="text-xs text-danger">{dsaSearchErr}</p>}
            {dsaSearchRes && (
              <div className="text-[11px] text-charcoal bg-cream/80 px-2.5 py-1.5 rounded-lg border border-borderc">
                {dsaSearchRes.found && dsaSearchRes.item ? (
                  <span>
                    Found <strong>{dsaSearchRes.item.name}</strong> at array index{' '}
                    <strong>{dsaSearchRes.index}</strong> ({dsaSearchRes.comparisons}{' '}
                    comparisons · {dsaSearchRes.timeComplexity})
                  </span>
                ) : (
                  <span>
                    Code not found after {dsaSearchRes.comparisons} linear comparisons.
                  </span>
                )}
              </div>
            )}
          </form>
        </div>

        {/* Filters */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setActiveCat('all')}
                className={`px-4 py-2 rounded-xl text-xs font-semibold border transition shrink-0 ${
                  activeCat === 'all'
                    ? 'bg-forest text-cream border-forest'
                    : 'bg-surface text-charcoal border-borderc'
                }`}
              >
                All Categories
              </button>
              {categories.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setActiveCat(c.slug)}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold border transition shrink-0 ${
                    activeCat === c.slug
                      ? 'bg-forest text-cream border-forest'
                      : 'bg-surface text-charcoal border-borderc'
                  }`}
                >
                  {c.name}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="relative">
                <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search dishes..."
                  className="pl-9 pr-3 py-2 text-xs rounded-xl border border-borderc bg-surface focus:outline-none focus:border-forest"
                />
              </div>

              <select
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                className="px-3 py-2 text-xs rounded-xl border border-borderc bg-surface focus:outline-none focus:border-forest"
              >
                <option value="featured">Default Order</option>
                <option value="price_asc">Insertion Sort: Price Low → High</option>
                <option value="price_desc">Insertion Sort: Price High → Low</option>
                <option value="popular">Merge Sort: Most Popular</option>
              </select>

              <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-borderc bg-surface text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={availableOnly}
                  onChange={(e) => setAvailableOnly(e.target.checked)}
                  className="accent-forest"
                />
                Available Now
              </label>
            </div>
          </div>

          {sortMeta && (
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-forest/10 text-forest text-xs font-medium">
              <Cpu className="w-3.5 h-3.5 text-terracotta" />
              <span>
                {sortMeta.algorithm} · {sortMeta.comparisons} comparisons ·{' '}
                <strong>{sortMeta.complexity}</strong>
              </span>
            </div>
          )}
        </div>

        {/* Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {items.map((item) => (
            <TiltCard3D
              key={item.id}
              intensity={4}
              className="bg-surface rounded-2xl border border-borderc overflow-hidden shadow-card flex flex-col justify-between"
            >
              <div>
                <div
                  onClick={() => setSelectedItem(item)}
                  className="relative h-56 overflow-hidden cursor-pointer group"
                >
                  <FoodImage
                    src={item.imageUrl}
                    alt={item.name}
                    className="w-full h-full group-hover:scale-105 transition-transform duration-500"
                  />
                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded-md bg-charcoal/85 text-cream text-[10px] font-mono">
                    #{item.code}
                  </span>
                  {item.isSpecial && (
                    <span className="absolute top-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-forest text-gold text-[10px] font-semibold">
                      <Sparkles className="w-3 h-3" /> Special
                    </span>
                  )}
                </div>
                <div className="p-5 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="font-serif text-xl text-forest">{item.name}</h2>
                    <span className="font-display font-bold text-lg text-terracotta tabular-nums">
                      {BRAND_CONFIG.currencySymbol}
                      {item.price.toFixed(0)}
                    </span>
                  </div>
                  <p className="text-xs text-muted line-clamp-2 leading-relaxed">
                    {item.description}
                  </p>
                </div>
              </div>

              <div className="px-5 pb-5 pt-2 flex items-center justify-between gap-2 border-t border-borderc/60">
                <div className="text-xs text-muted flex items-center gap-3">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-terracotta" />
                    {item.prepTimeMinutes}m
                  </span>
                  <span
                    className={
                      item.isOrderable ? 'text-success font-medium' : 'text-danger font-medium'
                    }
                  >
                    {item.isOrderable
                      ? `${item.availableQuantity} left`
                      : 'Unavailable'}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedItem(item)}
                    className="px-3 py-2 rounded-xl text-xs font-medium border border-borderc hover:border-forest transition"
                  >
                    Recipe
                  </button>
                  <button
                    type="button"
                    disabled={!item.isOrderable}
                    onClick={() => handleAdd(item)}
                    className={`px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition ${
                      addedId === item.id
                        ? 'bg-success text-white'
                        : 'bg-forest text-cream hover:bg-terracotta disabled:bg-borderc disabled:text-muted'
                    }`}
                  >
                    {addedId === item.id ? (
                      <>
                        <Check className="w-3.5 h-3.5" /> Added
                      </>
                    ) : (
                      <>
                        <Plus className="w-3.5 h-3.5" /> Add
                      </>
                    )}
                  </button>
                </div>
              </div>
            </TiltCard3D>
          ))}
        </div>
      </div>

      {/* Dish & Ingredient Recipe Modal */}
      {selectedItem && (
        <div className="fixed inset-0 z-[90] bg-charcoal/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-surface max-w-lg w-full rounded-2xl border border-borderc overflow-hidden shadow-2xl">
            <div className="relative h-56">
              <FoodImage
                src={selectedItem.imageUrl}
                alt={selectedItem.name}
                className="w-full h-full"
              />
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                className="absolute top-3 right-3 p-2 rounded-full bg-charcoal/80 text-cream hover:bg-terracotta transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div className="flex justify-between items-start">
                <div>
                  <span className="text-[11px] uppercase tracking-widest text-terracotta font-semibold">
                    {selectedItem.category.name} · Code #{selectedItem.code}
                  </span>
                  <h3 className="font-serif text-2xl text-forest">
                    {selectedItem.name}
                  </h3>
                </div>
                <span className="font-display text-2xl font-bold text-forest">
                  {BRAND_CONFIG.currencySymbol}
                  {selectedItem.price.toFixed(0)}
                </span>
              </div>
              <p className="text-sm text-muted leading-relaxed">
                {selectedItem.description}
              </p>

              <div className="p-3.5 rounded-xl bg-cream border border-borderc space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-forest">
                  Kitchen Ingredient Breakdown (Live Pantry Stock)
                </p>
                {selectedItem.recipes.map((r) => (
                  <div
                    key={r.ingredientId}
                    className="flex justify-between text-xs text-charcoal"
                  >
                    <span>
                      {r.ingredientName} ({r.quantityRequired} {r.unit}/serving)
                    </span>
                    <span className="font-mono text-muted">
                      {r.currentStock} {r.unit} in pantry
                    </span>
                  </div>
                ))}
              </div>

              <button
                type="button"
                disabled={!selectedItem.isOrderable}
                onClick={() => {
                  handleAdd(selectedItem);
                  setSelectedItem(null);
                }}
                className="w-full py-3 rounded-xl bg-forest text-cream text-sm font-semibold hover:bg-terracotta transition disabled:bg-borderc disabled:text-muted"
              >
                {selectedItem.isOrderable
                  ? `Add to Tray · ${BRAND_CONFIG.currencySymbol}${selectedItem.price.toFixed(0)}`
                  : 'Currently Out of Stock'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
