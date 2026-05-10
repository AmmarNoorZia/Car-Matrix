import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
import { useAuth } from '../context/AuthContext';
import api from '../api/axios';
import { jsPDF } from 'jspdf';

const STATUS_STYLES = {
  Confirmed: { bg: 'rgba(52,199,89,0.1)',  color: '#34C759',          label: 'Confirmed' },
  Pending:   { bg: 'rgba(98,207,244,0.1)', color: 'var(--gold)',      label: 'Pending'   },
  Completed: { bg: 'rgba(90,90,100,0.2)',  color: 'var(--text-secondary)', label: 'Completed' },
  Cancelled: { bg: 'rgba(255,59,48,0.1)',  color: '#FF3B30',          label: 'Cancelled' },
};

function ReviewModal({ booking, onClose, onSubmitted }) {
  const [rating, setRating] = useState(5);
  const [text, setText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [existing, setExisting] = useState(null);

  useEffect(() => {
    api.get(`/reviews/eligibility/${booking.car_id}`)
      .then(r => {
        if (r.data.existing) {
          setExisting(r.data.existing);
          setRating(r.data.existing.rating);
          setText(r.data.existing.review_text || '');
        }
      })
      .catch(() => {});
  }, [booking.car_id]);

  const submit = async () => {
    setSubmitting(true); setError('');
    try {
      await api.post('/reviews', {
        car_id: booking.car_id,
        rating,
        review_text: text,
      });
      onSubmitted();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to submit review');
    } finally { setSubmitting(false); }
  };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 200, padding: 24 }}>
      <div className="card fade-up" style={{ width: '100%', maxWidth: 500, padding: 28 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
          <h2 style={{ fontSize: 20, fontFamily: 'Outfit, system-ui, sans-serif' }}>
            {existing ? 'Update your review' : 'Leave a review'}
          </h2>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: 22 }}>×</button>
        </div>
        <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 20 }}>
          How was your experience with <strong>{booking.car_name}</strong>?
        </p>

        {error && <div style={{ background: 'rgba(255,59,48,0.1)', border: '1px solid rgba(255,59,48,0.2)', borderRadius: 8, padding: '10px 14px', marginBottom: 14, color: '#FF3B30', fontSize: 13 }}>{error}</div>}

        <div style={{ marginBottom: 18 }}>
          <label style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', display: 'block', marginBottom: 10 }}>Rating</label>
          <div style={{ display: 'flex', gap: 6 }}>
            {[1,2,3,4,5].map(s => (
              <button key={s} type="button" onClick={() => setRating(s)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 32, color: s <= rating ? 'var(--gold)' : 'var(--text-muted)', padding: 0, lineHeight: 1 }}>★</button>
            ))}
          </div>
        </div>

        <div style={{ marginBottom: 20 }}>
          <label style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', display: 'block', marginBottom: 8 }}>Comment (optional)</label>
          <textarea
            className="input-base"
            style={{ minHeight: 100, resize: 'vertical', fontSize: 13 }}
            placeholder="Share your experience..."
            value={text}
            onChange={e => setText(e.target.value)}
          />
        </div>

        <div style={{ display: 'flex', gap: 10 }}>
          <button className="btn-ghost" style={{ flex: 1 }} onClick={onClose}>Cancel</button>
          <button className="btn-gold" style={{ flex: 2 }} onClick={submit} disabled={submitting}>
            {submitting ? 'Submitting...' : (existing ? 'Update Review' : 'Submit Review')}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function Bookings() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('all');
  const [cancelling, setCancelling] = useState(null);
  const [reviewing, setReviewing] = useState(null);

  const fetchBookings = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/bookings/my');
      setBookings(data);
    } catch { setBookings([]); }
    finally { setLoading(false); }
  };
  useEffect(() => { fetchBookings(); }, []);

  const handleCancel = async (id) => {
    if (!window.confirm('Cancel this booking?')) return;
    setCancelling(id);
    try {
      await api.put(`/bookings/${id}/cancel`);
      fetchBookings();
    } catch (err) {
      alert(err.response?.data?.message || 'Could not cancel booking');
    } finally { setCancelling(null); }
  };

  const downloadReceipt = async (b) => {
    let receipt = null, services = [];
    try {
      const { data } = await api.get(`/bookings/${b.booking_id}/receipt`);
      receipt = data.receipt;
      services = data.services || [];
    } catch { /* fall back to client-side computation */ }

    const days = b.total_days || Math.ceil((new Date(b.end_date) - new Date(b.start_date)) / 86400000);
    const tax = receipt ? receipt.tax_amount : Number(b.total_amount) * 0.05;
    const grand = receipt ? receipt.total_amount : Number(b.total_amount) + tax;

    const doc = new jsPDF();
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(22);
    doc.setTextColor(201, 168, 76);
    doc.text('CarMatrix Receipt', 105, 20, { align: 'center' });

    doc.setFontSize(11);
    doc.setTextColor(100, 100, 100);
    doc.text(`Booking #${b.booking_id}`, 105, 28, { align: 'center' });

    doc.setDrawColor(220, 220, 220);
    doc.line(20, 36, 190, 36);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);
    doc.setTextColor(0, 0, 0);
    doc.text(`Status:  ${b.booking_status}`, 20, 48);
    doc.text(`Issued:  ${receipt ? new Date(receipt.generated_date).toLocaleDateString() : new Date().toLocaleDateString()}`, 130, 48);

    let y = 64;
    doc.setFont('helvetica', 'bold'); doc.text('Customer', 20, y);
    doc.setFont('helvetica', 'normal');
    doc.text(`${user?.name || b.customer_name}`, 20, y + 8);
    doc.text(`${b.customer_email || ''}`, 20, y + 16);
    doc.text(`${b.customer_phone || ''}`, 20, y + 24);

    doc.setFont('helvetica', 'bold'); doc.text('Vehicle', 110, y);
    doc.setFont('helvetica', 'normal');
    doc.text(`${b.car_name || 'Car'}`, 110, y + 8);
    doc.text(`${b.start_date} -> ${b.end_date}`, 110, y + 16);
    doc.text(`${days} day(s)${b.driver_name ? ' | Driver: ' + b.driver_name : ''}`, 110, y + 24);

    y += 40;
    doc.line(20, y, 190, y);
    y += 8;
    doc.setFont('helvetica', 'bold'); doc.text('Pricing breakdown', 20, y);
    doc.setFont('helvetica', 'normal');
    y += 10;

    doc.text(`Base rental (${days} days)`, 20, y);
    doc.text(`Rs. ${Number(b.base_price).toLocaleString()}`, 190, y, { align: 'right' });
    y += 8;

    if (services.length) {
      services.forEach(s => {
        doc.text(`+ ${s.service_name}`, 20, y);
        doc.text(`Rs. ${Number(s.service_cost_snapshot).toLocaleString()}`, 190, y, { align: 'right' });
        y += 8;
      });
    } else if (Number(b.extra_charges) > 0) {
      doc.text(`Extra charges`, 20, y);
      doc.text(`Rs. ${Number(b.extra_charges).toLocaleString()}`, 190, y, { align: 'right' });
      y += 8;
    }

    doc.text(`Subtotal`, 20, y);
    doc.text(`Rs. ${Number(b.total_amount).toLocaleString()}`, 190, y, { align: 'right' });
    y += 8;

    doc.text(`Tax (5%)`, 20, y);
    doc.text(`Rs. ${Number(tax).toLocaleString()}`, 190, y, { align: 'right' });
    y += 12;

    doc.line(20, y, 190, y);
    y += 10;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text(`Grand Total`, 20, y);
    doc.setTextColor(201, 168, 76);
    doc.text(`Rs. ${Number(grand).toLocaleString()}`, 190, y, { align: 'right' });

    doc.setTextColor(150, 150, 150);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'italic');
    doc.text('Thank you for choosing CarMatrix!', 105, 280, { align: 'center' });

    doc.save(`Receipt_CarMatrix_${b.booking_id}.pdf`);
  };

  const filtered = tab === 'all'
    ? bookings
    : bookings.filter(b => b.booking_status?.toLowerCase() === tab);
  const tabs = [
    { id: 'all',       label: 'All',       count: bookings.length },
    { id: 'confirmed', label: 'Active',    count: bookings.filter(b => b.booking_status === 'Confirmed').length },
    { id: 'completed', label: 'Completed', count: bookings.filter(b => b.booking_status === 'Completed').length },
    { id: 'cancelled', label: 'Cancelled', count: bookings.filter(b => b.booking_status === 'Cancelled').length },
  ];

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-deep)' }}>
      <Navbar />

      <div style={{ maxWidth: 900, margin: '0 auto', padding: '40px 24px' }}>
        <div style={{ marginBottom: 32 }}>
          <h1 style={{ fontSize: 28, marginBottom: 4 }}>My Bookings</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: 14 }}>
            Manage all your car rental trips
          </p>
        </div>

        <div style={{ display: 'flex', gap: 4, marginBottom: 24, borderBottom: '1px solid var(--border)' }}>
          {tabs.map(t => (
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

        {loading ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {[1,2,3].map(i => (
              <div key={i} className="card" style={{ padding: 20, display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 16 }}>
                {[1,2,3].map(j => <div key={j} className="skeleton" style={{ height: 18 }} />)}
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '80px 20px' }}>
            <div style={{ fontSize: 48, marginBottom: 16 }}>📋</div>
            <h3 style={{ fontSize: 18, marginBottom: 8 }}>No bookings yet</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginBottom: 24 }}>Start by browsing our available cars</p>
            <button className="btn-gold" onClick={() => navigate('/cars')}>Browse Cars</button>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }} className="fade-up">
            {filtered.map(b => {
              const st = STATUS_STYLES[b.booking_status] || STATUS_STYLES.Pending;
              const canCancel = ['Confirmed', 'Pending'].includes(b.booking_status);
              const days = b.total_days || Math.ceil((new Date(b.end_date) - new Date(b.start_date)) / 86400000);
              return (
                <div key={b.booking_id} className="card" style={{ padding: '20px 24px' }}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
                    <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start' }}>
                      <div style={{ width: 48, height: 48, borderRadius: 10, background: 'var(--bg-elevated)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 24, flexShrink: 0, overflow: 'hidden' }}>
                        {b.image_url ? (
                          <img src={b.image_url} alt={b.car_name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        ) : '🚗'}
                      </div>
                      <div>
                        <div style={{ fontFamily: 'Outfit, system-ui, sans-serif', fontSize: 16, fontWeight: 600, marginBottom: 3 }}>
                          {b.car_name || 'Car'}
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)', display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                          <span>📅 {b.start_date} → {b.end_date}</span>
                          <span>🕐 {days} day{days !== 1 ? 's' : ''}</span>
                          {b.driver_name && <span>👤 Driver: {b.driver_name}</span>}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 8 }}>
                      <span style={{ fontSize: 11, fontWeight: 600, padding: '3px 10px', borderRadius: 20, letterSpacing: '0.04em', textTransform: 'uppercase', background: st.bg, color: st.color }}>
                        {st.label}
                      </span>
                      <div style={{ fontSize: 17, fontWeight: 700, color: 'var(--gold)', fontFamily: 'Outfit, system-ui, sans-serif' }}>
                        Rs. {Number(b.total_amount).toLocaleString()}
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                        Booking #{b.booking_id}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 16, paddingTop: 14, borderTop: '1px solid var(--border)', flexWrap: 'wrap', gap: 10 }}>
                    <div style={{ display: 'flex', gap: 16, fontSize: 12, color: 'var(--text-muted)' }}>
                      <span>Payment: <span style={{ color: b.payment_status === 'Completed' ? '#34C759' : 'var(--gold)' }}>{b.payment_status || 'Pending'}</span></span>
                      <span>{b.payment_method || '—'}</span>
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      {b.booking_status === 'Completed' && (
                        <button className="btn-ghost" style={{ padding: '6px 14px', fontSize: 12 }} onClick={() => setReviewing(b)}>
                          Leave Review
                        </button>
                      )}
                      {(b.booking_status === 'Completed' || b.booking_status === 'Confirmed') && (
                        <button className="btn-ghost" style={{ padding: '6px 14px', fontSize: 12 }} onClick={() => downloadReceipt(b)}>
                          Download Receipt
                        </button>
                      )}
                      {canCancel && (
                        <button onClick={() => handleCancel(b.booking_id)} disabled={cancelling === b.booking_id}
                          style={{ padding: '6px 14px', fontSize: 12, borderRadius: 8, border: '1px solid rgba(255,59,48,0.2)', background: 'rgba(255,59,48,0.06)', color: '#FF3B30', cursor: 'pointer', fontWeight: 500 }}>
                          {cancelling === b.booking_id ? 'Cancelling...' : 'Cancel'}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {reviewing && (
        <ReviewModal
          booking={reviewing}
          onClose={() => setReviewing(null)}
          onSubmitted={() => { setReviewing(null); fetchBookings(); }}
        />
      )}
    </div>
  );
}
