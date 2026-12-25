import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Printer,
  MapPin,
  ShieldAlert,
  PhoneCall,
  CheckCircle2,
  AlertTriangle,
  Info,
  Sparkles,
  Stethoscope,
  FileText,
  FlaskConical,
  MessageCircle,
  ShieldCheck,
  Siren,
  Clock3,
  CalendarDays,
  Leaf,
  ChevronRight,
} from 'lucide-react';
import { api } from '../api/client.js';
import UrgencyBadge from '../components/UrgencyBadge.jsx';
import {
  DURATION_OPTIONS,
  LIKELIHOOD_LABELS,
  SEVERITY_LABELS,
  URGENCY_META,
} from '../config.js';
import { formatDate, formatDateTime, titleCase } from '../utils/format.js';

const URGENCY_ICONS = {
  emergency: Siren,
  urgent: Clock3,
  routine: CalendarDays,
  self_care: Leaf,
};

function ListBlock({ title, icon: Icon, items, tone = 'default', emptyText }) {
  return (
    <section className={`card result-card list-card list-card-${tone}`}>
      <div className="result-card-head">
        <span className="result-card-icon">
          <Icon size={19} aria-hidden="true" />
        </span>
        <h2>{title}</h2>
      </div>
      {items?.length ? (
        <ul className="result-list">
          {items.map((item, index) => (
            <li key={`${title}-${index}`}>
              <span className="list-marker" aria-hidden="true">
                {index + 1}
              </span>
              <span>{item}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted-text">{emptyText || 'Nothing specific to add here.'}</p>
      )}
    </section>
  );
}

export default function ConsultationResultPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [consultation, setConsultation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.getConsultation(id);
      setConsultation(data.consultation);
    } catch (err) {
      setError(err.message || 'Could not load this consultation.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return (
      <div className="page">
        <div className="loading-card">
          <span className="spinner spinner-dark" aria-hidden="true" />
          <p>Loading your consultation summary…</p>
        </div>
      </div>
    );
  }

  if (error || !consultation) {
    return (
      <div className="page">
        <div className="card error-card">
          <AlertTriangle size={24} aria-hidden="true" />
          <h1>We could not open this summary</h1>
          <p>{error || 'The consultation was not found.'}</p>
          <div className="error-card-actions">
            <button type="button" className="btn btn-primary" onClick={load}>
              Try again
            </button>
            <Link to="/app/history" className="btn btn-secondary">
              Back to history
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const { result } = consultation;
  const meta = URGENCY_META[result.urgency] || URGENCY_META.routine;
  const UrgencyIcon = URGENCY_ICONS[result.urgency] || CalendarDays;
  const durationLabel = DURATION_OPTIONS.find((option) => option.value === consultation.duration)?.label || 'Not sure';
  const isEmergency = result.urgency === 'emergency';
  const nearbyQuery = new URLSearchParams({
    specialty: result.recommendedSpecialist || 'General Physician',
    consultation: consultation.id,
  });
  if (isEmergency) nearbyQuery.set('type', 'hospital');

  const onFindCare = () => {
    navigate(`/app/nearby?${nearbyQuery.toString()}`);
  };

  return (
    <div className="page result-page">
      <div className="result-top no-print">
        <Link to="/app/history" className="back-link">
          <ArrowLeft size={17} aria-hidden="true" /> Back to history
        </Link>
        <div className="result-actions">
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => window.print()}>
            <Printer size={16} aria-hidden="true" /> Print / save PDF
          </button>
        </div>
      </div>

      <section className={`result-hero result-hero-${result.urgency}`}>
        <div className="result-hero-main">
          <span className="result-hero-icon">
            <UrgencyIcon size={26} aria-hidden="true" />
          </span>
          <div>
            <div className="result-hero-badges">
              <UrgencyBadge urgency={result.urgency} />
              <span className="soft-pill">Not a diagnosis</span>
            </div>
            <h1>{meta.headline}</h1>
            <p className="result-reason">{result.urgencyReason}</p>
          </div>
        </div>

        {isEmergency && (
          <div className="result-emergency-actions">
            <a href="tel:108" className="btn btn-emergency">
              <PhoneCall size={18} aria-hidden="true" /> Call 108
            </a>
            <a href="tel:112" className="btn btn-emergency-outline">
              <PhoneCall size={18} aria-hidden="true" /> Call 112
            </a>
          </div>
        )}

        <dl className="result-meta">
          <div>
            <dt>Checked on</dt>
            <dd>{formatDateTime(consultation.createdAt)}</dd>
          </div>
          <div>
            <dt>Duration</dt>
            <dd>{durationLabel}</dd>
          </div>
          <div>
            <dt>Severity</dt>
            <dd>
              {consultation.severity}/10 · {SEVERITY_LABELS[consultation.severity] || ''}
            </dd>
          </div>
          <div>
            <dt>Suggested next step</dt>
            <dd>{result.recommendedSpecialist}</dd>
          </div>
        </dl>
      </section>

      {result.aiStatus === 'demo' && (
        <div className="ai-notice ai-notice-info">
          <Info size={18} aria-hidden="true" />
          <p>
            <strong>Demo triage.</strong> No AI provider is configured, so this summary comes from MediMe’s
            rule-based safety engine. Add an AI key on the server to enable the language-model summary.
          </p>
        </div>
      )}
      {result.aiStatus === 'fallback' && (
        <div className="ai-notice ai-notice-warn">
          <AlertTriangle size={18} aria-hidden="true" />
          <p>
            <strong>AI summary unavailable.</strong> {result.aiNotice || 'Showing rule-based guidance instead.'}
          </p>
        </div>
      )}
      {result.aiStatus === 'ai' && (
        <div className="ai-notice ai-notice-ok">
          <Sparkles size={18} aria-hidden="true" />
          <p>
            <strong>AI-assisted summary.</strong> The language-model draft was checked against MediMe’s safety rules;
            urgency can only be raised, never lowered.
          </p>
        </div>
      )}

      <section className="card result-card summary-card">
        <div className="result-card-head">
          <span className="result-card-icon">
            <FileText size={19} aria-hidden="true" />
          </span>
          <h2>What this may mean</h2>
        </div>
        <p className="result-summary">{result.summary}</p>
        <div className="result-symptom-box">
          <span>What you shared</span>
          <p>{consultation.symptoms}</p>
        </div>
        {consultation.reportIds?.length > 0 && (
          <div className="result-used-reports">
            <span>Reports used</span>
            <div className="used-report-pills">
              {consultation.reportIds.map((report) => (
                <span key={report.id} className="used-report-pill">
                  <FileText size={14} aria-hidden="true" /> {report.title || 'Report'}
                </span>
              ))}
            </div>
          </div>
        )}
      </section>

      <section className="card result-card conditions-card">
        <div className="result-card-head result-card-head-split">
          <div className="result-card-head-left">
            <span className="result-card-icon">
              <Stethoscope size={19} aria-hidden="true" />
            </span>
            <h2>Possible causes to discuss</h2>
          </div>
          <span className="soft-pill">Possibilities, not a diagnosis</span>
        </div>

        {result.possibleConditions?.length ? (
          <div className="condition-grid">
            {result.possibleConditions.map((condition, index) => (
              <article key={`${condition.name}-${index}`} className={`condition-item condition-${condition.likelihood}`}>
                <div className="condition-top">
                  <span className="condition-index">{String(index + 1).padStart(2, '0')}</span>
                  <span className={`likelihood-pill likelihood-${condition.likelihood}`}>
                    {LIKELIHOOD_LABELS[condition.likelihood] || titleCase(condition.likelihood)}
                  </span>
                </div>
                <h3>{condition.name}</h3>
                <p>{condition.whyItFits}</p>
              </article>
            ))}
          </div>
        ) : (
          <p className="muted-text">No specific possibility was listed. A clinician can assess you in person.</p>
        )}
        <p className="fine-print">
          These are possibilities based on the words you shared and any reports attached. Only a clinician who examines
          you can decide what is actually going on.
        </p>
      </section>

      {result.redFlags?.length > 0 && (
        <section className="card result-card redflag-card">
          <div className="result-card-head">
            <span className="result-card-icon result-card-icon-danger">
              <AlertTriangle size={19} aria-hidden="true" />
            </span>
            <h2>Warning signs found in what you shared</h2>
          </div>
          <ul className="redflag-list">
            {result.redFlags.map((flag) => (
              <li key={flag}>
                <AlertTriangle size={16} aria-hidden="true" /> {flag}
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="result-grid">
        <ListBlock
          title="What to do next"
          icon={CheckCircle2}
          items={result.careNextSteps}
          tone={isEmergency ? 'emergency' : 'primary'}
          emptyText="No specific next steps were listed. If you feel unwell, contact a clinician."
        />
        <ListBlock
          title="Precautions"
          icon={ShieldCheck}
          items={result.precautions}
          emptyText="No specific precautions were listed. Avoid self-medicating and watch for worsening symptoms."
        />
      </div>

      <div className="result-grid">
        <ListBlock
          title="Questions for your doctor"
          icon={MessageCircle}
          items={result.doctorQuestions}
          emptyText="No questions were listed. Ask what could be causing your symptoms and which warning signs to watch."
        />
        <ListBlock
          title="Tests a clinician may consider"
          icon={FlaskConical}
          items={result.suggestedTests}
          emptyText="No specific tests were listed. A clinician will decide whether any test is needed."
        />
      </div>

      <section className="card result-card highlights-card">
        <div className="result-card-head">
          <span className="result-card-icon">
            <FlaskConical size={19} aria-hidden="true" />
          </span>
          <h2>Values from your reports</h2>
        </div>
        {result.reportHighlights?.length ? (
          <>
            <ul className="highlight-list">
              {result.reportHighlights.map((item) => (
                <li key={`${item.label}-${item.value}`}>
                  <div className="highlight-main">
                    <span className="highlight-label">{item.label}</span>
                    <strong>{item.value}</strong>
                  </div>
                  <span className={`flag-pill flag-${item.flag}`}>{titleCase(item.flag)}</span>
                  <p>{item.note}</p>
                </li>
              ))}
            </ul>
            <p className="fine-print">
              These are reading aids, not an interpretation. Reference ranges differ between labs and by age and sex.
              Always ask your clinician what a value means for you.
            </p>
          </>
        ) : (
          <p className="muted-text">
            {consultation.reportIds?.length
              ? 'No common lab values were picked out from the attached reports. Your doctor can still read the full report.'
              : 'No reports were attached to this consultation. Upload a report to add values here next time.'}
          </p>
        )}
      </section>

      <section className="card result-card prescription-card">
        <div className="prescription-icon">
          <ShieldAlert size={24} aria-hidden="true" />
        </div>
        <div>
          <span className="card-kicker">Prescription</span>
          <h2>No prescription is generated here</h2>
          <p>
            Only a registered medical practitioner who has examined you can prescribe medicines. MediMe does not name
            drugs, suggest doses or tell you to start or stop any treatment.
          </p>
          <p className="prescription-next">
            <strong>What to do instead:</strong> take this summary and your reports to a licensed doctor. They can
            confirm what is going on and decide whether any medicine is needed.
          </p>
        </div>
      </section>

      <section className="result-care-cta no-print">
        <div className="result-care-copy">
          <span className="result-care-icon">
            <MapPin size={24} aria-hidden="true" />
          </span>
          <div>
            <h2>{isEmergency ? 'Find the nearest hospital' : `Find a ${result.recommendedSpecialist} near you`}</h2>
            <p>
              {isEmergency
                ? 'Call 108 or 112 first. If someone is driving you, choose the nearest emergency department.'
                : 'See hospitals, clinics and pharmacies nearby, sorted by distance, with directions and call links.'}
            </p>
          </div>
        </div>
        <button type="button" className="btn btn-primary btn-lg" onClick={onFindCare}>
          <MapPin size={18} aria-hidden="true" /> {isEmergency ? 'Find nearest hospital' : 'Find care near me'}
          <ChevronRight size={18} aria-hidden="true" />
        </button>
      </section>

      <div className="result-footer-actions no-print">
        <Link to="/app/consult" className="btn btn-secondary">
          Start a new consultation
        </Link>
        <Link to="/app/history" className="btn btn-ghost">
          View all consultations
        </Link>
      </div>

      <p className="result-disclaimer">{result.disclaimer}</p>
    </div>
  );
}
