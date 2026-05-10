import { useState, useEffect } from 'react';
import api from '../../api/axios';

const STATUS_STYLE = {
  Pending:  { bg: 'rgba(98,207,244,0.12)', color: 'var(--gold)' },
  Approved: { bg: 'rgba(52,199,89,0.12)',  color: '#34C759' },
  Rejected: { bg: 'rgba(255,59,48,0.12)',  color: '#FF3B30' },
};

export default function CarListings() {
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('Pending');
  const [busy, setBusy] = useState(null);
  const [rejectModal, setRejectModal] = useState(null);
  const [rejectReason, setRejectReason] = useState('');

  const fetchListings = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/admin/listings');
      setListings(data);
    } catch { setListings([]); }
    finally { setLoading(false); }
  };
  useEffect(() => { fetchListings(); }, []);

  const handleApprove = async (id) => {
    if (!window.confirm('Approve this listing? It will become bookable by customers.')) return;
    setBusy(id);
    try {
      await api.post(`/admin/listings/${id}/approve`);
      fetchListings();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to approve');
    } finally { setBusy(null); }
  };

  const submitReject = async () => {
    if (!rejectReason.trim()) {
      alert('Please provide a reason');
      return;
    }
    setBusy(rejectModal);
    try {
      await api.post(`/admin/listings/${rejectModal}/reject`, { reason: rejectReason.trim() });
      setRejectModal(null);
      setRejectReason('');
      fetchListings();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to reject');
    } finally { setBusy(null); }
  };

  const filtered = filter === 'all' ? listings : listings.filter(l => l.listing_status === filter);
  const counts = {
    Pending:  listings.filter(l => l.listing_status === 'Pending').length,
    Approved: listings.filter(l => l.listing_status === 'Approved').length,
    Rejected: listings.filter(l => l.listing_status === 'Rejected').length,
  };

  return (
    <div style={{ padding: '32px 32px' }}>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 24, marginBottom: 4 }}>Community Listings</h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: 13 }}>
          Cars submitted by community owners awaiting your review
        </p>
      </div>

      <div style={{ display: 'flex', gap: 4, marginBottom: 20, borderBottom: '1px solid var(--border)' }}>
        {['Pending', 'Approved', 'Rejected', 'all'].map(f => (
          <button key={f} onClick={() => setFilter(f)}
            style={{
              padding: '10px 18px', background: 'none', cursor: 'pointer',
              fontSize: 13, fontWeight: 500,
              color: filter === f ? 'var(--gold)' : 'var(--text-secondary)',
              border: 'none',
              borderBottom: `2px solid ${filter === f ? 'var(--gold)' : 'transparent'}`,
              display: 'flex', alignItems: 'center', gap: 6,
            }}>
            {f === 'all' ? 'All' : f}
            {f !== 'all' && counts[f] > 0 && (
              <span style={{ fontSize: 11, padding: '1px 7px', borderRadius: 10,
                background: filter === f ? 'rgba(98,207,244,0.15)' : 'var(--bg-elevated)',
                color: filter === f ? 'var(--gold)' : 'var(--text-muted)' }}>
                {counts[f]}
              </span>
            )}
          </button>
        ))}
      </div>

      {loading ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {[1,2,3].map(i => (
            <div key={i} className="card" style={{ padding: 20 }}>
              <div className="skeleton" style={{ height: 18, width: '60%', marginBottom: 8 }} />
              <div className="skeleton" style={{ height: 14, width: '40%' }} />
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="card" style={{ padding: 60, textAlign: 'center' }}>
          <div style={{ fontSize: 40, marginBottom: 12 }}>📭</div>
          <div style={{ fontSize: 14, color: 'var(--text-secondary)' }}>
            No {filter === 'all' ? '' : filter.toLowerCase()} listings
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {filtered.map(l => {
            const st = STATUS_STYLE[l.listing_status];
            return (
              <div key={l.car_id} className="card" style={{ padding: 22, display: 'flex', gap: 18, flexWrap: 'wrap' }}>
                <div style={{ width: 140, height: 100, borderRadius: 10, background: 'var(--bg-elevated)', overflow: 'hidden', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 32 }}>
                  {l.image_url ? (
                    <img src={l.image_url} alt={`${l.brand} ${l.model}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  ) : '🚗'}
                </div>

                <div style={{ flex: 1, minWidth: 240 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6, flexWrap: 'wrap' }}>
                    <span style={{ fontFamily: 'Outfit, system-ui, sans-serif', fontSize: 17, fontWeight: 600 }}>
                      {l.brand} {l.model} ({l.year})
                    </span>
                    <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: 10, fontWeight: 600, background: st.bg, color: st.color }}>
                      {l.listing_status}
                    </span>
                  </div>

                  <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 10 }}>
                    {l.category_name} · {l.transmission_type} · {l.fuel_type} · {l.seating_capacity} seats
                  </div>

                  {l.description && (
                    <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 10, lineHeight: 1.5 }}>
                      {l.description}
                    </div>
                  )}

                  <div style={{ fontSize: 12, color: 'var(--text-muted)', borderTop: '1px solid var(--border)', paddingTop: 10, marginTop: 6 }}>
                    <strong style={{ color: 'var(--text-secondary)' }}>Owner:</strong> {l.owner_name} · {l.owner_email} · {l.owner_phone}
                  </div>

                  {l.listing_status === 'Rejected' && l.rejection_reason && (
                    <div style={{ fontSize: 12, color: '#FF3B30', marginTop: 6 }}>
                      Reason: {l.rejection_reason}
                    </div>
                  )}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
                  <div style={{ fontSize: 22, fontWeight: 700, color: 'var(--gold)', fontFamily: 'Outfit, system-ui, sans-serif' }}>
                    Rs. {Number(l.price_per_day).toLocaleString()}
                    <span style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 400, fontFamily: 'inherit' }}> /day</span>
                  </div>

                  {l.listing_status === 'Pending' && (
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button onClick={() => setRejectModal(l.car_id)} disabled={busy === l.car_id}
                        style={{ padding: '8px 16px', fontSize: 12, borderRadius: 8, border: '1px solid rgba(255,59,48,0.2)', background: 'rgba(255,59,48,0.06)', color: '#FF3B30', cursor: 'pointer', fontWeight: 500 }}>
                        Reject
                      </button>
                      <button className="btn-gold" onClick={() => handleApprove(l.car_id)} disabled={busy === l.car_id}
                        style={{ padding: '8px 16px', fontSize: 12 }}>
                        {busy === l.car_id ? '...' : 'Approve'}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {rejectModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 200, padding: 24 }}>
          <div className="card fade-up" style={{ width: '100%', maxWidth: 480, padding: 28 }}>
            <h2 style={{ fontSize: 18, fontFamily: 'Outfit, system-ui, sans-serif', marginBottom: 6 }}>Reject Listing</h2>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 18 }}>
              The owner will see this reason. Be specific.
            </p>
            <textarea
              className="input-base"
              style={{ minHeight: 100, resize: 'vertical', fontSize: 13, marginBottom: 16 }}
              placeholder="e.g. Insurance documents missing, photos do not match description, etc."
              value={rejectReason}
              onChange={e => setRejectReason(e.target.value)}
              autoFocus
            />
            <div style={{ display: 'flex', gap: 10 }}>
              <button className="btn-ghost" style={{ flex: 1 }} onClick={() => { setRejectModal(null); setRejectReason(''); }}>
                Cancel
              </button>
              <button onClick={submitReject} disabled={busy === rejectModal}
                style={{ flex: 2, padding: '10px 20px', borderRadius: 8, border: 'none', background: '#FF3B30', color: '#fff', cursor: 'pointer', fontWeight: 600, fontSize: 13 }}>
                {busy === rejectModal ? 'Rejecting...' : 'Confirm Rejection'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
