import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, History, MessageSquarePlus, Trash2, Filter } from 'lucide-react';
import { api } from '../api/client.js';
import UrgencyBadge from '../components/UrgencyBadge.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Modal from '../components/Modal.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { URGENCY_META } from '../config.js';
import { formatDateTime, truncate } from '../utils/format.js';

export default function HistoryPage() {
  const { push } = useToast();
  const [consultations, setConsultations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.listConsultations(50);
      setConsultations(data.consultations || []);
    } catch (err) {
      setError(err.message || 'Could not load your consultations.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    if (filter === 'all') return consultations;
    return consultations.filter((item) => item.result.urgency === filter);
  }, [consultations, filter]);

  const counts = useMemo(() => {
    const base = { all: consultations.length };
    for (const key of Object.keys(URGENCY_META)) {
      base[key] = consultations.filter((item) => item.result.urgency === key).length;
    }
    return base;
  }, [consultations]);

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteConsultation(deleteTarget.id);
      setConsultations((items) => items.filter((item) => item.id !== deleteTarget.id));
      push('Consultation deleted.');
      setDeleteTarget(null);
    } catch (err) {
      push(err.message || 'Could not delete the consultation.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="page history-page">
      <div className="page-heading page-heading-row">
        <div>
          <span className="eyebrow">
            <History size={15} aria-hidden="true" /> Health timeline
          </span>
          <h1>Your consultations</h1>
          <p>Every check is saved here so future summaries can notice patterns and recurring problems.</p>
        </div>
        <Link to="/app/consult" className="btn btn-primary">
          <MessageSquarePlus size={17} aria-hidden="true" /> New consultation
        </Link>
      </div>

      <div className="history-toolbar">
        <div className="filter-tabs" role="tablist" aria-label="Filter consultations by urgency">
          {['all', 'emergency', 'urgent', 'routine', 'self_care'].map((key) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={filter === key}
              className={`filter-tab ${filter === key ? 'is-active' : ''} ${key !== 'all' ? `filter-${key}` : ''}`}
              onClick={() => setFilter(key)}
            >
              {key === 'all' ? 'All' : URGENCY_META[key].label}
              <span>{counts[key] ?? 0}</span>
            </button>
          ))}
        </div>
        <span className="history-count">
          <Filter size={15} aria-hidden="true" /> Showing {filtered.length} of {consultations.length}
        </span>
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
        <div className="history-list" aria-label="Loading consultations">
          {[0, 1, 2].map((item) => (
            <div key={item} className="skeleton skeleton-history" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={History}
            title={consultations.length ? 'No consultations with this urgency' : 'No consultations yet'}
            text={
              consultations.length
                ? 'Try another filter to see the rest of your timeline.'
                : 'Start a consultation and your summary will be saved here automatically.'
            }
            action={
              consultations.length ? (
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setFilter('all')}>
                  Show all
                </button>
              ) : (
                <Link to="/app/consult" className="btn btn-primary btn-sm">
                  Start a consultation
                </Link>
              )
            }
          />
        </div>
      ) : (
        <ul className="history-list">
          {filtered.map((item) => {
            const top = item.result.possibleConditions?.[0];
            return (
              <li key={item.id} className={`history-card history-${item.result.urgency}`}>
                <div className="history-card-main">
                  <div className="history-card-top">
                    <UrgencyBadge urgency={item.result.urgency} size="sm" />
                    <span className="history-date">{formatDateTime(item.createdAt)}</span>
                  </div>
                  <Link to={`/app/consultations/${item.id}`} className="history-link">
                    <h2>{truncate(item.symptoms, 180)}</h2>
                  </Link>
                  <p className="history-sub">
                    {top ? `Possible: ${top.name}` : 'No possible condition listed'} · Severity {item.severity}/10
                    {item.reportIds?.length ? ` · ${item.reportIds.length} report${item.reportIds.length === 1 ? '' : 's'}` : ''}
                  </p>
                </div>
                <div className="history-card-actions">
                  <Link to={`/app/consultations/${item.id}`} className="btn btn-secondary btn-sm">
                    Open summary <ArrowRight size={15} aria-hidden="true" />
                  </Link>
                  <button
                    type="button"
                    className="icon-button icon-button-danger"
                    onClick={() => setDeleteTarget(item)}
                    aria-label="Delete consultation"
                    title="Delete consultation"
                  >
                    <Trash2 size={17} />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        title="Delete this consultation?"
      >
        <p className="modal-text">
          This removes the summary from your health timeline. It cannot be undone. Your reports stay in your account.
        </p>
        {deleteTarget && (
          <div className="modal-quote">
            <UrgencyBadge urgency={deleteTarget.result.urgency} size="sm" />
            <span>{truncate(deleteTarget.symptoms, 140)}</span>
          </div>
        )}
        <div className="modal-actions">
          <button type="button" className="btn btn-secondary" onClick={() => setDeleteTarget(null)} disabled={deleting}>
            Keep it
          </button>
          <button type="button" className="btn btn-danger" onClick={confirmDelete} disabled={deleting}>
            {deleting ? 'Deleting…' : 'Delete consultation'}
          </button>
        </div>
      </Modal>
    </div>
  );
}
