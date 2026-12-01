import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ChefHat,
  LayoutDashboard,
  LogOut,
  Menu as MenuIcon,
  ShoppingBag,
  User as UserIcon,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';

export function Navbar() {
  const { user, config, logout } = useAuth();
  const { itemCount, openCart } = useCart();
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const isHome = location.pathname === '/';

  const handleStoryClick = () => {
    setMobileOpen(false);
    if (!isHome) {
      navigate('/#story');
      setTimeout(() => {
        document.getElementById('story')?.scrollIntoView({ behavior: 'smooth' });
      }, 150);
    } else {
      document.getElementById('story')?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleSpecialsClick = () => {
    setMobileOpen(false);
    if (!isHome) {
      navigate('/#specials');
      setTimeout(() => {
        document.getElementById('specials')?.scrollIntoView({ behavior: 'smooth' });
      }, 150);
    } else {
      document.getElementById('specials')?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <header className="sticky top-0 z-50 bg-cream/90 backdrop-blur-md border-b border-borderc no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-18 py-3 flex items-center justify-between gap-4">
        {/* Brand Mark */}
        <Link
          to="/"
          className="flex items-center gap-3 group focus:outline-none focus-visible:ring-2 focus-visible:ring-forest rounded-lg"
        >
          <div className="w-10 h-10 rounded-lg bg-forest text-cream flex items-center justify-center shadow-sm group-hover:bg-terracotta transition-colors duration-300">
            <UtensilsCrossed className="w-5 h-5" />
          </div>
          <div className="leading-tight">
            <span className="font-serif text-lg sm:text-xl tracking-tight text-forest block">
              {config.brandName}
            </span>
            <span className="text-[11px] uppercase tracking-[0.18em] text-muted font-medium hidden sm:block">
              {config.tagline}
            </span>
          </div>
        </Link>

        {/* Desktop Links */}
        <nav className="hidden lg:flex items-center gap-7 text-sm font-medium text-charcoal">
          <Link
            to="/menu"
            className="hover:text-terracotta transition-colors py-1"
          >
            Menu
          </Link>
          <button
            type="button"
            onClick={handleStoryClick}
            className="hover:text-terracotta transition-colors py-1"
          >
            Our Story
          </button>
          <button
            type="button"
            onClick={handleSpecialsClick}
            className="hover:text-terracotta transition-colors py-1"
          >
            Today&apos;s Specials
          </button>
          <Link
            to="/track"
            className="hover:text-terracotta transition-colors py-1"
          >
            Track Order
          </Link>
        </nav>

        {/* Right Actions */}
        <div className="flex items-center gap-2.5 sm:gap-3">
          {user && ['ADMIN', 'STAFF', 'KITCHEN'].includes(user.role) && (
            <Link
              to="/kitchen"
              className="hidden md:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border border-borderc bg-surface text-forest hover:border-forest transition"
            >
              <ChefHat className="w-3.5 h-3.5 text-terracotta" />
              Kitchen
            </Link>
          )}

          {user && ['ADMIN', 'STAFF'].includes(user.role) && (
            <Link
              to="/admin"
              className="hidden md:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-charcoal text-cream hover:bg-forest transition"
            >
              <LayoutDashboard className="w-3.5 h-3.5 text-gold" />
              Dashboard
            </Link>
          )}

          {!user ? (
            <Link
              to="/login"
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border border-borderc bg-surface text-charcoal hover:border-forest transition"
            >
              <UserIcon className="w-3.5 h-3.5" />
              Portal Sign In
            </Link>
          ) : (
            <div className="hidden sm:flex items-center gap-2">
              <span className="text-xs font-medium text-muted px-2.5 py-1.5 rounded-lg bg-surface border border-borderc">
                {user.name.split(' ')[0]} ·{' '}
                <strong className="text-forest">{user.role}</strong>
              </span>
              <button
                type="button"
                onClick={() => logout()}
                title="Sign out"
                className="p-2 rounded-lg border border-borderc bg-surface text-muted hover:text-danger hover:border-danger transition"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          )}

          <Link
            to="/menu"
            className="hidden sm:inline-flex items-center px-4 py-2 rounded-lg bg-forest text-cream text-xs font-semibold tracking-wide hover:bg-terracotta transition-colors"
          >
            Order Online
          </Link>

          <button
            type="button"
            onClick={openCart}
            aria-label="Open Shopping Cart"
            className="relative inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-surface border border-borderc text-forest hover:border-forest transition"
          >
            <ShoppingBag className="w-4 h-4" />
            <span className="font-display font-bold text-xs tabular-nums">
              {itemCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Toggle Menu"
            className="lg:hidden p-2 rounded-lg border border-borderc bg-surface text-forest"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <MenuIcon className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-borderc bg-surface px-4 py-4 space-y-2 text-sm">
          <Link
            to="/menu"
            onClick={() => setMobileOpen(false)}
            className="block py-2 px-3 rounded-lg hover:bg-cream font-medium"
          >
            Explore Menu
          </Link>
          <button
            type="button"
            onClick={handleSpecialsClick}
            className="w-full text-left py-2 px-3 rounded-lg hover:bg-cream font-medium"
          >
            Today&apos;s Specials
          </button>
          <button
            type="button"
            onClick={handleStoryClick}
            className="w-full text-left py-2 px-3 rounded-lg hover:bg-cream font-medium"
          >
            Our Story
          </button>
          <Link
            to="/track"
            onClick={() => setMobileOpen(false)}
            className="block py-2 px-3 rounded-lg hover:bg-cream font-medium"
          >
            Track Order
          </Link>
          {user && ['ADMIN', 'STAFF', 'KITCHEN'].includes(user.role) && (
            <Link
              to="/kitchen"
              onClick={() => setMobileOpen(false)}
              className="block py-2 px-3 rounded-lg bg-cream font-semibold text-forest"
            >
              Kitchen Display (KDS)
            </Link>
          )}
          {user && ['ADMIN', 'STAFF'].includes(user.role) && (
            <Link
              to="/admin"
              onClick={() => setMobileOpen(false)}
              className="block py-2 px-3 rounded-lg bg-forest text-cream font-semibold"
            >
              Admin Dashboard
            </Link>
          )}
          {!user ? (
            <Link
              to="/login"
              onClick={() => setMobileOpen(false)}
              className="block py-2 px-3 rounded-lg border border-borderc font-semibold text-center"
            >
              Portal Sign In
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => {
                logout();
                setMobileOpen(false);
              }}
              className="w-full py-2 px-3 rounded-lg border border-danger/30 text-danger font-semibold text-left"
            >
              Sign Out ({user.name})
            </button>
          )}
        </div>
      )}
    </header>
  );
}
