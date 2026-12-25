import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  FileText,
  ShieldCheck,
  UserRound,
  PhoneCall,
  MessageSquarePlus,
  ChevronRight,
  Clock3,
  MapPin,
  Activity,
  Sparkles,
} from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import UrgencyBadge from '../components/UrgencyBadge.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { EMERGENCY_NOTE, REPORT_STATUS } from '../config.js';
import { firstName, formatDate, formatBytes, truncate } from '../utils/format.js';

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function profileCompletion(profile) {
  if (!profile) return 0;
  const checks = [
    profile.phone,
    profile.dateOfBirth,
    profile.sex,
    profile.bloodGroup,
    profile.allergies?.length,
    profile.emergencyContact?.name,
    profile.emergencyContact?.phone,
  ];
  return Math.round((checks.filter(Boolean).length / checks.length) * 100);
}

export default function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState({ reports: [], consultations: [], profile: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [symptoms, setSymptoms] = useState('');
  const [quickError, setQuickError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [reportsRes, consultationsRes, profileRes] = await Promise.all([
        api.listReports(),
        api.listConsultations(5),
        api.getProfile(),
      ]);
      setData({
        reports: reportsRes.reports || [],
        consultations: consultationsRes.consultations || [],
        profile: profileRes.profile || null,
      });
    } catch (err) {
      setError(err.message || 'Could not load your dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const onQuickCheck = (event) => {
    event.preventDefault();
    if (symptoms.trim().length < 3) {
      setQuickError('Tell us a little more about how you feel.');
      return;
    }
    setQuickError('');
    navigate('/app/consult', { state: { symptoms: symptoms.trim() } });
  };

  const completion = profileCompletion(data.profile);
  const lastConsultation = data.consultations[0];

  return (
    <div className="page dashboard-page">
      <section className="dash-hero">
        <div className="dash-hero-copy">
          <span className="eyebrow">
            <Sparkles size={15} aria-hidden="true" /> Your health space
          </span>
          <h1>
            {greeting()}, {firstName(user?.name)}.
          </h1>
          <p>
            Tell MediMe what is bothering you today. If you have a report, add it so the summary can use the values
            that matter.
          </p>
        </div>

        <form className="quick-check" onSubmit={onQuickCheck}>
          <label htmlFor="quick-symptoms">How are you feeling?</label>
          <div className="quick-check-row">
            <textarea
              id="quick-symptoms"
              rows={2}
              placeholder="e.g. Fever and cough for 2 days, feeling very tired…"
              value={symptoms}
              onChange={(event) => {
                setSymptoms(event.target.value);
                if (quickError) setQuickError('');
              }}
            />
            <button type="submit" className="btn btn-primary">
              Check symptoms <ArrowRight size={17} aria-hidden="true" />
            </button>
          </div>
          {quickError && <p className="field-error">{quickError}</p>}
          <div className="quick-check-links">
            <Link to="/app/consult">
              <MessageSquarePlus size={15} aria-hidden="true" /> Add duration, severity or a report
            </Link>
            <Link to="/app/reports">
              <FileText size={15} aria-hidden="true" /> Upload a report first
            </Link>
          </div>
        </form>
      </section>

      <div className="emergency-strip">
        <span className="emergency-strip-icon">
          <PhoneCall size={19} aria-hidden="true" />
        </span>
        <p>
          <strong>In an emergency:</strong> {EMERGENCY_NOTE}
        </p>
        <a href="tel:108" className="emergency-strip-call">
          Call 108
        </a>
      </div>

      {error && (
        <div className="form-alert form-alert-error" role="alert">
          {error}
          <button type="button" className="btn btn-ghost btn-sm" onClick={load}>
            Try again
          </button>
        </div>
      )}

      {loading ? (
        <div className="dash-skeleton-grid" aria-label="Loading dashboard">
          <div className="skeleton skeleton-stat" />
          <div className="skeleton skeleton-stat" />
          <div className="skeleton skeleton-stat" />
          <div className="skeleton skeleton-stat" />
        </div>
      ) : (
        <>
          <section className="stats-grid" aria-label="Health snapshot">
            <Link to="/app/reports" className="stat-card">
              <span className="stat-icon stat-icon-teal">
                <FileText size={20} aria-hidden="true" />
              </span>
              <div>
                <strong>{data.reports.length}</strong>
                <span>{data.reports.length === 1 ? 'Report saved' : 'Reports saved'}</span>
              </div>
              <ChevronRight size={18} aria-hidden="true" />
            </Link>

            <Link to="/app/history" className="stat-card">
              <span className="stat-icon stat-icon-indigo">
                <Activity size={20} aria-hidden="true" />
              </span>
              <div>
                <strong>{data.consultations.length}</strong>
                <span>Recent consultations</span>
              </div>
              <ChevronRight size={18} aria-hidden="true" />
            </Link>

            <Link to="/app/profile" className="stat-card">
              <span className="stat-icon stat-icon-amber">
                <UserRound size={20} aria-hidden="true" />
              </span>
              <div>
                <strong>{completion}%</strong>
                <span>Health profile complete</span>
              </div>
              <ChevronRight size={18} aria-hidden="true" />
            </Link>

            <Link to={lastConsultation ? `/app/consultations/${lastConsultation.id}` : '/app/consult'} className="stat-card">
              <span className="stat-icon stat-icon-coral">
                <Clock3 size={20} aria-hidden="true" />
              </span>
              <div>
                <strong className="stat-text">
                  {lastConsultation ? lastConsultation.result.urgency.replace('_', ' ') : 'No checks yet'}
                </strong>
                <span>{lastConsultation ? `Last check · ${formatDate(lastConsultation.createdAt)}` : 'Start your first check'}</span>
              </div>
              <ChevronRight size={18} aria-hidden="true" />
            </Link>
          </section>

          <div className="dash-columns">
            <section className="card recent-card">
              <div className="card-head">
                <div>
                  <span className="card-kicker">Health timeline</span>
                  <h2>Recent consultations</h2>
                </div>
                <Link to="/app/history" className="text-link">
                  View all <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </div>

              {data.consultations.length === 0 ? (
                <EmptyState
                  icon={MessageSquarePlus}
                  title="No consultations yet"
                  text="Your first check will appear here with its urgency and possible causes."
                  action={
                    <Link to="/app/consult" className="btn btn-primary btn-sm">
                      Start a consultation
                    </Link>
                  }
                />
              ) : (
                <ul className="consult-list">
                  {data.consultations.map((item) => {
                    const top = item.result.possibleConditions?.[0];
                    return (
                      <li key={item.id}>
                        <Link to={`/app/consultations/${item.id}`} className="consult-row">
                          <div className="consult-row-main">
                            <div className="consult-row-top">
                              <UrgencyBadge urgency={item.result.urgency} size="sm" />
                              <span className="consult-date">{formatDate(item.createdAt)}</span>
                            </div>
                            <strong>{truncate(item.symptoms, 110)}</strong>
                            <span className="consult-sub">
                              {top ? `Possible: ${top.name}` : 'No possible condition listed'}
                            </span>
                          </div>
                          <ChevronRight size={19} aria-hidden="true" />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <section className="card profile-snapshot">
              <div className="card-head">
                <div>
                  <span className="card-kicker">Context for safer triage</span>
                  <h2>Health profile</h2>
                </div>
                <Link to="/app/profile" className="text-link">
                  Edit <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </div>

              <div className="completion-block">
                <div className="completion-top">
                  <span>Profile completeness</span>
                  <strong>{completion}%</strong>
                </div>
                <div className="progress-track" role="progressbar" aria-valuenow={completion} aria-valuemin="0" aria-valuemax="100">
                  <span style={{ width: `${completion}%` }} />
                </div>
                <p>
                  {completion < 70
                    ? 'Add your age, sex, allergies and conditions so the triage can be more careful.'
                    : 'Your profile gives MediMe useful context. You can edit it any time.'}
                </p>
              </div>

              <dl className="snapshot-list">
                <div>
                  <dt>Age</dt>
                  <dd>{data.profile?.ageYears !== null && data.profile?.ageYears !== undefined ? `${data.profile.ageYears} years` : 'Not added'}</dd>
                </div>
                <div>
                  <dt>Blood group</dt>
                  <dd>{data.profile?.bloodGroup || 'Not added'}</dd>
                </div>
                <div>
                  <dt>Allergies</dt>
                  <dd>{data.profile?.allergies?.length ? data.profile.allergies.join(', ') : 'None recorded'}</dd>
                </div>
                <div>
                  <dt>Conditions</dt>
                  <dd>{data.profile?.chronicConditions?.length ? data.profile.chronicConditions.join(', ') : 'None recorded'}</dd>
                </div>
              </dl>

              <div className="snapshot-note">
                <ShieldCheck size={17} aria-hidden="true" />
                <span>Your profile and reports are visible only to your account.</span>
              </div>
            </section>
          </div>

          <section className="card reports-preview">
            <div className="card-head">
              <div>
                <span className="card-kicker">Your documents</span>
                <h2>Reports</h2>
              </div>
              <Link to="/app/reports" className="text-link">
                Manage reports <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>

            {data.reports.length === 0 ? (
              <EmptyState
                icon={FileText}
                title="No reports yet"
                text="Upload a blood test, scan report or discharge summary. MediMe reads the text and keeps it with your timeline."
                action={
                  <Link to="/app/reports" className="btn btn-primary btn-sm">
                    Upload a report
                  </Link>
                }
              />
            ) : (
              <ul className="mini-report-list">
                {data.reports.slice(0, 3).map((report) => {
                  const status = REPORT_STATUS[report.extractionStatus] || REPORT_STATUS.needs_text;
                  return (
                    <li key={report.id}>
                      <Link to="/app/reports" className="mini-report-row">
                        <span className="mini-report-icon">
                          <FileText size={18} aria-hidden="true" />
                        </span>
                        <div>
                          <strong>{report.title}</strong>
                          <span>
                            {formatDate(report.reportDate || report.createdAt)} · {formatBytes(report.fileSize)}
                          </span>
                        </div>
                        <span className={`status-pill status-${status.tone}`}>{status.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="card nearby-teaser">
            <div>
              <span className="card-kicker">After your consultation</span>
              <h2>Find hospitals, clinics and pharmacies nearby</h2>
              <p>
                Use your location to see care options sorted by distance, plus a specialist search based on your
                suggested next step.
              </p>
            </div>
            <Link to="/app/nearby" className="btn btn-secondary">
              <MapPin size={17} aria-hidden="true" /> Find care near me
            </Link>
          </section>
        </>
      )}
    </div>
  );
}
