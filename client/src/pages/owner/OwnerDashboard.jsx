import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Navbar from '../../components/Navbar';
import { useAuth } from '../../context/AuthContext';
import api from '../../api/axios';

const STATUS_STYLE = {
  Pending:  { bg: 'rgba(98,207,244,0.12)', color: 'var(--gold)' },
  Approved: { bg: 'rgba(52,199,89,0.12)',  color: '#34C759' },
  Rejected: { bg: 'rgba(255,59,48,0.12)',  color: '#FF3B30' },
};

const EMPTY_CAR = {
  brand: '', model: '', year: new Date().getFullYear(),
  category_id: 1, transmission_type: 'Automatic', fuel_type: 'Petrol',
  price_per_day: '', seating_capacity: 5,
  description: '', image_url: '',
};

function StatBox({ label, value, color }) {
  return (
    <div className="card" style={{ padding: 18 }}>
      <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 8 }}>{label}</div>
      <div style={{ fontSize: 22, fontWeight: 700, color: color || 'var(--text-primary)', fontFamily: 'Outfit, system-ui, sans-serif' }}>{value}</div>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <div>
      <label style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', display: 'block', marginBottom: 7 }}>{label}</label>
      {children}
    </div>
  );
}

export default function OwnerDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [stats, setStats] = useState(null);
  const [cars, setCars] = useState([]);
  const [earnings, setEarnings] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('cars');

  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState(EMPTY_CAR);
  const [saving, setSaving] = useState(false);
  const [addError, setAddError] = useState('');

  const setF = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const refresh = async () => {
    setLoading(true);
    try {
      const [meR, carsR, earnR, bookR, catR] = await Promise.allSettled([
        api.get('/owners/me'),
        api.get('/owners/cars'),
        api.get('/owners/earnings'),
        api.get('/owners/bookings'),
        api.get('/cars/meta/categories'),
      ]);
      if (meR.status === 'fulfilled')   setStats(meR.value.data);
      else if (meR.reason?.response?.status === 404) {
        navigate('/owner/register'); return;
      }
      if (carsR.status === 'fulfilled') setCars(carsR.value.data);
      if (earnR.status === 'fulfilled') setEarnings(earnR.value.data);
      if (bookR.status === 'fulfilled') setBookings(bookR.value.data);
      if (catR.status === 'fulfilled') {
        setCategories(catR.value.data);
        if (catR.value.data.length) setForm(f => ({ ...f, category_id: catR.value.data[0].category_id }));
      }
    } finally { setLoading(false); }
  };

  useEffect(() => {
    if (!user) { navigate('/login'); return; }
    refresh();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true); setAddError('');
    try {
      await api.post('/owners/cars', form);
      setShowAdd(false);
      setForm({ ...EMPTY_CAR, category_id: categories[0]?.category_id || 1 });
      refresh();
    } catch (err) {
      setAddError(err.response?.data?.message || 'Failed to submit listing');
    } finally { setSaving(false); }
  };

  const removeCar = async (id) => {
    if (!window.confirm('Remove this listing?')) return;
    try {
      await api.delete(`/owners/cars/${id}`);
      refresh();
    } catch (err) {
      alert(err.response?.data?.message || 'Could not remove');
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-deep)' }}>
      <Navbar />

      <div style={{ maxWidth: 1100, margin: '0 auto', padding: '40px 24px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 28, flexWrap: 'wrap', gap: 12 }}>
          <div>
            <h1 style={{ fontSize: 28, marginBottom: 4 }}>Host Dashboard</h1>
            <p style={{ color: 'var(--text-secondary)', fontSize: 14 }}>
              Welcome back, <span style={{ color: 'var(--gold)' }}>{user?.name?.split(' ')[0]}</span> — manage your community listings and earnings.
            </p>
          </div>
          <button className="btn-gold" onClick={() => setShowAdd(true)}>+ List a Car</button>
        </div>

        {/* Stats */}
        {loading ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(170px,1fr))', gap: 14, marginBottom: 24 }}>
            {[1,2,3,4].map(i => <div key={i} className="skeleton" style={{ height: 80 }} />)}
          </div>
        ) : stats && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(170px,1fr))', gap: 14, marginBottom: 28 }} className="fade-up">
            <StatBox label="Total Earnings" value={`Rs. ${Number(stats.total_earnings).toLocaleString()}`} color="#34C759" />
            <StatBox label="Approved Cars"  value={stats.approved_cars} />
            <StatBox label="Pending Review" value={stats.pending_cars} color="var(--gold)" />
            <StatBox label="Completed Trips" value={stats.completed_bookings} />
          </div>
        )}

        {/* Tabs */}
        <div style={{ display: 'flex', gap: 4, marginBottom: 20, borderBottom: '1px solid var(--border)' }}>
          {[
            { id: 'cars',     label: 'My Cars',  count: cars.length },
            { id: 'bookings', label: 'Bookings', count: bookings.length },
            { id: 'earnings', label: 'Earnings', count: earnings.length },
          ].map(t => (
            <button key={t.id} onClick={() => setTab(t.id)}
              style={{
                padding: '10px 18px', background: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 500,
                color: tab === t.id ? 'var(--gold)' : 'var(--text-secondary)',
                border: 'none', borderBottom: `2px solid ${tab === t.id ? 'var(--gold)' : 'transparent'}`,
                display: 'flex', alignItems: 'center', gap: 6,
              }}>
              {t.label}
              {t.count > 0 && (
                <span style={{ fontSize: 11, padding: '1px 7px', borderRadius: 10, background: tab === t.id ? 'rgba(98,207,244,0.15)' : 'var(--bg-elevated)', color: tab === t.id ? 'var(--gold)' : 'var(--text-muted)' }}>
                  {t.count}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Cars tab */}
        {tab === 'cars' && (
          loading ? (
            <div className="skeleton" style={{ height: 200 }} />
          ) : cars.length === 0 ? (
            <div className="card" style={{ padding: 60, textAlign: 'center' }}>
              <div style={{ fontSize: 40, marginBottom: 12 }}>🚙</div>
              <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 6 }}>No listings yet</div>
              <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 20 }}>Add your first car to start earning.</div>
              <button className="btn-gold" onClick={() => setShowAdd(true)}>+ List a Car</button>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(280px,1fr))', gap: 16 }} className="fade-up">
              {cars.map(c => {
                const st = STATUS_STYLE[c.listing_status];
                return (
                  <div key={c.car_id} className="card" style={{ padding: 0, overflow: 'hidden' }}>
                    <div style={{ height: 140, background: 'var(--bg-elevated)', position: 'relative' }}>
                      {c.image_url ? (
                        <img src={c.image_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      ) : (
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', fontSize: 48 }}>🚗</div>
                      )}
                      <span style={{ position: 'absolute', top: 10, right: 10, fontSize: 11, padding: '3px 10px', borderRadius: 12, fontWeight: 600, background: st.bg, color: st.color }}>
                        {c.listing_status}
                      </span>
                    </div>
                    <div style={{ padding: 16 }}>
                      <div style={{ fontFamily: 'Outfit, system-ui, sans-serif', fontSize: 16, fontWeight: 600, marginBottom: 4 }}>
                        {c.brand} {c.model}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 10 }}>
                        {c.year} · {c.category_name} · {c.transmission_type}
                      </div>
                      <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--gold)', marginBottom: 12 }}>
                        Rs. {Number(c.price_per_day).toLocaleString()} <span style={{ fontSize: 11, fontWeight: 400, color: 'var(--text-muted)' }}>/day</span>
                      </div>
                      {c.listing_status === 'Rejected' && c.rejection_reason && (
                        <div style={{ fontSize: 11, color: '#FF3B30', marginBottom: 10, padding: 8, background: 'rgba(255,59,48,0.06)', borderRadius: 6 }}>
                          <strong>Reason:</strong> {c.rejection_reason}
                        </div>
                      )}
                      <button onClick={() => removeCar(c.car_id)}
                        style={{ width: '100%', padding: '7px', borderRadius: 6, border: '1px solid rgba(255,59,48,0.2)', background: 'rgba(255,59,48,0.06)', color: '#FF3B30', cursor: 'pointer', fontSize: 12, fontWeight: 500 }}>
                        Remove Listing
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )
        )}

        {/* Bookings tab */}
        {tab === 'bookings' && (
          bookings.length === 0 ? (
            <div className="card" style={{ padding: 50, textAlign: 'center', color: 'var(--text-muted)', fontSize: 14 }}>
              No bookings on your cars yet.
            </div>
          ) : (
            <div className="card" style={{ overflow: 'hidden' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border)', background: 'var(--bg-elevated)' }}>
                    {['Car','Customer','Dates','Status','Total'].map(h => (
                      <th key={h} style={{ padding: '11px 16px', textAlign: 'left', fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {bookings.map(b => (
                    <tr key={b.booking_id} style={{ borderBottom: '1px solid var(--border)' }}>
                      <td style={{ padding: '12px 16px', fontSize: 13 }}>{b.car_name}</td>
                      <td style={{ padding: '12px 16px', fontSize: 13 }}>{b.customer_name}</td>
                      <td style={{ padding: '12px 16px', fontSize: 12, color: 'var(--text-secondary)' }}>{b.start_date} → {b.end_date}</td>
                      <td style={{ padding: '12px 16px' }}>
                        <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: 10, fontWeight: 600,
                          background: b.booking_status === 'Completed' ? 'rgba(52,199,89,0.12)' : 'rgba(98,207,244,0.12)',
                          color: b.booking_status === 'Completed' ? '#34C759' : 'var(--gold)' }}>
                          {b.booking_status}
                        </span>
                      </td>
                      <td style={{ padding: '12px 16px', fontWeight: 600, color: 'var(--gold)', fontSize: 13 }}>Rs. {Number(b.total_amount).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}

        {/* Earnings tab */}
        {tab === 'earnings' && (
          earnings.length === 0 ? (
            <div className="card" style={{ padding: 50, textAlign: 'center', color: 'var(--text-muted)', fontSize: 14 }}>
              You will see your earnings here once a booking on your car is completed.
            </div>
          ) : (
            <div className="card" style={{ overflow: 'hidden' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border)', background: 'var(--bg-elevated)' }}>
                    {['Date','Car','Booking Total','Commission (15%)','Your Payout','Status'].map(h => (
                      <th key={h} style={{ padding: '11px 16px', textAlign: 'left', fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {earnings.map(e => (
                    <tr key={e.earning_id} style={{ borderBottom: '1px solid var(--border)' }}>
                      <td style={{ padding: '12px 16px', fontSize: 12, color: 'var(--text-secondary)' }}>{new Date(e.created_at).toLocaleDateString()}</td>
                      <td style={{ padding: '12px 16px', fontSize: 13 }}>{e.car_name}</td>
                      <td style={{ padding: '12px 16px', fontSize: 13 }}>Rs. {Number(e.booking_total).toLocaleString()}</td>
                      <td style={{ padding: '12px 16px', fontSize: 13, color: 'var(--text-muted)' }}>Rs. {Number(e.commission).toLocaleString()}</td>
                      <td style={{ padding: '12px 16px', fontSize: 13, fontWeight: 600, color: '#34C759' }}>Rs. {Number(e.owner_payout).toLocaleString()}</td>
                      <td style={{ padding: '12px 16px' }}>
                        <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: 10, fontWeight: 600,
                          background: e.payout_status === 'Paid' ? 'rgba(52,199,89,0.12)' : 'rgba(98,207,244,0.12)',
                          color: e.payout_status === 'Paid' ? '#34C759' : 'var(--gold)' }}>
                          {e.payout_status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}
      </div>

      {/* Add Car modal */}
      {showAdd && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 200, padding: 24 }}>
          <div className="card fade-up" style={{ width: '100%', maxWidth: 560, maxHeight: '90vh', overflow: 'auto', padding: 28 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
              <h2 style={{ fontSize: 20, fontFamily: 'Outfit, system-ui, sans-serif' }}>List your car</h2>
              <button onClick={() => setShowAdd(false)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: 22, lineHeight: 1 }}>×</button>
            </div>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 22 }}>
              An admin will review your listing within 24 hours.
            </p>

            {addError && <div style={{ background: 'rgba(255,59,48,0.1)', border: '1px solid rgba(255,59,48,0.2)', borderRadius: 8, padding: '10px 14px', marginBottom: 16, color: '#FF3B30', fontSize: 13 }}>{addError}</div>}

            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <Field label="Brand"><input className="input-base" placeholder="Toyota" value={form.brand} onChange={e => setF('brand', e.target.value)} required /></Field>
                <Field label="Model"><input className="input-base" placeholder="Corolla" value={form.model} onChange={e => setF('model', e.target.value)} required /></Field>
                <Field label="Year"><input className="input-base" type="number" min={2000} max={2030} value={form.year} onChange={e => setF('year', +e.target.value)} required /></Field>
                <Field label="Price/day (Rs.)"><input className="input-base" type="number" min={500} placeholder="3500" value={form.price_per_day} onChange={e => setF('price_per_day', e.target.value)} required /></Field>
                <Field label="Category">
                  <select className="input-base" value={form.category_id} onChange={e => setF('category_id', +e.target.value)}>
                    {categories.map(c => <option key={c.category_id} value={c.category_id}>{c.category_name}</option>)}
                  </select>
                </Field>
                <Field label="Seats"><input className="input-base" type="number" min={2} max={15} value={form.seating_capacity} onChange={e => setF('seating_capacity', +e.target.value)} required /></Field>
                <Field label="Transmission">
                  <select className="input-base" value={form.transmission_type} onChange={e => setF('transmission_type', e.target.value)}>
                    <option>Automatic</option><option>Manual</option>
                  </select>
                </Field>
                <Field label="Fuel">
                  <select className="input-base" value={form.fuel_type} onChange={e => setF('fuel_type', e.target.value)}>
                    <option>Petrol</option><option>Diesel</option><option>Electric</option><option>Hybrid</option>
                  </select>
                </Field>
              </div>
              <Field label="Image URL">
                <input className="input-base" placeholder="https://..." value={form.image_url} onChange={e => setF('image_url', e.target.value)} />
              </Field>
              <Field label="Description">
                <textarea className="input-base" style={{ minHeight: 70, resize: 'vertical' }} placeholder="What makes your car special?" value={form.description} onChange={e => setF('description', e.target.value)} />
              </Field>

              <div style={{ display: 'flex', gap: 10, marginTop: 6 }}>
                <button type="button" className="btn-ghost" style={{ flex: 1 }} onClick={() => setShowAdd(false)}>Cancel</button>
                <button type="submit" className="btn-gold" style={{ flex: 2 }} disabled={saving}>
                  {saving ? 'Submitting…' : 'Submit for Approval'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
