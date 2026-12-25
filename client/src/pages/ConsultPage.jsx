import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  FileText,
  ShieldCheck,
  Stethoscope,
  LockKeyhole,
  Sparkles,
  Check,
  Upload,
  PhoneCall,
  ClipboardList,
  Clock3,
} from 'lucide-react';
import { api } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';
import { DURATION_OPTIONS, MAX_REPORT_SELECTION, SEVERITY_LABELS, SYMPTOM_EXAMPLES } from '../config.js';
import { formatDate } from '../utils/format.js';

const LOADING_STAGES = [
  'Reading your reports',
  'Checking for emergency warning signs',
  'Looking at your health history',
  'Preparing questions for your doctor',
];

export default function ConsultPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { push } = useToast();

  const [symptoms, setSymptoms] = useState(location.state?.symptoms || '');
  const [duration, setDuration] = useState('not_sure');
  const [severity, setSeverity] = useState(5);
  const [reports, setReports] = useState([]);
  const [loadingReports, setLoadingReports] = useState(true);
  const [reportsError, setReportsError] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [includeHistory, setIncludeHistory] = useState(true);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [stage, setStage] = useState(0);

  useEffect(() => {
    let active = true;
    api
      .listReports()
      .then((data) => {
        if (!active) return;
        const list = data.reports || [];
        setReports(list);
        setSelectedIds(list.slice(0, MAX_REPORT_SELECTION).map((report) => report.id));
      })
      .catch((err) => {
        if (active) setReportsError(err.message || 'Could not load your reports.');
      })
      .finally(() => {
        if (active) setLoadingReports(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!submitting) return undefined;
    setStage(0);
    const timer = setInterval(() => {
      setStage((current) => (current + 1) % LOADING_STAGES.length);
    }, 1600);
    return () => clearInterval(timer);
  }, [submitting]);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const toggleReport = (id) => {
    setSelectedIds((current) => {
      if (current.includes(id)) return current.filter((item) => item !== id);
      if (current.length >= MAX_REPORT_SELECTION) {
        push(`You can use up to ${MAX_REPORT_SELECTION} reports in one consultation.`, 'info');
        return current;
      }
      return [...current, id];
    });
  };

  const addExample = (example) => {
    setSymptoms((current) => {
      const trimmed = current.trim();
      if (!trimmed) return example;
      if (trimmed.toLowerCase().includes(example.toLowerCase())) return current;
      return `${trimmed}${/[.!?]$/.test(trimmed) ? ' ' : '. '}${example}`;
    });
    if (error) setError('');
  };

  const onSubmit = async (event) => {
    event.preventDefault();
    setError('');
    if (symptoms.trim().length < 3) {
      setError('Please describe your symptoms in a little more detail.');
      return;
    }
    setSubmitting(true);
    try {
      const data = await api.createConsultation({
        symptoms: symptoms.trim(),
        duration,
        severity: Number(severity),
        reportIds: selectedIds,
        includeHistory,
      });
      navigate(`/app/consultations/${data.consultation.id}`);
    } catch (err) {
      setError(err.message || 'Could not create your consultation. Please try again.');
      setSubmitting(false);
    }
  };

  return (
    <div className="page consult-page">
      <div className="page-heading">
        <span className="eyebrow">
          <Sparkles size={15} aria-hidden="true" /> New consultation
        </span>
        <h1>What is going on?</h1>
        <p>
          Describe your symptoms in your own words. Add a report if you have one, and MediMe will prepare a cautious
          summary for you and your doctor.
        </p>
      </div>

      <div className="consult-layout">
        <form className="card consult-form" onSubmit={onSubmit}>
          {error && (
            <div className="form-alert form-alert-error" role="alert">
              {error}
            </div>
          )}

          <section className="form-section">
            <div className="form-section-head">
              <span className="form-step">1</span>
              <div>
                <h2>Describe your symptoms</h2>
                <p>Include what you feel, where it is and anything that makes it better or worse.</p>
              </div>
            </div>

            <label className="sr-only" htmlFor="symptoms">
              Your symptoms
            </label>
            <textarea
              id="symptoms"
              className="symptoms-input"
              rows={6}
              maxLength={3000}
              placeholder="e.g. I have had a fever for two days, a dry cough and a sore throat. I feel very tired and my head aches…"
              value={symptoms}
              onChange={(event) => {
                setSymptoms(event.target.value);
                if (error) setError('');
              }}
            />
            <div className="field-meta">
              <span>Do not include your name, phone number or other personal details in this box.</span>
              <span>{symptoms.length}/3000</span>
            </div>

            <div className="example-chips" aria-label="Example symptoms">
              <span>Try an example:</span>
              {SYMPTOM_EXAMPLES.map((example) => (
                <button key={example} type="button" className="chip" onClick={() => addExample(example)}>
                  {example}
                </button>
              ))}
            </div>
          </section>

          <section className="form-section">
            <div className="form-section-head">
              <span className="form-step">2</span>
              <div>
                <h2>How long and how strong?</h2>
                <p>These two details help separate a mild, short-lived problem from something that needs review.</p>
              </div>
            </div>

            <div className="two-col">
              <label className="field">
                <span>How long have you had this?</span>
                <select value={duration} onChange={(event) => setDuration(event.target.value)}>
                  {DURATION_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>

              <div className="field severity-field">
                <span>How severe does it feel?</span>
                <div className="severity-value">
                  <strong>{severity}/10</strong>
                  <span>{SEVERITY_LABELS[severity]}</span>
                </div>
                <input
                  type="range"
                  min="1"
                  max="10"
                  step="1"
                  value={severity}
                  onChange={(event) => setSeverity(Number(event.target.value))}
                  aria-label="Severity from 1 to 10"
                  style={{ '--fill': `${((severity - 1) / 9) * 100}%` }}
                />
                <div className="range-labels">
                  <span>Mild</span>
                  <span>Severe</span>
                </div>
              </div>
            </div>
          </section>

          <section className="form-section">
            <div className="form-section-head">
              <span className="form-step">3</span>
              <div>
                <h2>Add reports to this check</h2>
                <p>
                  Selected reports are read for extra context. Up to {MAX_REPORT_SELECTION} reports can be used in one
                  consultation.
                </p>
              </div>
            </div>

            {loadingReports ? (
              <div className="report-picker-loading">
                <span className="spinner spinner-dark" aria-hidden="true" /> Loading your reports…
              </div>
            ) : reportsError ? (
              <div className="form-alert form-alert-error">
                {reportsError}{' '}
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => window.location.reload()}>
                  Reload
                </button>
              </div>
            ) : reports.length === 0 ? (
              <div className="inline-callout">
                <Upload size={20} aria-hidden="true" />
                <div>
                  <strong>No reports uploaded yet</strong>
                  <p>You can still continue. If you have a blood test or scan, upload it and come back.</p>
                </div>
                <Link to="/app/reports" className="btn btn-secondary btn-sm">
                  Upload a report
                </Link>
              </div>
            ) : (
              <>
                <div className="report-picker">
                  {reports.map((report) => {
                    const checked = selectedSet.has(report.id);
                    const disabled = !checked && selectedIds.length >= MAX_REPORT_SELECTION;
                    return (
                      <label
                        key={report.id}
                        className={`report-option ${checked ? 'is-checked' : ''} ${disabled ? 'is-disabled' : ''}`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={disabled}
                          onChange={() => toggleReport(report.id)}
                        />
                        <span className="report-check" aria-hidden="true">
                          {checked && <Check size={14} />}
                        </span>
                        <span className="report-option-icon" aria-hidden="true">
                          <FileText size={18} />
                        </span>
                        <span className="report-option-text">
                          <strong>{report.title}</strong>
                          <small>
                            {formatDate(report.reportDate || report.createdAt)} ·{' '}
                            {report.hasText ? 'Text ready' : 'No readable text yet'}
                          </small>
                        </span>
                      </label>
                    );
                  })}
                </div>
                <p className="field-hint">
                  {selectedIds.length} of {reports.length} selected. Reports without readable text can still be
                  attached to your doctor visit, but they add no context here.
                </p>
              </>
            )}
          </section>

          <section className="form-section">
            <div className="form-section-head">
              <span className="form-step">4</span>
              <div>
                <h2>Use my health history</h2>
                <p>
                  Your profile, allergies and last five consultations can help spot patterns such as a recurring
                  problem.
                </p>
              </div>
            </div>
            <label className="switch-row">
              <input
                type="checkbox"
                checked={includeHistory}
                onChange={(event) => setIncludeHistory(event.target.checked)}
              />
              <span className="switch" aria-hidden="true" />
              <span>
                <strong>Include my profile and past consultations</strong>
                <small>Recommended. You can turn this off for this check.</small>
              </span>
            </label>
          </section>

          <div className="consult-submit-row">
            <button type="submit" className="btn btn-primary btn-lg" disabled={submitting}>
              {submitting ? (
                <>
                  <span className="spinner" aria-hidden="true" /> Preparing your summary…
                </>
              ) : (
                <>
                  Get my consultation summary <ArrowRight size={18} aria-hidden="true" />
                </>
              )}
            </button>
            <p>
              <ShieldCheck size={15} aria-hidden="true" /> MediMe does not diagnose or prescribe. For emergencies,
              call 108 or 112.
            </p>
          </div>
        </form>

        <aside className="consult-aside">
          <div className="card aside-card">
            <span className="card-kicker">What you will get</span>
            <h2>A clear, cautious summary</h2>
            <ul className="aside-list">
              <li>
                <ClipboardList size={18} aria-hidden="true" />
                <span>
                  <strong>Possible causes</strong> to discuss with a clinician, not a diagnosis
                </span>
              </li>
              <li>
                <Clock3 size={18} aria-hidden="true" />
                <span>
                  <strong>An urgency level</strong> from self-care to emergency
                </span>
              </li>
              <li>
                <Stethoscope size={18} aria-hidden="true" />
                <span>
                  <strong>Precautions, tests and doctor questions</strong> you can take to your visit
                </span>
              </li>
              <li>
                <FileText size={18} aria-hidden="true" />
                <span>
                  <strong>Values from your reports</strong> that may be worth discussing
                </span>
              </li>
            </ul>
          </div>

          <div className="card aside-card aside-card-emergency">
            <span className="aside-emergency-icon">
              <PhoneCall size={20} aria-hidden="true" />
            </span>
            <h2>If this is an emergency</h2>
            <p>
              Chest pain, difficulty breathing, fainting, one-sided weakness, slurred speech or heavy bleeding need
              emergency care now. Do not wait for this form.
            </p>
            <div className="emergency-numbers">
              <a href="tel:108">Call 108</a>
              <a href="tel:112">Call 112</a>
            </div>
          </div>

          <div className="card aside-card aside-card-quiet">
            <LockKeyhole size={19} aria-hidden="true" />
            <p>
              <strong>Your privacy.</strong> Your symptoms and reports are stored in your account and used only to
              prepare your consultations. They are not shown to other users.
            </p>
          </div>
        </aside>
      </div>

      {submitting &&
        createPortal(
          <div className="consult-loading" role="status" aria-live="polite">
            <div className="consult-loading-card">
              <span className="pulse-loader" aria-hidden="true">
                <span />
                <span />
                <span />
              </span>
              <h2>Preparing your summary</h2>
              <p key={stage}>{LOADING_STAGES[stage]}…</p>
              <small>This can take a few seconds, especially when a report is being read.</small>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
