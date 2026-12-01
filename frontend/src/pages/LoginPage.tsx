import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, KeyRound, ShieldCheck, UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const DEMO_ACCOUNTS = [
  {
    role: 'ADMIN',
    label: 'Admin Manager',
    email: 'admin@campustable.edu',
    desc: 'Full menu, inventory, analytics, staff & DSA telemetry.',
    redirect: '/admin',
  },
  {
    role: 'STAFF',
    label: 'Counter Staff',
    email: 'staff@campustable.edu',
    desc: 'Order management, cancellations & replenishment.',
    redirect: '/admin',
  },
  {
    role: 'KITCHEN',
    label: 'Kitchen Chef',
    email: 'kitchen@campustable.edu',
    desc: 'Live FIFO Kitchen Display System (KDS).',
    redirect: '/kitchen',
  },
  {
    role: 'CUSTOMER',
    label: 'Student Customer',
    email: 'student@campustable.edu',
    desc: 'Menu browsing, ordering, tracking & feedback.',
    redirect: '/menu',
  },
] as const;

export function LoginPage() {
  const { login, register } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const user =
        mode === 'login'
          ? await login(email, password)
          : await register(name, email, password);

      if (user.role === 'KITCHEN') navigate('/kitchen');
      else if (user.role === 'ADMIN' || user.role === 'STAFF') navigate('/admin');
      else navigate('/menu');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  const quickDemoLogin = async (demoEmail: string, redirect: string) => {
    setError(null);
    setLoading(true);
    try {
      await login(demoEmail, 'Campus@2026');
      navigate(redirect);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo login failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-cream min-h-[85vh] py-14 paper-grain">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Auth Form Card */}
        <div className="lg:col-span-6 bg-surface rounded-3xl border border-borderc p-7 sm:p-9 shadow-card space-y-6">
          <div>
            <p className="text-xs uppercase tracking-[0.22em] text-terracotta font-semibold mb-1">
              Role-Based Access
            </p>
            <h1 className="font-serif text-3xl text-forest">
              {mode === 'login' ? 'Sign In to Campus Table' : 'Create Student Account'}
            </h1>
          </div>

          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-cream border border-borderc">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`py-2 rounded-lg text-xs font-semibold transition ${
                mode === 'login'
                  ? 'bg-forest text-cream'
                  : 'text-charcoal hover:text-forest'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`py-2 rounded-lg text-xs font-semibold transition ${
                mode === 'register'
                  ? 'bg-forest text-cream'
                  : 'text-charcoal hover:text-forest'
              }`}
            >
              Student Sign Up
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-muted mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Riya Patel"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-borderc bg-cream/30 focus:outline-none focus:border-forest"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-muted mb-1">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@campustable.edu"
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-borderc bg-cream/30 focus:outline-none focus:border-forest"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-muted mb-1">
                Password
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-borderc bg-cream/30 focus:outline-none focus:border-forest"
              />
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-danger/10 border border-danger/30 text-danger text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-forest text-cream text-sm font-semibold hover:bg-terracotta transition inline-flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {mode === 'login' ? (
                <>
                  <KeyRound className="w-4 h-4" />
                  {loading ? 'Signing In...' : 'Sign In'}
                </>
              ) : (
                <>
                  <UserPlus className="w-4 h-4" />
                  {loading ? 'Creating Account...' : 'Create Account'}
                </>
              )}
            </button>
          </form>
        </div>

        {/* Faculty Evaluation 1-Click Demo Credentials */}
        <div className="lg:col-span-6 space-y-4">
          <div className="p-6 rounded-3xl bg-forest text-cream space-y-2 shadow-editorial">
            <div className="inline-flex items-center gap-2 text-gold text-xs uppercase tracking-[0.2em] font-semibold">
              <ShieldCheck className="w-4 h-4" />
              Faculty Demonstration Accounts
            </div>
            <h2 className="font-serif text-2xl">
              Instant One-Click Role Sign-In
            </h2>
            <p className="text-xs text-cream/75 leading-relaxed">
              Every role is enforced server-side via JWT cookies &amp; RBAC middleware.
              Demo password for all seeded roles: <code className="text-gold font-mono">Campus@2026</code>
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.role}
                type="button"
                disabled={loading}
                onClick={() => quickDemoLogin(acc.email, acc.redirect)}
                className="text-left p-4 rounded-2xl bg-surface border border-borderc hover:border-terracotta hover:shadow-card transition space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-serif text-lg text-forest">{acc.label}</span>
                  <span className="px-2 py-0.5 rounded-md bg-cream border border-borderc text-[10px] font-bold text-terracotta">
                    {acc.role}
                  </span>
                </div>
                <p className="text-[11px] font-mono text-muted">{acc.email}</p>
                <p className="text-xs text-charcoal/80">{acc.desc}</p>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
