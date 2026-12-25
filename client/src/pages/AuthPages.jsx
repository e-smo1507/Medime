import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, LockKeyhole, ShieldCheck, Sparkles, Stethoscope } from 'lucide-react';
import Logo from '../components/Logo.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { APP_BUILD, APP_VERSION } from '../config.js';

function AuthLayout({ children, title, subtitle, footer }) {
  return (
    <div className="auth-page">
      <aside className="auth-brand">
        <div className="auth-brand-top">
          <Logo size={42} light />
          <p className="auth-brand-tagline">Your health, clearly explained.</p>
        </div>
        <div className="auth-brand-copy">
          <span className="eyebrow eyebrow-light">
            <Sparkles size={15} aria-hidden="true" /> A calmer way to decide what to do next
          </span>
          <h1>
            Your symptoms, your reports and your history — <em>in one careful place.</em>
          </h1>
          <ul className="auth-brand-list">
            <li>
              <ShieldCheck size={18} aria-hidden="true" />
              Emergency warning signs are checked first
            </li>
            <li>
              <Stethoscope size={18} aria-hidden="true" />
              Possible causes, never a definite diagnosis
            </li>
            <li>
              <LockKeyhole size={18} aria-hidden="true" />
              Reports stay private to your account
            </li>
          </ul>
        </div>
        <div className="auth-brand-bottom">
          <p>MediMe does not prescribe medicines. A licensed clinician decides treatment.</p>
          <span>
            v{APP_VERSION} · build {APP_BUILD}
          </span>
        </div>
      </aside>

      <main className="auth-main">
        <div className="auth-mobile-brand">
          <Logo size={34} />
        </div>
        <div className="auth-card">
          <div className="auth-card-head">
            <h2>{title}</h2>
            <p>{subtitle}</p>
          </div>
          {children}
          <div className="auth-card-footer">{footer}</div>
        </div>
        <p className="auth-legal">
          By continuing, you agree that MediMe is a triage and education tool and not a substitute for a doctor.
        </p>
      </main>
    </div>
  );
}

function FieldError({ children }) {
  if (!children) return null;
  return <p className="field-error">{children}</p>;
}

export function LoginPage() {
  const { user, login } = useAuth();
  const { push } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Navigate to="/app" replace />;

  const update = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  const onSubmit = async (event) => {
    event.preventDefault();
    setError('');
    if (!form.email.trim() || !form.password) {
      setError('Please enter your email and password.');
      return;
    }
    setSubmitting(true);
    try {
      const loggedIn = await login(form.email.trim(), form.password);
      push(`Welcome back, ${loggedIn.name.split(' ')[0]}.`);
      const from = location.state?.from?.pathname || '/app';
      navigate(from, { replace: true });
    } catch (err) {
      setError(err.message || 'Could not log you in. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Log in to see your health timeline, reports and past consultations."
      footer={
        <>
          New to MediMe? <Link to="/signup">Create an account</Link>
        </>
      }
    >
      <form className="auth-form" onSubmit={onSubmit} noValidate>
        {error && (
          <div className="form-alert form-alert-error" role="alert">
            {error}
          </div>
        )}

        <label className="field">
          <span>Email address</span>
          <input
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={form.email}
            onChange={update('email')}
            required
          />
        </label>

        <label className="field">
          <span>Password</span>
          <div className="input-with-action">
            <input
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Your password"
              value={form.password}
              onChange={update('password')}
              required
            />
            <button
              type="button"
              className="input-action"
              onClick={() => setShowPassword((value) => !value)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </label>

        <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={submitting}>
          {submitting ? (
            <>
              <span className="spinner" aria-hidden="true" /> Logging in…
            </>
          ) : (
            <>
              Log in <ArrowRight size={18} aria-hidden="true" />
            </>
          )}
        </button>
      </form>
    </AuthLayout>
  );
}

export function SignupPage() {
  const { user, register } = useAuth();
  const { push } = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Navigate to="/app" replace />;

  const update = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  const onSubmit = async (event) => {
    event.preventDefault();
    setError('');
    if (form.name.trim().length < 2) {
      setError('Please enter your name.');
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (form.password.length < 8 || !/[A-Za-z]/.test(form.password) || !/\d/.test(form.password)) {
      setError('Password must be at least 8 characters and include a letter and a number.');
      return;
    }
    if (form.password !== form.confirm) {
      setError('The two passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const created = await register(form.name.trim(), form.email.trim(), form.password);
      push(`Welcome to MediMe, ${created.name.split(' ')[0]}.`);
      navigate('/app', { replace: true });
    } catch (err) {
      setError(err.message || 'Could not create your account. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Create your health space"
      subtitle="One private place for your symptoms, reports and next steps."
      footer={
        <>
          Already have an account? <Link to="/login">Log in</Link>
        </>
      }
    >
      <form className="auth-form" onSubmit={onSubmit} noValidate>
        {error && (
          <div className="form-alert form-alert-error" role="alert">
            {error}
          </div>
        )}

        <label className="field">
          <span>Full name</span>
          <input
            type="text"
            autoComplete="name"
            placeholder="e.g. Ananya Sharma"
            value={form.name}
            onChange={update('name')}
            required
          />
        </label>

        <label className="field">
          <span>Email address</span>
          <input
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={form.email}
            onChange={update('email')}
            required
          />
        </label>

        <label className="field">
          <span>Password</span>
          <div className="input-with-action">
            <input
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="At least 8 characters"
              value={form.password}
              onChange={update('password')}
              required
            />
            <button
              type="button"
              className="input-action"
              onClick={() => setShowPassword((value) => !value)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
          <small className="field-hint">Use at least 8 characters, including a letter and a number.</small>
        </label>

        <label className="field">
          <span>Confirm password</span>
          <input
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            placeholder="Type it again"
            value={form.confirm}
            onChange={update('confirm')}
            required
          />
          <FieldError>{form.confirm && form.confirm !== form.password ? 'Passwords do not match yet.' : ''}</FieldError>
        </label>

        <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={submitting}>
          {submitting ? (
            <>
              <span className="spinner" aria-hidden="true" /> Creating your account…
            </>
          ) : (
            <>
              Create account <ArrowRight size={18} aria-hidden="true" />
            </>
          )}
        </button>
      </form>
    </AuthLayout>
  );
}
