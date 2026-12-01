import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  Clock,
  Flame,
  Leaf,
  Plus,
  Search,
  ShoppingBag,
  Sparkles,
  Utensils,
} from 'lucide-react';
import { BRAND_CONFIG } from '../config/brand';
import { useCart } from '../context/CartContext';
import { apiRequest } from '../lib/api';
import type { Category, MenuItem } from '../types';
import { HeroCanvas3D } from '../components/motion/HeroCanvas3D';
import { MagneticButton } from '../components/motion/MagneticButton';
import { usePrefersReducedMotion } from '../components/motion/SmoothScroll';
import { TiltCard3D } from '../components/motion/TiltCard3D';
import { FoodImage } from '../components/ui/FoodImage';

gsap.registerPlugin(ScrollTrigger);

export function HomePage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [allItems, setAllItems] = useState<MenuItem[]>([]);
  const [filteredItems, setFilteredItems] = useState<MenuItem[]>([]);
  const [activeCategory, setActiveCategory] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [sortMode, setSortMode] = useState('featured');
  const [availableOnly, setAvailableOnly] = useState(false);
  const [addedId, setAddedId] = useState<number | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const { addItem, openCart, itemCount, grandTotal, syncMenuLimits } = useCart();
  const reducedMotion = usePrefersReducedMotion();

  const heroSectionRef = useRef<HTMLElement>(null);
  const heroImageWrapRef = useRef<HTMLDivElement>(null);
  const heroParallaxWrapRef = useRef<HTMLDivElement>(null);
  const specialsPinRef = useRef<HTMLElement>(null);
  const specialsTrackRef = useRef<HTMLDivElement>(null);
  const processRef = useRef<HTMLElement>(null);
  const storyRef = useRef<HTMLElement>(null);

  // Initial load of categories & menu from database API
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await apiRequest<{ categories: Category[]; items: MenuItem[] }>(
          '/api/menu',
        );
        if (!active) return;
        setCategories(res.categories);
        setAllItems(res.items);
        setFilteredItems(res.items);
        syncMenuLimits(res.items);
      } catch {
        // Ignore transient network error
      }
    })();
    return () => {
      active = false;
    };
  }, [syncMenuLimits]);

  // Dynamic category/search/sort filtering via API without page reload
  useEffect(() => {
    let active = true;
    const params = new URLSearchParams();
    if (activeCategory !== 'all') params.set('category', activeCategory);
    if (searchTerm.trim()) params.set('search', searchTerm.trim());
    if (sortMode !== 'featured') params.set('sort', sortMode);
    if (availableOnly) params.set('availableOnly', 'true');

    const timer = setTimeout(async () => {
      try {
        const res = await apiRequest<{ items: MenuItem[] }>(
          `/api/menu?${params.toString()}`,
        );
        if (active) setFilteredItems(res.items);
      } catch {
        // Keep existing state
      }
    }, 140);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [activeCategory, searchTerm, sortMode, availableOnly]);

  // GSAP 3D Scroll Choreography (Pinned Hero Transition, Horizontal Specials, Process & Story Reveals)
  useEffect(() => {
    if (reducedMotion) return;

    const ctx = gsap.context(() => {
      // Hero entrance stagger
      gsap.from('.hero-line', {
        y: 36,
        opacity: 0,
        duration: 0.85,
        stagger: 0.12,
        ease: 'power3.out',
      });

      gsap.from('.hero-fade', {
        y: 20,
        opacity: 0,
        duration: 0.8,
        delay: 0.35,
        stagger: 0.1,
        ease: 'power2.out',
      });

      // Desktop-only pinned hero zoom & horizontal scroll section
      if (window.innerWidth >= 1024) {
        if (heroSectionRef.current && heroImageWrapRef.current) {
          gsap.to(heroImageWrapRef.current, {
            scale: 1.07,
            y: -18,
            ease: 'none',
            scrollTrigger: {
              trigger: heroSectionRef.current,
              start: 'top top',
              end: '+=55%',
              scrub: true,
              pin: true,
              pinSpacing: true,
            },
          });
        }

        if (specialsPinRef.current && specialsTrackRef.current) {
          const track = specialsTrackRef.current;
          const scrollDist = Math.max(0, track.scrollWidth - window.innerWidth + 160);
          if (scrollDist > 40) {
            gsap.to(track, {
              x: -scrollDist,
              ease: 'none',
              scrollTrigger: {
                trigger: specialsPinRef.current,
                start: 'top 10%',
                end: () => `+=${scrollDist}`,
                scrub: 0.8,
                pin: true,
                invalidateOnRefresh: true,
              },
            });
          }
        }
      }

      // How It Works step reveal
      if (processRef.current) {
        gsap.from('.process-step', {
          y: 32,
          opacity: 0,
          duration: 0.7,
          stagger: 0.14,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: processRef.current,
            start: 'top 76%',
            once: true,
          },
        });
      }

      // Story image clip-path / 3D scale reveal
      if (storyRef.current) {
        gsap.from('.story-reveal-img', {
          scale: 0.92,
          rotateY: -5,
          opacity: 0,
          duration: 0.95,
          stagger: 0.18,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: storyRef.current,
            start: 'top 74%',
            once: true,
          },
        });
      }
    });

    return () => ctx.revert();
  }, [reducedMotion, allItems.length]);

  // Desktop Hero Pointer Parallax
  const handleHeroPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (reducedMotion || window.innerWidth < 1024 || !heroParallaxWrapRef.current) {
      return;
    }
    const nx = e.clientX / window.innerWidth - 0.5;
    const ny = e.clientY / window.innerHeight - 0.5;
    heroParallaxWrapRef.current.style.transform = `perspective(1200px) rotateY(${(nx * 4).toFixed(2)}deg) rotateX(${(-ny * 3).toFixed(2)}deg) translate3d(${(nx * 14).toFixed(1)}px, ${(ny * 10).toFixed(1)}px, 0)`;
  };

  const handleAddToCart = (item: MenuItem) => {
    const res = addItem(item, 1);
    if (!res.ok && res.error) {
      setToastMsg(res.error);
      setTimeout(() => setToastMsg(null), 2600);
      return;
    }
    setAddedId(item.id);
    setTimeout(() => setAddedId((prev) => (prev === item.id ? null : prev)), 1100);
  };

  const specials = allItems.filter((item) => item.isSpecial);

  return (
    <div className="bg-cream text-charcoal paper-grain">
      {/* Live Feedback Toast */}
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-[95] px-4 py-3 rounded-xl bg-charcoal text-cream text-xs font-medium shadow-xl border border-gold/40">
          {toastMsg}
        </div>
      )}

      {/* =================================================================== */}
      {/* SECTION 01 — CINEMATIC HERO WITH 3D CANVAS + LAYERED PARALLAX       */}
      {/* =================================================================== */}
      <section
        ref={heroSectionRef}
        onPointerMove={handleHeroPointerMove}
        className="relative min-h-[88vh] flex items-center overflow-hidden bg-cream pt-8 pb-16 lg:py-12"
      >
        <HeroCanvas3D />

        <div className="relative z-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
          {/* Left Editorial Column */}
          <div className="lg:col-span-6 space-y-6">
            <div className="hero-fade inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-forest/10 border border-forest/20 text-forest text-xs font-semibold tracking-[0.16em] uppercase">
              <Leaf className="w-3.5 h-3.5 text-terracotta" />
              Freshly Prepared Campus Kitchen
            </div>

            <h1 className="font-serif text-4xl sm:text-5xl lg:text-[4.1rem] leading-[1.03] tracking-tight text-forest">
              <span className="hero-line block">GOOD FOOD.</span>
              <span className="hero-line block">GOOD MOOD.</span>
              <span className="hero-line block text-terracotta italic">
                GREAT CAMPUS DAYS.
              </span>
            </h1>

            <p className="hero-fade text-base sm:text-lg text-muted max-w-xl leading-relaxed">
              Your favourite campus meals, made fresh and served right when you need them.
              Crafted with real kitchen ingredients, instant counter tokens, and zero queue guesswork.
            </p>

            <div className="hero-fade flex flex-wrap items-center gap-4 pt-2">
              <MagneticButton
                type="button"
                onClick={() =>
                  document
                    .getElementById('menu-explore')
                    ?.scrollIntoView({ behavior: 'smooth' })
                }
                className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-xl bg-forest text-cream text-sm font-semibold hover:bg-terracotta transition-colors shadow-editorial"
              >
                Explore the Menu
                <ArrowRight className="w-4 h-4" />
              </MagneticButton>

              <MagneticButton
                type="button"
                onClick={openCart}
                className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-xl border border-forest/30 bg-surface text-forest text-sm font-semibold hover:border-forest transition-colors"
              >
                <ShoppingBag className="w-4 h-4 text-terracotta" />
                Order Your Meal
                {itemCount > 0 && (
                  <span className="px-2 py-0.5 rounded-md bg-terracotta text-white text-xs font-display">
                    {itemCount}
                  </span>
                )}
              </MagneticButton>
            </div>

            <div className="hero-fade pt-4 grid grid-cols-3 gap-6 border-t border-borderc max-w-md">
              <div>
                <p className="font-display text-2xl font-bold text-forest tabular-nums">
                  100%
                </p>
                <p className="text-xs text-muted">Freshly Plated Daily</p>
              </div>
              <div>
                <p className="font-display text-2xl font-bold text-forest tabular-nums">
                  &lt; 8m
                </p>
                <p className="text-xs text-muted">Avg. Kitchen Prep</p>
              </div>
              <div>
                <p className="font-display text-2xl font-bold text-terracotta tabular-nums">
                  Live
                </p>
                <p className="text-xs text-muted">FIFO Token Tracking</p>
              </div>
            </div>
          </div>

          {/* Right Asymmetrical Layered Photography Composition */}
          <div className="lg:col-span-6 relative">
            <div
              ref={heroParallaxWrapRef}
              className="relative transition-transform duration-200 ease-out will-change-transform"
            >
              <div
                ref={heroImageWrapRef}
                className="relative rounded-3xl overflow-hidden shadow-editorial border border-borderc bg-forest/5 aspect-[4/3]"
              >
                <FoodImage
                  src="/images/hero-dining-spread.jpg"
                  alt="The Campus Table dining spread on dark walnut table"
                  className="w-full h-full"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-charcoal/35 via-transparent to-transparent" />
              </div>

              {/* Overlapping Editorial Accent Card */}
              <div className="hidden sm:flex items-center gap-3.5 absolute -bottom-6 -left-6 bg-forest text-cream p-4 rounded-2xl shadow-xl border border-gold/30 max-w-xs">
                <div className="w-14 h-14 rounded-xl overflow-hidden shrink-0 border border-gold/40">
                  <FoodImage
                    src="/images/cold-coffee.jpg"
                    alt="Estate Cold Brew"
                    className="w-full h-full"
                  />
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-[0.2em] text-gold font-semibold">
                    Daily Morning Pour
                  </p>
                  <p className="font-serif text-base leading-snug">
                    14-Hour Estate Cold Brew
                  </p>
                  <p className="text-xs text-cream/75 font-display">
                    {BRAND_CONFIG.currencySymbol}70 · Ready in 3 min
                  </p>
                </div>
              </div>

              {/* Floating Handwritten-Style Badge */}
              <div className="hidden md:block absolute -top-4 -right-3 bg-surface px-4 py-2 rounded-full border border-borderc shadow-card rotate-3">
                <span className="font-serif italic text-sm text-terracotta">
                  Chef&apos;s Harvest Kitchen
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =================================================================== */}
      {/* SECTION 02 — SEAMLESS MOVING MARQUEE                                */}
      {/* =================================================================== */}
      <section className="bg-forest text-cream border-y border-forest/80 py-4 overflow-hidden marquee-wrapper">
        <div className="marquee-track flex items-center gap-10 whitespace-nowrap">
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="flex items-center gap-10 text-xs sm:text-sm tracking-[0.26em] font-semibold uppercase">
              <span>FRESHLY MADE</span>
              <span className="text-terracotta">&bull;</span>
              <span className="text-gold">LOCALLY LOVED</span>
              <span className="text-terracotta">&bull;</span>
              <span>SERVED WITH CARE</span>
              <span className="text-terracotta">&bull;</span>
              <span className="text-sage">GOOD FOOD EVERY DAY</span>
              <span className="text-terracotta">&bull;</span>
            </div>
          ))}
        </div>
      </section>

      {/* =================================================================== */}
      {/* SECTION 03 — TODAY'S SPECIALS (HORIZONTAL PINNED SHOWCASE)          */}
      {/* =================================================================== */}
      <section
        id="specials"
        ref={specialsPinRef}
        className="py-16 lg:py-20 bg-surface border-b border-borderc overflow-hidden"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.22em] text-terracotta font-semibold mb-2">
              Today&apos;s Chef Selection
            </p>
            <h2 className="font-serif text-3xl sm:text-5xl text-forest">
              Made Fresh. Loved Daily.
            </h2>
          </div>
          <Link
            to="/menu"
            className="inline-flex items-center gap-2 text-sm font-semibold text-forest hover:text-terracotta transition"
          >
            View Full Catalogue <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div
          ref={specialsTrackRef}
          className="flex gap-6 px-4 sm:px-6 lg:px-8 overflow-x-auto lg:overflow-visible pb-4 snap-x"
        >
          {specials.map((item, idx) => (
            <div
              key={item.id}
              className="shrink-0 w-[82vw] sm:w-[340px] lg:w-[360px] snap-start"
            >
              <TiltCard3D className="h-full bg-cream rounded-2xl border border-borderc overflow-hidden shadow-card hover:shadow-editorial transition-shadow flex flex-col">
                <div className="relative h-56 overflow-hidden group">
                  <FoodImage
                    src={item.imageUrl}
                    alt={item.name}
                    className="w-full h-full group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute top-3 left-3 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-forest/90 text-cream text-[11px] font-medium">
                    <Sparkles className="w-3 h-3 text-gold" />
                    Special #{idx + 1}
                  </div>
                  <div className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-surface/95 text-charcoal text-[11px] font-semibold border border-borderc">
                    {item.isOrderable
                      ? `${item.availableQuantity} left`
                      : 'Sold Out'}
                  </div>
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-serif text-xl text-forest leading-snug">
                        {item.name}
                      </h3>
                      <span className="font-display font-bold text-lg text-terracotta tabular-nums shrink-0">
                        {BRAND_CONFIG.currencySymbol}
                        {item.price.toFixed(0)}
                      </span>
                    </div>
                    <p className="text-xs uppercase tracking-wider text-muted mt-0.5">
                      {item.category.name} · {item.prepTimeMinutes} min prep
                    </p>
                    <p className="text-sm text-charcoal/80 mt-2.5 line-clamp-2 leading-relaxed">
                      {item.description}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={!item.isOrderable}
                    onClick={() => handleAddToCart(item)}
                    className={`w-full py-2.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 transition-all ${
                      addedId === item.id
                        ? 'bg-success text-white'
                        : 'bg-forest text-cream hover:bg-terracotta disabled:bg-borderc disabled:text-muted'
                    }`}
                  >
                    {addedId === item.id ? (
                      <>
                        <Check className="w-4 h-4" /> Added to Tray
                      </>
                    ) : item.isOrderable ? (
                      <>
                        <Plus className="w-4 h-4" /> Add to Tray
                      </>
                    ) : (
                      'Currently Unavailable'
                    )}
                  </button>
                </div>
              </TiltCard3D>
            </div>
          ))}
        </div>
      </section>

      {/* =================================================================== */}
      {/* SECTION 04 — EXPLORE THE MENU (INTERACTIVE LIVE FILTER & SORT)      */}
      {/* =================================================================== */}
      <section id="menu-explore" className="py-20 bg-cream">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div>
              <p className="text-xs uppercase tracking-[0.22em] text-terracotta font-semibold mb-2">
                Curated Daily Menu
              </p>
              <h2 className="font-serif text-3xl sm:text-5xl text-forest">
                Explore the Menu
              </h2>
            </div>

            {/* Search & Sort Controls */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative flex-1 sm:w-64">
                <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search dosa, coffee, burger..."
                  className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-borderc bg-surface focus:outline-none focus:border-forest"
                />
              </div>

              <select
                value={sortMode}
                onChange={(e) => setSortMode(e.target.value)}
                aria-label="Sort Menu Items"
                className="px-3 py-2 text-sm rounded-xl border border-borderc bg-surface text-charcoal focus:outline-none focus:border-forest"
              >
                <option value="featured">Featured Order</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="popular">Most Popular</option>
              </select>

              <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-borderc bg-surface text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={availableOnly}
                  onChange={(e) => setAvailableOnly(e.target.checked)}
                  className="accent-forest"
                />
                In Stock Only
              </label>
            </div>
          </div>

          {/* Category Strip */}
          <div className="flex items-center gap-2.5 overflow-x-auto pb-2">
            <button
              type="button"
              onClick={() => setActiveCategory('all')}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition shrink-0 border ${
                activeCategory === 'all'
                  ? 'bg-forest text-cream border-forest'
                  : 'bg-surface text-charcoal border-borderc hover:border-forest'
              }`}
            >
              All Items
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategory(cat.slug)}
                className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition shrink-0 border ${
                  activeCategory === cat.slug
                    ? 'bg-forest text-cream border-forest'
                    : 'bg-surface text-charcoal border-borderc hover:border-forest'
                }`}
              >
                <img
                  src={cat.imageUrl}
                  alt=""
                  className="w-6 h-6 rounded-md object-cover"
                />
                {cat.name}
              </button>
            ))}
          </div>

          {/* Menu Grid */}
          {filteredItems.length === 0 ? (
            <div className="py-14 text-center rounded-2xl bg-surface border border-borderc">
              <p className="font-serif text-xl text-forest">
                No dishes match your filter
              </p>
              <p className="text-sm text-muted mt-1">
                Try clearing your search or selecting another category.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredItems.map((item) => (
                <TiltCard3D
                  key={item.id}
                  intensity={4}
                  className="bg-surface rounded-2xl border border-borderc overflow-hidden shadow-card flex flex-col justify-between"
                >
                  <div>
                    <div className="relative h-52 overflow-hidden group">
                      <FoodImage
                        src={item.imageUrl}
                        alt={item.name}
                        className="w-full h-full group-hover:scale-105 transition-transform duration-500"
                      />
                      <span className="absolute top-3 left-3 px-2.5 py-1 rounded-md bg-charcoal/80 text-cream text-[10px] font-semibold uppercase tracking-wider">
                        {item.category.name}
                      </span>
                      <span
                        className={`absolute bottom-3 right-3 px-2.5 py-1 rounded-md text-[11px] font-semibold ${
                          item.isOrderable
                            ? 'bg-surface/95 text-forest border border-borderc'
                            : 'bg-danger text-white'
                        }`}
                      >
                        {item.isOrderable
                          ? `${item.availableQuantity} servings ready`
                          : 'Out of Stock'}
                      </span>
                    </div>

                    <div className="p-5 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-serif text-xl text-forest">
                          {item.name}
                        </h3>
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

                  <div className="px-5 pb-5 pt-2 flex items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-1 text-xs text-muted">
                      <Clock className="w-3.5 h-3.5 text-terracotta" />
                      {item.prepTimeMinutes}m prep
                    </span>
                    <button
                      type="button"
                      disabled={!item.isOrderable}
                      onClick={() => handleAddToCart(item)}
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
                </TiltCard3D>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* =================================================================== */}
      {/* SECTION 05 — THE ORDERING EXPERIENCE CTA                            */}
      {/* =================================================================== */}
      <section className="py-20 bg-forest text-cream relative overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-5">
            <p className="text-xs uppercase tracking-[0.24em] text-gold font-semibold">
              Seamless Counter Ordering
            </p>
            <h2 className="font-serif text-3xl sm:text-5xl leading-[1.08]">
              Your Next Favourite Meal Is Just a Click Away.
            </h2>
            <p className="text-cream/80 text-base max-w-xl leading-relaxed">
              Reserve ingredients in real time, skip crowded lines between lectures, and
              receive an instant live token that updates as our kitchen prepares your plate.
            </p>
            <div className="flex flex-wrap gap-4 pt-2">
              <MagneticButton
                type="button"
                onClick={openCart}
                className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-xl bg-terracotta text-white text-sm font-semibold hover:bg-gold hover:text-charcoal transition-colors"
              >
                <ShoppingBag className="w-4 h-4" />
                Open Your Tray ({itemCount})
                {itemCount > 0 && (
                  <span className="font-display">
                    · {BRAND_CONFIG.currencySymbol}
                    {grandTotal.toFixed(0)}
                  </span>
                )}
              </MagneticButton>
              <Link
                to="/track"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl border border-cream/30 text-cream text-sm font-semibold hover:bg-cream hover:text-forest transition-colors"
              >
                Track Existing Token
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="p-6 rounded-2xl bg-charcoal/50 border border-gold/25 space-y-4">
              <div className="flex items-center justify-between text-xs uppercase tracking-widest text-gold font-semibold">
                <span>Live Kitchen Promise</span>
                <span>FIFO Queue Active</span>
              </div>
              <div className="grid grid-cols-2 gap-4 pt-2">
                <div className="p-3.5 rounded-xl bg-forest/70 border border-cream/10">
                  <p className="font-display text-xl font-bold text-gold">
                    CAMPUS10
                  </p>
                  <p className="text-xs text-cream/75 mt-1">
                    10% off orders above ₹120
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-forest/70 border border-cream/10">
                  <p className="font-display text-xl font-bold text-terracotta">
                    WELCOME25
                  </p>
                  <p className="text-xs text-cream/75 mt-1">
                    Flat ₹25 off above ₹150
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =================================================================== */}
      {/* SECTION 06 — HOW IT WORKS (4-STEP SCROLL REVEAL)                    */}
      {/* =================================================================== */}
      <section ref={processRef} className="py-20 bg-surface border-b border-borderc">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-12">
            <p className="text-xs uppercase tracking-[0.22em] text-terracotta font-semibold mb-2">
              From Screen to Plate
            </p>
            <h2 className="font-serif text-3xl sm:text-5xl text-forest">
              How It Works
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                num: '01',
                title: 'EXPLORE',
                desc: 'Browse freshly prepared meals with real-time ingredient availability.',
                icon: Search,
              },
              {
                num: '02',
                title: 'ORDER',
                desc: 'Choose dine-in or takeaway, apply promos, and place your order.',
                icon: ShoppingBag,
              },
              {
                num: '03',
                title: 'PREPARE',
                desc: 'Our kitchen receives your ticket immediately in strict FIFO sequence.',
                icon: Flame,
              },
              {
                num: '04',
                title: 'COLLECT',
                desc: 'Follow your live token status and pick up your hot plate at the pass.',
                icon: Utensils,
              },
            ].map((step) => (
              <div
                key={step.num}
                className="process-step p-6 rounded-2xl bg-cream border border-borderc space-y-4"
              >
                <div className="flex items-center justify-between">
                  <span className="font-display text-3xl font-extrabold text-terracotta/85">
                    {step.num}
                  </span>
                  <div className="w-10 h-10 rounded-xl bg-forest text-cream flex items-center justify-center">
                    <step.icon className="w-4 h-4" />
                  </div>
                </div>
                <h3 className="font-serif text-2xl text-forest">{step.title}</h3>
                <p className="text-sm text-muted leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* =================================================================== */}
      {/* SECTION 07 — CAFETERIA STORY (OVERLAPPING EDITORIAL IMAGERY)        */}
      {/* =================================================================== */}
      <section id="story" ref={storyRef} className="py-24 bg-cream">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          {/* Overlapping Images */}
          <div className="lg:col-span-6 relative pb-12 sm:pb-16">
            <div className="story-reveal-img rounded-3xl overflow-hidden shadow-editorial border border-borderc aspect-[4/3] w-[88%]">
              <FoodImage
                src="/images/cafe-interior.jpg"
                alt="The Campus Table forest green and warm oak interior"
                className="w-full h-full"
              />
            </div>
            <div className="story-reveal-img rounded-2xl overflow-hidden shadow-2xl border-4 border-cream w-[56%] aspect-[4/3] absolute bottom-0 right-0">
              <FoodImage
                src="/images/open-kitchen-craft.jpg"
                alt="Chef garnishing fresh lunch bowl at open counter"
                className="w-full h-full"
              />
            </div>
          </div>

          {/* Story Copy */}
          <div className="lg:col-span-6 space-y-6">
            <p className="text-xs uppercase tracking-[0.22em] text-terracotta font-semibold">
              Our Kitchen Philosophy
            </p>
            <h2 className="font-serif text-3xl sm:text-5xl text-forest leading-[1.08]">
              More Than Just A Place To Eat.
            </h2>
            <p className="text-base text-charcoal/85 leading-relaxed">
              Built for busy mornings, collaborative lunch hours, and late afternoon study
              sessions, The Campus Table pairs thoughtful hospitality with transparent
              student-friendly pricing.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              {[
                { title: 'Fresh Food', sub: 'Cooked in small batches all day' },
                { title: 'Campus Community', sub: 'Warm booths built to gather' },
                { title: 'Quality Ingredients', sub: 'Tracked live from pantry to plate' },
                { title: 'Quick & Affordable', sub: 'Honest student pricing, zero wait' },
              ].map((pillar) => (
                <div
                  key={pillar.title}
                  className="p-4 rounded-xl bg-surface border border-borderc"
                >
                  <p className="font-serif text-lg text-forest">{pillar.title}</p>
                  <p className="text-xs text-muted mt-0.5">{pillar.sub}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
