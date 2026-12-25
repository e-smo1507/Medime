import { useCallback, useEffect, useRef, useState } from 'react';
import {
  UploadCloud,
  FileText,
  Download,
  Trash2,
  Eye,
  AlertTriangle,
  CheckCircle2,
  FileUp,
  Info,
  Save,
} from 'lucide-react';
import { api } from '../api/client.js';
import Modal from '../components/Modal.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { CATEGORY_LABELS, REPORT_STATUS } from '../config.js';
import { formatBytes, formatDate, formatDateTime, titleCase, truncate } from '../utils/format.js';

const MAX_FILE_MB = 10;

function titleFromFilename(name) {
  return String(name || 'Report').replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim().slice(0, 120) || 'Report';
}

export default function ReportsPage() {
  const { push } = useToast();
  const fileInputRef = useRef(null);

  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [file, setFile] = useState(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('lab');
  const [reportDate, setReportDate] = useState('');
  const [notes, setNotes] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [uploadError, setUploadError] = useState('');

  const [detailOpen, setDetailOpen] = useState(false);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailNotes, setDetailNotes] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const data = await api.listReports();
      setReports(data.reports || []);
    } catch (err) {
      setLoadError(err.message || 'Could not load your reports.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const resetUpload = () => {
    setFile(null);
    setTitle('');
    setCategory('lab');
    setReportDate('');
    setNotes('');
    setProgress(0);
    setUploadError('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const chooseFile = (nextFile) => {
    if (!nextFile) return;
    if (nextFile.size > MAX_FILE_MB * 1024 * 1024) {
      setUploadError(`That file is ${formatBytes(nextFile.size)}. Please upload a file under ${MAX_FILE_MB} MB.`);
      return;
    }
    setUploadError('');
    setFile(nextFile);
    if (!title.trim()) setTitle(titleFromFilename(nextFile.name));
  };

  const onDrop = (event) => {
    event.preventDefault();
    setDragActive(false);
    chooseFile(event.dataTransfer.files?.[0]);
  };

  const onUpload = async (event) => {
    event.preventDefault();
    if (!file) {
      setUploadError('Please choose a report file first.');
      return;
    }
    setUploading(true);
    setUploadError('');
    setProgress(0);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('title', title.trim() || titleFromFilename(file.name));
      formData.append('category', category);
      formData.append('reportDate', reportDate);
      formData.append('notes', notes.trim());
      const data = await api.uploadReport(formData, setProgress);
      setReports((items) => [data.report, ...items]);
      push(data.report.extractionStatus === 'extracted' ? 'Report uploaded and read.' : 'Report uploaded.');
      resetUpload();
      setDetail(data.report);
      setDetailNotes(data.report.notes || '');
      setDetailOpen(true);
    } catch (err) {
      setUploadError(err.message || 'Upload failed. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  const openDetail = async (report) => {
    setDetailOpen(true);
    setDetail(report);
    setDetailNotes(report.notes || '');
    setDetailLoading(true);
    try {
      const data = await api.getReport(report.id);
      setDetail(data.report);
      setDetailNotes(data.report.notes || '');
    } catch (err) {
      push(err.message || 'Could not load the report.', 'error');
      setDetailOpen(false);
    } finally {
      setDetailLoading(false);
    }
  };

  const closeDetail = () => {
    if (savingNotes) return;
    setDetailOpen(false);
    setDetail(null);
  };

  const saveNotes = async () => {
    if (!detail) return;
    setSavingNotes(true);
    try {
      const data = await api.updateReport(detail.id, { notes: detailNotes });
      setDetail(data.report);
      setReports((items) =>
        items.map((item) =>
          item.id === data.report.id
            ? {
                ...item,
                notes: data.report.notes,
                extractionStatus: data.report.extractionStatus,
                extractionNote: data.report.extractionNote,
                hasText: data.report.hasText,
                extractedPreview: data.report.extractedPreview,
              }
            : item
        )
      );
      push('Report notes saved.');
    } catch (err) {
      push(err.message || 'Could not save notes.', 'error');
    } finally {
      setSavingNotes(false);
    }
  };

  const download = async (report) => {
    try {
      await api.downloadReport(report.id, report.originalName || `${report.title}.pdf`);
    } catch (err) {
      push(err.message || 'Could not download the file.', 'error');
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteReport(deleteTarget.id);
      setReports((items) => items.filter((item) => item.id !== deleteTarget.id));
      push('Report deleted.');
      setDeleteTarget(null);
      if (detail?.id === deleteTarget.id) {
        setDetailOpen(false);
        setDetail(null);
      }
    } catch (err) {
      push(err.message || 'Could not delete the report.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="page reports-page">
      <div className="page-heading">
        <span className="eyebrow">
          <FileText size={15} aria-hidden="true" /> Health records
        </span>
        <h1>Your reports</h1>
        <p>
          Upload a blood test, scan, prescription or discharge summary. MediMe reads the text, keeps the original file
          and uses selected reports in your consultations.
        </p>
      </div>

      <div className="reports-layout">
        <form className="card upload-card" onSubmit={onUpload}>
          <div className="card-head">
            <div>
              <span className="card-kicker">Add a document</span>
              <h2>Upload a report</h2>
            </div>
            <span className="soft-pill">PDF · DOCX · TXT · Images</span>
          </div>

          {uploadError && (
            <div className="form-alert form-alert-error" role="alert">
              {uploadError}
            </div>
          )}

          <label
            className={`dropzone ${dragActive ? 'is-drag' : ''} ${file ? 'has-file' : ''}`}
            onDragOver={(event) => {
              event.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={onDrop}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx,.txt,.csv,.png,.jpg,.jpeg,.webp"
              onChange={(event) => chooseFile(event.target.files?.[0])}
            />
            {file ? (
              <>
                <span className="dropzone-icon dropzone-icon-ready">
                  <CheckCircle2 size={26} aria-hidden="true" />
                </span>
                <strong>{file.name}</strong>
                <span>{formatBytes(file.size)} · click to choose a different file</span>
              </>
            ) : (
              <>
                <span className="dropzone-icon">
                  <UploadCloud size={28} aria-hidden="true" />
                </span>
                <strong>Drop your report here, or click to browse</strong>
                <span>Up to {MAX_FILE_MB} MB. Text-based PDFs and DOCX work best; images are read in English.</span>
              </>
            )}
          </label>

          <div className="two-col">
            <label className="field">
              <span>Report title</span>
              <input
                type="text"
                maxLength={120}
                placeholder="e.g. Complete Blood Count"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
              />
            </label>
            <label className="field">
              <span>Category</span>
              <select value={category} onChange={(event) => setCategory(event.target.value)}>
                {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="field">
            <span>Report date (optional)</span>
            <input type="date" value={reportDate} onChange={(event) => setReportDate(event.target.value)} />
          </label>

          <label className="field">
            <span>Notes for your doctor (optional)</span>
            <textarea
              rows={3}
              maxLength={4000}
              placeholder="e.g. Taken during a fever episode. Doctor asked for a repeat test in 2 weeks."
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
            />
            <small className="field-hint">
              If the file cannot be read automatically, these notes become the report’s readable text.
            </small>
          </label>

          {uploading && (
            <div className="upload-progress" role="status">
              <div className="completion-top">
                <span>Uploading and reading your report…</span>
                <strong>{progress}%</strong>
              </div>
              <div className="progress-track">
                <span style={{ width: `${progress}%` }} />
              </div>
            </div>
          )}

          <div className="upload-actions">
            <button type="submit" className="btn btn-primary" disabled={uploading || !file}>
              {uploading ? (
                <>
                  <span className="spinner" aria-hidden="true" /> Uploading…
                </>
              ) : (
                <>
                  <FileUp size={17} aria-hidden="true" /> Upload report
                </>
              )}
            </button>
            {file && !uploading && (
              <button type="button" className="btn btn-ghost" onClick={resetUpload}>
                Clear
              </button>
            )}
          </div>

          <div className="upload-privacy">
            <Info size={16} aria-hidden="true" />
            <span>
              Reports are private to your account. Images are processed with English OCR; handwritten notes may not be
              read reliably.
            </span>
          </div>
        </form>

        <section className="reports-list-wrap">
          <div className="list-head">
            <h2>Saved reports</h2>
            <span className="soft-pill">{reports.length} total</span>
          </div>

          {loadError && (
            <div className="form-alert form-alert-error" role="alert">
              {loadError}
              <button type="button" className="btn btn-ghost btn-sm" onClick={load}>
                Try again
              </button>
            </div>
          )}

          {loading ? (
            <div className="reports-list">
              {[0, 1, 2].map((item) => (
                <div key={item} className="skeleton skeleton-report" />
              ))}
            </div>
          ) : reports.length === 0 ? (
            <div className="card">
              <EmptyState
                icon={FileText}
                title="No reports saved yet"
                text="Upload your first report on the left. It will appear here and can be selected during a consultation."
              />
            </div>
          ) : (
            <ul className="reports-list">
              {reports.map((report) => {
                const status = REPORT_STATUS[report.extractionStatus] || REPORT_STATUS.needs_text;
                return (
                  <li key={report.id} className="card report-card">
                    <div className="report-card-top">
                      <span className="report-card-icon">
                        <FileText size={22} aria-hidden="true" />
                      </span>
                      <div className="report-card-title">
                        <h3>{report.title}</h3>
                        <span>
                          {CATEGORY_LABELS[report.category] || titleCase(report.category)} ·{' '}
                          {formatDate(report.reportDate || report.createdAt)} · {formatBytes(report.fileSize)}
                        </span>
                      </div>
                      <span className={`status-pill status-${status.tone}`}>{status.label}</span>
                    </div>

                    {report.extractedPreview ? (
                      <p className="report-preview">{truncate(report.extractedPreview, 190)}</p>
                    ) : (
                      <p className="report-preview report-preview-empty">
                        No readable text yet. Open the report to add key values as notes.
                      </p>
                    )}

                    <div className="report-card-actions">
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => openDetail(report)}>
                        <Eye size={15} aria-hidden="true" /> View
                      </button>
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => download(report)}>
                        <Download size={15} aria-hidden="true" /> Download
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm btn-ghost-danger"
                        onClick={() => setDeleteTarget(report)}
                      >
                        <Trash2 size={15} aria-hidden="true" /> Delete
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      <Modal open={detailOpen} onClose={closeDetail} title={detail?.title || 'Report'} wide>
        {detailLoading && !detail?.extractedText ? (
          <div className="report-detail-loading">
            <span className="spinner spinner-dark" aria-hidden="true" /> Loading the report…
          </div>
        ) : detail ? (
          <div className="report-detail">
            <div className="report-detail-meta">
              <span className={`status-pill status-${(REPORT_STATUS[detail.extractionStatus] || REPORT_STATUS.needs_text).tone}`}>
                {(REPORT_STATUS[detail.extractionStatus] || REPORT_STATUS.needs_text).label}
              </span>
              <span>{CATEGORY_LABELS[detail.category] || titleCase(detail.category)}</span>
              <span>{formatDate(detail.reportDate || detail.createdAt)}</span>
              <span>{formatBytes(detail.fileSize)}</span>
              <span>Uploaded {formatDateTime(detail.createdAt)}</span>
            </div>

            {detail.extractionStatus === 'needs_text' && (
              <div className="inline-callout inline-callout-warn">
                <AlertTriangle size={19} aria-hidden="true" />
                <div>
                  <strong>We could not read this file automatically</strong>
                  <p>
                    Add the key values in the notes box below and save. Those notes will then be used in consultations
                    as this report’s text.
                  </p>
                </div>
              </div>
            )}
            {detail.extractionNote && detail.extractionStatus !== 'needs_text' && (
              <p className="field-hint">{detail.extractionNote}</p>
            )}

            <div className="report-detail-section">
              <h3>Extracted text</h3>
              {detail.extractedText ? (
                <pre className="extracted-text">{detail.extractedText}</pre>
              ) : (
                <p className="muted-text">
                  No readable text is stored for this report yet. You can still download the original file and show it
                  to your doctor.
                </p>
              )}
            </div>

            <div className="report-detail-section">
              <label className="field">
                <span>Your notes</span>
                <textarea
                  rows={4}
                  maxLength={4000}
                  placeholder="Add key values or context, e.g. Hemoglobin 10.8 g/dL, fasting sugar 96 mg/dL."
                  value={detailNotes}
                  onChange={(event) => setDetailNotes(event.target.value)}
                />
                <small className="field-hint">
                  Notes are always saved with the report. If the report has no readable text, saving notes also makes
                  them the report’s text.
                </small>
              </label>
              <div className="report-detail-actions">
                <button type="button" className="btn btn-primary btn-sm" onClick={saveNotes} disabled={savingNotes}>
                  {savingNotes ? (
                    <>
                      <span className="spinner" aria-hidden="true" /> Saving…
                    </>
                  ) : (
                    <>
                      <Save size={15} aria-hidden="true" /> Save notes
                    </>
                  )}
                </button>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => download(detail)}>
                  <Download size={15} aria-hidden="true" /> Download original
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm btn-ghost-danger"
                  onClick={() => {
                    setDeleteTarget(detail);
                    setDetailOpen(false);
                  }}
                >
                  <Trash2 size={15} aria-hidden="true" /> Delete report
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        title="Delete this report?"
      >
        <p className="modal-text">
          This removes the report, its original file and its extracted text from your account. Past consultations keep
          their summaries. This cannot be undone.
        </p>
        {deleteTarget && (
          <div className="modal-quote">
            <FileText size={17} aria-hidden="true" />
            <span>{deleteTarget.title}</span>
          </div>
        )}
        <div className="modal-actions">
          <button type="button" className="btn btn-secondary" onClick={() => setDeleteTarget(null)} disabled={deleting}>
            Keep it
          </button>
          <button type="button" className="btn btn-danger" onClick={confirmDelete} disabled={deleting}>
            {deleting ? 'Deleting…' : 'Delete report'}
          </button>
        </div>
      </Modal>
    </div>
  );
}
