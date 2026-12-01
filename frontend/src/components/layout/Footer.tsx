import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock, MapPin, UtensilsCrossed, X } from 'lucide-react';
import { BRAND_CONFIG } from '../../config/brand';
import { useAuth } from '../../context/AuthContext';

export function Footer() {
  const { config } = useAuth();
  const [legalModal, setLegalModal] = useState<'privacy' | 'terms' | 'contact' | null>(
    null,
  );

  return (
    <footer className="bg-forest text-cream border-t border-forest no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-12 border-b border-cream/15">
          {/* Editorial Closing Statement */}
          <div className="md:col-span-6 space-y-4">
            <div className="inline-flex items-center gap-2.5 text-gold text-xs uppercase tracking-[0.22em] font-semibold">
              <UtensilsCrossed className="w-4 h-4" />
              {config.brandName}
            </div>
            <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl leading-[1.08] text-cream">
              MADE FOR CAMPUS.
              <br />
              <span className="text-gold italic">MADE WITH CARE.</span>
            </h2>
            <p className="text-sm text-cream/75 max-w-md leading-relaxed">
              Freshly prepared campus meals crafted from real ingredients, backed by an
              atomic kitchen queue and real-time order tracking.
            </p>
          </div>

          {/* Navigation Links */}
          <div className="md:col-span-3 space-y-3">
            <p className="text-xs uppercase tracking-[0.2em] text-gold font-semibold">
              Explore
            </p>
            <ul className="space-y-2.5 text-sm text-cream/85">
              <li>
                <Link to="/menu" className="hover:text-terracotta transition-colors">
                  Explore Menu
                </Link>
              </li>
              <li>
                <Link to="/#story" className="hover:text-terracotta transition-colors">
                  About Our Kitchen
                </Link>
              </li>
              <li>
                <Link to="/track" className="hover:text-terracotta transition-colors">
                  Order Tracking
                </Link>
              </li>
              <li>
                <Link to="/login" className="hover:text-terracotta transition-colors">
                  Staff &amp; Admin Portal
                </Link>
              </li>
            </ul>
          </div>

          {/* Campus Info & Legal */}
          <div className="md:col-span-3 space-y-3">
            <p className="text-xs uppercase tracking-[0.2em] text-gold font-semibold">
              Campus Counter
            </p>
            <div className="space-y-2 text-sm text-cream/80">
              <p className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-terracotta shrink-0 mt-0.5" />
                <span>{BRAND_CONFIG.location}</span>
              </p>
              <p className="flex items-start gap-2">
                <Clock className="w-4 h-4 text-terracotta shrink-0 mt-0.5" />
                <span>{BRAND_CONFIG.hours}</span>
              </p>
            </div>
            <div className="pt-3 flex flex-wrap gap-4 text-xs text-cream/70">
              <button
                type="button"
                onClick={() => setLegalModal('contact')}
                className="hover:text-gold transition"
              >
                Contact
              </button>
              <button
                type="button"
                onClick={() => setLegalModal('privacy')}
                className="hover:text-gold transition"
              >
                Privacy Policy
              </button>
              <button
                type="button"
                onClick={() => setLegalModal('terms')}
                className="hover:text-gold transition"
              >
                Terms &amp; Conditions
              </button>
            </div>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-cream/65">
          <p>
            &copy; {new Date().getFullYear()} {config.brandName} · {config.tagline}
          </p>
          <p>{config.taxDisclaimer}</p>
        </div>
      </div>

      {legalModal && (
        <div className="fixed inset-0 z-[100] bg-charcoal/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-surface text-charcoal max-w-lg w-full rounded-2xl border border-borderc p-6 shadow-2xl space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-2xl text-forest capitalize">
                {legalModal === 'privacy'
                  ? 'Privacy Policy'
                  : legalModal === 'terms'
                    ? 'Terms & Conditions'
                    : 'Contact Us'}
              </h3>
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="p-1.5 rounded-lg hover:bg-cream"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-muted leading-relaxed">
              {legalModal === 'privacy'
                ? 'The Campus Table collects only your display name, optional table number, and optional contact information to prepare and notify your campus meal order. Passwords for portal accounts are securely hashed with bcrypt.'
                : legalModal === 'terms'
                  ? 'Orders are prepared in strict FIFO kitchen sequence. Ingredient stock is reserved upon confirmation and reversed automatically if an eligible pending order is cancelled by counter staff or administrators. Displayed tax (5.0%) is a sample demonstration configuration.'
                  : 'Visit us at the Central Courtyard Counter (JECRC Campus, Jaipur) between 8:00 AM and 8:30 PM, or speak to our Floor Manager via the Staff Portal.'}
            </p>
          </div>
        </div>
      )}
    </footer>
  );
}
