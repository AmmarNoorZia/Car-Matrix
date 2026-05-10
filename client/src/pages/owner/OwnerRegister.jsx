import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import Navbar from '../../components/Navbar';
import { useAuth } from '../../context/AuthContext';
import api from '../../api/axios';

export default function OwnerRegister() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [bankAccount, setBankAccount] = useState('');
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [alreadyOwner, setAlreadyOwner] = useState(false);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    if (!user) { navigate('/login'); return; }
    if (user.role !== 'Customer') { navigate('/'); return; }

    api.get('/users/me')
      .then(({ data }) => {
        if (data.owner_id) setAlreadyOwner(true);
      })
      .catch(() => {})
      .finally(() => setChecking(false));
  }, [user, navigate]);

  const submit = async (e) => {
    e.preventDefault();
    if (!acceptTerms) { setError('Please accept the host agreement'); return; }
    setSubmitting(true); setError('');
    try {
      await api.post('/owners/apply', { bank_account: bankAccount.trim() || null });
      navigate('/owner/dashboard');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not register');
    } finally { setSubmitting(false); }
  };

  if (checking) {
    return (
      <div style={{ minHeight: '100vh', background: 'var(--bg-deep)' }}>
        <Navbar />
        <div style={{ maxWidth: 720, margin: '60px auto', padding: '0 24px' }}>
          <div className="skeleton" style={{ height: 32, width: '60%', marginBottom: 16 }} />
          <div className="skeleton" style={{ height: 200 }} />
        </div>
      </div>
    );
  }

  if (alreadyOwner) {
    return (
      <div style={{ minHeight: '100vh', background: 'var(--bg-deep)' }}>
        <Navbar />
        <div style={{ maxWidth: 540, margin: '80px auto', padding: '0 24px', textAlign: 'center' }} className="fade-up">
          <div style={{ width: 64, height: 64, borderRadius: '50%', background: 'rgba(52,199,89,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px', fontSize: 28 }}>✓</div>
          <h1 style={{ fontSize: 26, marginBottom: 10 }}>You're already a host</h1>
          <p style={{ color: 'var(--text-secondary)', marginBottom: 26, fontSize: 14 }}>
            Manage your listings and earnings from your owner dashboard.
          </p>
          <Link to="/owner/dashboard">
            <button className="btn-gold">Go to Dashboard</button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-deep)' }}>
      <Navbar />

      <div style={{ maxWidth: 720, margin: '0 auto', padding: '40px 24px' }}>
        {/* Hero */}
        <div style={{ textAlign: 'center', marginBottom: 40 }} className="fade-up">
          <div style={{ display: 'inline-block', padding: '6px 14px', fontSize: 11, fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase', borderRadius: 20, background: 'rgba(98,207,244,0.1)', border: '1px solid rgba(98,207,244,0.2)', color: 'var(--gold)', marginBottom: 16 }}>
            Community Car Sharing
          </div>
          <h1 style={{ fontSize: 36, fontFamily: 'Outfit, system-ui, sans-serif', marginBottom: 12, lineHeight: 1.15 }}>
            Turn your car into income
          </h1>
          <p style={{ fontSize: 15, color: 'var(--text-secondary)', maxWidth: 540, margin: '0 auto', lineHeight: 1.6 }}>
            List your car on CarMatrix and earn while it sits idle. We handle the bookings,
            insurance verification, and payouts — you keep <strong style={{ color: 'var(--gold)' }}>85%</strong> of every rental.
          </p>
        </div>

        {/* How it works */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))', gap: 14, marginBottom: 32 }}>
          {[
            { n: '1', t: 'Apply',   d: 'Register as a host in 60 seconds.' },
            { n: '2', t: 'List your car', d: 'Add details, photos, and pricing.' },
            { n: '3', t: 'Get approved', d: 'Admin reviews — usually same day.' },
            { n: '4', t: 'Start earning',  d: 'Bookings begin. We pay out 85%.' },
          ].map(s => (
            <div key={s.n} className="card" style={{ padding: 20 }}>
              <div style={{ width: 32, height: 32, borderRadius: '50%', background: 'rgba(98,207,244,0.12)', color: 'var(--gold)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, marginBottom: 12 }}>
                {s.n}
              </div>
              <div style={{ fontWeight: 600, marginBottom: 6, fontSize: 14 }}>{s.t}</div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.5 }}>{s.d}</div>
            </div>
          ))}
        </div>

        {/* Form */}
        <div className="card" style={{ padding: 32 }}>
          <h2 style={{ fontSize: 20, fontFamily: 'Outfit, system-ui, sans-serif', marginBottom: 6 }}>Become a host</h2>
          <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 24 }}>
            Logged in as <strong style={{ color: 'var(--text-secondary)' }}>{user?.name}</strong>
          </p>

          {error && (
            <div style={{ background: 'rgba(255,59,48,0.1)', border: '1px solid rgba(255,59,48,0.2)', borderRadius: 8, padding: '10px 14px', marginBottom: 18, color: '#FF3B30', fontSize: 13 }}>
              {error}
            </div>
          )}

          <form onSubmit={submit}>
            <div style={{ marginBottom: 18 }}>
              <label style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', display: 'block', marginBottom: 7 }}>
                Bank account / IBAN <span style={{ color: 'var(--text-muted)', fontWeight: 400, textTransform: 'none' }}>(optional — needed for payouts)</span>
              </label>
              <input
                className="input-base"
                placeholder="PK00 ABCD 0000 0000 0000 0000"
                value={bankAccount}
                onChange={e => setBankAccount(e.target.value)}
              />
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 6 }}>
                You can add this later from your profile.
              </div>
            </div>

            <div style={{ background: 'var(--bg-elevated)', borderRadius: 10, padding: 16, marginBottom: 20, border: '1px solid var(--border)' }}>
              <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 10 }}>Host agreement</div>
              <ul style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.7, paddingLeft: 18, margin: 0 }}>
                <li>You confirm you are the legal owner or have permission to list the vehicle.</li>
                <li>CarMatrix retains a <strong>15%</strong> commission on every completed rental.</li>
                <li>Each listing is reviewed by an admin before going live.</li>
                <li>You agree to keep the car insured and roadworthy.</li>
              </ul>
              <label style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 14, cursor: 'pointer', fontSize: 13 }}>
                <input type="checkbox" checked={acceptTerms} onChange={e => setAcceptTerms(e.target.checked)} />
                I accept the host agreement
              </label>
            </div>

            <button type="submit" className="btn-gold" style={{ width: '100%', padding: 12, fontSize: 14 }} disabled={submitting}>
              {submitting ? 'Registering…' : 'Register as Host'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
