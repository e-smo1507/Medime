import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ShieldCheck,
  FileUp,
  MessageSquareText,
  MapPin,
  HeartPulse,
  LockKeyhole,
  Stethoscope,
  Check,
  X,
  Clock3,
  Sparkles,
  PhoneCall,
  History,
} from 'lucide-react';
import Logo from '../components/Logo.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { APP_BUILD, APP_VERSION, EMERGENCY_NOTE } from '../config.js';

const STEPS = [
  {
    number: '01',
    icon: MessageSquareText,
    title: 'Tell us what you feel',
    text: 'Type your symptoms in your own words, choose how long they have lasted and rate how severe they feel.',
  },
  {
    number: '02',
    icon: FileUp,
    title: 'Add a report if you have one',
    text: 'Upload a PDF, Word file, text file or a clear photo. MediMe reads the text and picks out common values worth discussing.',
  },
  {
    number: '03',
    icon: Sparkles,
    title: 'Get a cautious next step',
    text: 'See possible causes, how urgent it is, precautions, questions for your doctor and nearby care — never a medicine prescription.',
  },
];

const DOES = [
  'Checks every consultation for emergency warning signs first',
  'Lists possibilities as “possible”, “less likely” or “needs exclusion”',
  'Turns your reports and past consultations into useful context',
  'Helps you find hospitals, clinics and pharmacies nearby',
  'Gives you a printable summary to take to your doctor',
];

const NEVER = [
  'Tells you that you definitely have a disease',
  'Names a medicine, dose or tells you to start or stop treatment',
  'Replaces an examination by a licensed clinician',
  'Shares your reports with other users or advertisers',
];

export default function LandingPage() {
  const { user } = useAuth();
  const primaryTo = user ? '/app' : '/signup';
  const primaryLabel = user ? 'Open your dashboard' : 'Start a consultation';

  return (
    <div className="landing">
      <header className="landing-header">
        <Logo size={38} />
        <nav className="landing-nav" aria-label="Landing page navigation">
          <a href="#how">How it works</a>
          <a href="#safety">Safety</a>
          <a href="#care">Nearby care</a>
        </nav>
        <div className="landing-actions">
          {user ? (
            <Link className="btn btn-primary btn-sm" to="/app">
              Open dashboard
            </Link>
          ) : (
            <>
              <Link className="btn btn-ghost btn-sm" to="/login">
                Log in
              </Link>
              <Link className="btn btn-primary btn-sm" to="/signup">
                Get started
              </Link>
            </>
          )}
        </div>
      </header>

      <main>
        <section className="hero">
          <div className="hero-copy">
            <span className="eyebrow">
              <HeartPulse size={15} aria-hidden="true" />
              AI-assisted health triage · India
            </span>
            <h1>
              From symptoms to your next step, <em>without the guesswork.</em>
            </h1>
            <p className="hero-lead">
              Share how you feel or upload a medical report. MediMe explains possible causes, how urgent it is and
              what to ask your doctor — in plain language.
            </p>
            <div className="hero-cta">
              <Link className="btn btn-primary btn-lg" to={primaryTo}>
                {primaryLabel}
                <ArrowRight size={18} aria-hidden="true" />
              </Link>
              {!user && (
                <Link className="btn btn-secondary btn-lg" to="/login">
                  I already have an account
                </Link>
              )}
            </div>
            <ul className="hero-trust">
              <li>
                <ShieldCheck size={17} aria-hidden="true" /> Emergency red-flag checks
              </li>
              <li>
                <LockKeyhole size={17} aria-hidden="true" /> Reports stay in your account
              </li>
              <li>
                <Stethoscope size={17} aria-hidden="true" /> No prescriptions, ever
              </li>
            </ul>
          </div>

          <div className="hero-visual" aria-hidden="true">
            <div className="hero-orbit hero-orbit-one" />
            <div className="hero-orbit hero-orbit-two" />
            <div className="mock-card mock-result">
              <div className="mock-top">
                <span className="mock-kicker">Consultation summary</span>
                <span className="urgency-badge urgency-urgent urgency-sm">
                  <Clock3 size={13} /> Urgent
                </span>
              </div>
              <h3>Fever and cough for 2 days</h3>
              <p className="mock-sub">A cautious next step — not a diagnosis.</p>

              <div className="mock-block">
                <span className="mock-label">Possible causes to discuss</span>
                <div className="mock-bar-row">
                  <div className="mock-bar">
                    <i style={{ width: '82%' }} />
                  </div>
                  <span>Viral respiratory infection</span>
                </div>
                <div className="mock-bar-row">
                  <div className="mock-bar mock-bar-soft">
                    <i style={{ width: '54%' }} />
                  </div>
                  <span>Influenza</span>
                </div>
                <div className="mock-bar-row">
                  <div className="mock-bar mock-bar-soft">
                    <i style={{ width: '38%' }} />
                  </div>
                  <span>COVID-19</span>
                </div>
              </div>

              <div className="mock-next">
                <span className="mock-label">Next step</span>
                <p>See a doctor within 24 hours if fever persists beyond 3 days or breathing becomes difficult.</p>
              </div>

              <div className="mock-note">
                <ShieldCheck size={15} />
                <span>No medicine names or doses. A licensed doctor decides treatment.</span>
              </div>
            </div>

            <div className="mock-card mock-float mock-float-a">
              <span className="mock-float-icon">
                <FileUp size={18} />
              </span>
              <div>
                <strong>Report read</strong>
                <span>Hemoglobin 10.8 g/dL</span>
              </div>
            </div>

            <div className="mock-card mock-float mock-float-b">
              <span className="mock-float-icon mock-float-icon-coral">
                <MapPin size={18} />
              </span>
              <div>
                <strong>Care nearby</strong>
                <span>3 clinics · 2.1 km nearest</span>
              </div>
            </div>
          </div>
        </section>

        <section className="landing-strip">
          <div>
            <strong>108 / 112</strong>
            <span>Emergency numbers are shown first when warning signs appear</span>
          </div>
          <div>
            <strong>PDF · DOCX · TXT · Images</strong>
            <span>Reports are read and kept in one private health timeline</span>
          </div>
          <div>
            <strong>Built for India</strong>
            <span>Plain English, Indian emergency numbers and nearby care search</span>
          </div>
        </section>

        <section id="how" className="landing-section">
          <div className="section-heading">
            <span className="eyebrow">How it works</span>
            <h2>
              From “I feel off” to a clear next step in <em>three calm steps.</em>
            </h2>
            <p>
              MediMe is designed to slow things down, not to alarm you. Every answer tells you what it knows, what it
              does not know and when to get a person involved.
            </p>
          </div>
          <div className="steps-grid">
            {STEPS.map(({ number, icon: Icon, title, text }) => (
              <article key={number} className="step-card">
                <div className="step-card-top">
                  <span className="step-icon">
                    <Icon size={22} aria-hidden="true" />
                  </span>
                  <span className="step-number">{number}</span>
                </div>
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="safety" className="landing-section safety-section">
          <div className="safety-copy">
            <span className="eyebrow eyebrow-light">Safety is the first feature</span>
            <h2>
              Helpful enough to guide you. <em>Careful enough to know its limits.</em>
            </h2>
            <p>
              A health tool should never sound more certain than it is. MediMe is built as a triage and preparation
              tool: it helps you understand possibilities and get to the right clinician sooner.
            </p>
            <div className="safety-callout">
              <PhoneCall size={20} aria-hidden="true" />
              <p>{EMERGENCY_NOTE}</p>
            </div>
          </div>

          <div className="safety-lists">
            <div className="safety-card safety-card-good">
              <h3>
                <Check size={18} aria-hidden="true" /> What MediMe does
              </h3>
              <ul>
                {DOES.map((item) => (
                  <li key={item}>
                    <Check size={16} aria-hidden="true" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
            <div className="safety-card safety-card-never">
              <h3>
                <X size={18} aria-hidden="true" /> What it never does
              </h3>
              <ul>
                {NEVER.map((item) => (
                  <li key={item}>
                    <X size={16} aria-hidden="true" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section id="care" className="landing-section care-section">
          <div className="care-copy">
            <span className="eyebrow">Care nearby</span>
            <h2>
              The next step is often <em>a place, not a paragraph.</em>
            </h2>
            <p>
              After a consultation, MediMe suggests the kind of specialist to see and helps you find hospitals,
              clinics and pharmacies around you. If live search is unavailable, it gives you ready-made Google Maps
              searches instead.
            </p>
            <ul className="care-points">
              <li>
                <MapPin size={18} aria-hidden="true" /> Hospitals, clinics and pharmacies sorted by distance
              </li>
              <li>
                <Stethoscope size={18} aria-hidden="true" /> Specialist search based on your consultation
              </li>
              <li>
                <History size={18} aria-hidden="true" /> Past consultations stay in your timeline for the next visit
              </li>
            </ul>
          </div>
          <div className="care-preview">
            <div className="care-preview-head">
              <span className="care-preview-pin">
                <MapPin size={20} />
              </span>
              <div>
                <strong>Care near you</strong>
                <span>Suggested for: General Physician</span>
              </div>
            </div>
            <div className="care-preview-item">
              <div>
                <strong>City Care Hospital</strong>
                <span>Ring Road · Open 24 hours</span>
              </div>
              <span className="distance-pill">2.1 km</span>
            </div>
            <div className="care-preview-item">
              <div>
                <strong>Health Plus Pharmacy</strong>
                <span>Main Market · 09:00–21:00</span>
              </div>
              <span className="distance-pill">2.8 km</span>
            </div>
            <div className="care-preview-item">
              <div>
                <strong>Neighbourhood Clinic</strong>
                <span>Park Street · 10:00–18:00</span>
              </div>
              <span className="distance-pill">3.4 km</span>
            </div>
            <p className="care-preview-note">Illustrative preview. Real results depend on your location and live map data.</p>
          </div>
        </section>

        <section className="cta-band">
          <div>
            <span className="eyebrow eyebrow-light">Your health, clearly explained</span>
            <h2>Start with what you are feeling today.</h2>
            <p>Create a private account, add a report if you have one, and get a calmer next step in minutes.</p>
          </div>
          <Link className="btn btn-cream btn-lg" to={primaryTo}>
            {primaryLabel}
            <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="footer-brand">
          <Logo size={34} />
          <p>MediMe is an educational triage tool, not a medical practice. It does not diagnose or prescribe.</p>
        </div>
        <div className="footer-links">
          <Link to="/login">Log in</Link>
          <Link to="/signup">Create account</Link>
          <span>MediMe v{APP_VERSION} · build {APP_BUILD}</span>
        </div>
      </footer>
    </div>
  );
}
