import { useCallback, useEffect, useState } from 'react';
import {
  Save,
  ShieldCheck,
  UserRound,
  Phone,
  Mail,
  HeartPulse,
  AlertTriangle,
} from 'lucide-react';
import { api } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { formatDate, joinList, splitList } from '../utils/format.js';

function toForm(profile) {
  return {
    phone: profile?.phone || '',
    dateOfBirth: profile?.dateOfBirth ? new Date(profile.dateOfBirth).toISOString().slice(0, 10) : '',
    sex: profile?.sex || '',
    bloodGroup: profile?.bloodGroup || '',
    heightCm: profile?.heightCm ?? '',
    weightKg: profile?.weightKg ?? '',
    allergies: joinList(profile?.allergies),
    chronicConditions: joinList(profile?.chronicConditions),
    currentMedications: joinList(profile?.currentMedications),
    emergencyName: profile?.emergencyContact?.name || '',
    emergencyPhone: profile?.emergencyContact?.phone || '',
    emergencyRelation: profile?.emergencyContact?.relation || '',
    notes: profile?.notes || '',
  };
}

export default function ProfilePage() {
  const { user } = useAuth();
  const { push } = useToast();
  const [form, setForm] = useState(toForm(null));
  const [account, setAccount] = useState(user || null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.getProfile();
      setForm(toForm(data.profile));
      setAccount(data.account || user);
    } catch (err) {
      setError(err.message || 'Could not load your profile.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  const update = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  const onSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      const data = await api.updateProfile({
        phone: form.phone,
        dateOfBirth: form.dateOfBirth,
        sex: form.sex,
        bloodGroup: form.bloodGroup,
        heightCm: form.heightCm,
        weightKg: form.weightKg,
        allergies: splitList(form.allergies),
        chronicConditions: splitList(form.chronicConditions),
        currentMedications: splitList(form.currentMedications),
        emergencyContact: {
          name: form.emergencyName,
          phone: form.emergencyPhone,
          relation: form.emergencyRelation,
        },
        notes: form.notes,
      });
      setForm(toForm(data.profile));
      push('Health profile saved.');
    } catch (err) {
      setError(err.message || 'Could not save your profile.');
      push(err.message || 'Could not save your profile.', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="page">
        <div className="loading-card">
          <span className="spinner spinner-dark" aria-hidden="true" />
          <p>Loading your health profile…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="page profile-page">
      <div className="page-heading">
        <span className="eyebrow">
          <UserRound size={15} aria-hidden="true" /> Health profile
        </span>
        <h1>Your health context</h1>
        <p>
          A few details help MediMe give safer, more relevant triage. Only what you add here is used, and you can
          change or clear it any time.
        </p>
      </div>

      <div className="profile-layout">
        <form className="card profile-form" onSubmit={onSubmit}>
          {error && (
            <div className="form-alert form-alert-error" role="alert">
              {error}
            </div>
          )}

          <section className="form-section">
            <div className="form-section-head">
              <span className="form-step">
                <UserRound size={16} aria-hidden="true" />
              </span>
              <div>
                <h2>About you</h2>
                <p>Age and sex help interpret symptoms and lab values. Nothing here is shared with other users.</p>
              </div>
            </div>

            <div className="two-col">
              <label className="field">
                <span>Phone number</span>
                <input type="tel" placeholder="+91 98765 43210" value={form.phone} onChange={update('phone')} />
              </label>
              <label className="field">
                <span>Date of birth</span>
                <input type="date" value={form.dateOfBirth} onChange={update('dateOfBirth')} />
              </label>
            </div>

            <div className="three-col">
              <label className="field">
                <span>Sex</span>
                <select value={form.sex} onChange={update('sex')}>
                  <option value="">Not specified</option>
                  <option value="female">Female</option>
                  <option value="male">Male</option>
                  <option value="other">Other</option>
                  <option value="prefer_not_to_say">Prefer not to say</option>
                </select>
              </label>
              <label className="field">
                <span>Blood group</span>
                <select value={form.bloodGroup} onChange={update('bloodGroup')}>
                  <option value="">Not specified</option>
                  <option value="A+">A+</option>
                  <option value="A-">A−</option>
                  <option value="B+">B+</option>
                  <option value="B-">B−</option>
                  <option value="AB+">AB+</option>
                  <option value="AB-">AB−</option>
                  <option value="O+">O+</option>
                  <option value="O-">O−</option>
                  <option value="unknown">Unknown</option>
                </select>
              </label>
              <div className="field-pair">
                <label className="field">
                  <span>Height (cm)</span>
                  <input type="number" min="30" max="250" inputMode="decimal" placeholder="e.g. 165" value={form.heightCm} onChange={update('heightCm')} />
                </label>
                <label className="field">
                  <span>Weight (kg)</span>
                  <input type="number" min="1" max="400" inputMode="decimal" placeholder="e.g. 60" value={form.weightKg} onChange={update('weightKg')} />
                </label>
              </div>
            </div>
          </section>

          <section className="form-section">
            <div className="form-section-head">
              <span className="form-step">
                <HeartPulse size={16} aria-hidden="true" />
              </span>
              <div>
                <h2>Allergies, conditions and medicines</h2>
                <p>Separate multiple items with commas. Leave blank if none.</p>
              </div>
            </div>

            <div className="two-col">
              <label className="field">
                <span>Known allergies</span>
                <input type="text" placeholder="e.g. Penicillin, peanuts" value={form.allergies} onChange={update('allergies')} />
              </label>
              <label className="field">
                <span>Long-term conditions</span>
                <input type="text" placeholder="e.g. Asthma, migraine, diabetes" value={form.chronicConditions} onChange={update('chronicConditions')} />
              </label>
            </div>

            <label className="field">
              <span>Current medicines</span>
              <input type="text" placeholder="e.g. Metformin 500 mg, inhaler as needed" value={form.currentMedications} onChange={update('currentMedications')} />
              <small className="field-hint">
                Names and doses are only used as context for your doctor’s review. MediMe never changes or recommends
                medicines.
              </small>
            </label>
          </section>

          <section className="form-section">
            <div className="form-section-head">
              <span className="form-step">
                <Phone size={16} aria-hidden="true" />
              </span>
              <div>
                <h2>Emergency contact</h2>
                <p>Someone MediMe could suggest you call in an emergency. This is not used to contact anyone automatically.</p>
              </div>
            </div>
            <div className="three-col">
              <label className="field">
                <span>Name</span>
                <input type="text" placeholder="e.g. Ravi Sharma" value={form.emergencyName} onChange={update('emergencyName')} />
              </label>
              <label className="field">
                <span>Phone</span>
                <input type="tel" placeholder="+91 98765 43211" value={form.emergencyPhone} onChange={update('emergencyPhone')} />
              </label>
              <label className="field">
                <span>Relationship</span>
                <input type="text" placeholder="e.g. Brother" value={form.emergencyRelation} onChange={update('emergencyRelation')} />
              </label>
            </div>
          </section>

          <section className="form-section">
            <div className="form-section-head">
              <span className="form-step">
                <AlertTriangle size={16} aria-hidden="true" />
              </span>
              <div>
                <h2>Anything else your doctor should know?</h2>
                <p>Past surgeries, pregnancy, recent travel or anything that gives your symptoms context.</p>
              </div>
            </div>
            <label className="field">
              <span>Notes</span>
              <textarea
                rows={3}
                maxLength={1000}
                placeholder="e.g. Pregnant, 14 weeks. Travelled to a dengue-endemic area last month."
                value={form.notes}
                onChange={update('notes')}
              />
            </label>
          </section>

          <div className="profile-submit-row">
            <button type="submit" className="btn btn-primary btn-lg" disabled={saving}>
              {saving ? (
                <>
                  <span className="spinner" aria-hidden="true" /> Saving…
                </>
              ) : (
                <>
                  <Save size={18} aria-hidden="true" /> Save profile
                </>
              )}
            </button>
            <p>
              <ShieldCheck size={15} aria-hidden="true" /> You can edit or clear these details at any time.
            </p>
          </div>
        </form>

        <aside className="profile-aside">
          <div className="card aside-card">
            <span className="card-kicker">Account</span>
            <h2>{account?.name || user?.name}</h2>
            <ul className="account-list">
              <li>
                <Mail size={17} aria-hidden="true" />
                <span>{account?.email || user?.email}</span>
              </li>
              <li>
                <UserRound size={17} aria-hidden="true" />
                <span>Member since {formatDate(account?.createdAt || user?.createdAt)}</span>
              </li>
            </ul>
          </div>

          <div className="card aside-card aside-card-quiet">
            <ShieldCheck size={19} aria-hidden="true" />
            <p>
              <strong>How this is used.</strong> Your profile, selected reports and last five consultations are sent to
              the triage engine only when you start a consultation. You can turn history off for an individual check.
            </p>
          </div>

          <div className="card aside-card aside-card-quiet">
            <p>
              <strong>Not sure what to add?</strong> Start with your age, sex, allergies and any long-term condition.
              Those four details make the biggest difference to safety.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
