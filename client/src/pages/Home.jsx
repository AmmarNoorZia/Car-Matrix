import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
import api from '../api/axios';

export default function Home() {
  const navigate = useNavigate();
  const [featured, setFeatured] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Pull a handful of cars to feature (real data, no dummy)
    const today = new Date().toISOString().slice(0, 10);
    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    api.get(`/cars/search?start=${today}&end=${tomorrow}`)
      .then(({ data }) => setFeatured((data || []).slice(0, 3)))
      .catch(() => setFeatured([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-deep)' }}>
      <Navbar />

      {/* ── Hero ─────────────────────────────── */}
      <section style={{ position: 'relative', overflow: 'hidden', padding: '100px 24px 120px', textAlign: 'center' }}>
        {/* radial accent */}
        <div style={{
          position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
          width: 900, height: 900, borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(44,103,242,0.18) 0%, transparent 60%)',
          pointerEvents: 'none', zIndex: 0,
        }} />
        <div style={{
          position: 'absolute', bottom: '15%', left: 0, width: '100%',
          fontSize: 36, opacity: 0.25, pointerEvents: 'none',
        }} className="animate-drive">🏎️</div>

        <div style={{ position: 'relative', maxWidth: 880, margin: '0 auto', zIndex: 1 }} className="fade-up">
          <span style={{
            display: 'inline-flex', alignItems: 'center', gap: 8,
            padding: '8px 18px', borderRadius: 999,
            background: 'var(--accent-soft)',
            border: '1px solid rgba(98,207,244,0.25)',
            fontSize: 12, fontWeight: 600, letterSpacing: '0.08em',
            textTransform: 'uppercase', color: 'var(--accent-cyan)',
            marginBottom: 28, backdropFilter: 'blur(10px)',
          }}>
            ✦ Pakistan's Premier Car Rental Network
          </span>

          <h1 style={{
            fontSize: 'clamp(40px, 8vw, 80px)',
            lineHeight: 1.02, marginBottom: 24,
            letterSpacing: '-0.04em', fontWeight: 800,
          }}>
            Drive the <br />
            <span className="text-accent">extraordinary.</span>
          </h1>

          <p style={{
            fontSize: 'clamp(15px, 1.6vw, 18px)',
            color: 'var(--text-secondary)',
            maxWidth: 580, margin: '0 auto 44px',
            lineHeight: 1.7,
          }}>
            Rent the world's most premium vehicles — luxury sedans, exotic SUVs, and high-performance machines.
            Booked in seconds. Delivered to your door.
          </p>

          <div style={{ display: 'flex', gap: 14, justifyContent: 'center', flexWrap: 'wrap' }}>
            <button className="btn-primary" style={{ padding: '15px 38px', fontSize: 15, borderRadius: 12 }}
              onClick={() => navigate('/cars')}>
              Browse Fleet →
            </button>
            <button className="btn-ghost" style={{ padding: '15px 32px', fontSize: 15, borderRadius: 12 }}
              onClick={() => navigate('/owner/register')}>
              List Your Car
            </button>
          </div>
        </div>
      </section>

      {/* ── Stats strip ─────────────────────── */}
      <section style={{
        background: 'var(--bg-card)',
        borderTop: '1px solid var(--border)',
        borderBottom: '1px solid var(--border)',
        padding: '36px 24px',
      }}>
        <div style={{
          maxWidth: 960, margin: '0 auto',
          display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(140px,1fr))',
          gap: 24, textAlign: 'center',
        }}>
          {[
            ['50+',    'Premium Vehicles'],
            ['1,200+', 'Happy Customers'],
            ['4.9★',   'Average Rating'],
            ['24/7',   'Customer Support'],
          ].map(([val, lbl]) => (
            <div key={lbl}>
              <div className="text-accent" style={{ fontSize: 30, fontWeight: 800, fontFamily: 'Outfit, sans-serif', marginBottom: 4 }}>
                {val}
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                {lbl}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ── Features ─────────────────────────── */}
      <section style={{ maxWidth: 1200, margin: '0 auto', padding: '100px 24px' }}>
        <div style={{ textAlign: 'center', marginBottom: 56 }} className="fade-up">
          <div style={{ fontSize: 12, fontWeight: 600, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--accent-cyan)', marginBottom: 12 }}>
            Why CarMatrix
          </div>
          <h2 style={{ fontSize: 'clamp(30px, 4.5vw, 44px)', marginBottom: 14 }}>
            Premium service, every drive
          </h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: 15, maxWidth: 540, margin: '0 auto' }}>
            Everything you need for the perfect rental — from booking to drop-off.
          </p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))', gap: 20 }}>
          {[
            { icon: '🛡', title: 'Fully Insured', desc: 'Every rental ships with comprehensive premium coverage and 24/7 roadside assistance.' },
            { icon: '⚡', title: 'Instant Delivery', desc: 'Get your vehicle delivered straight to your doorstep within hours of booking.' },
            { icon: '✦', title: 'Pristine Condition', desc: 'Our fleet is meticulously maintained to showroom standards before every handover.' },
            { icon: '🤵', title: 'Chauffeur On-Demand', desc: 'Add a trained professional driver to any booking for a true VIP experience.' },
          ].map((f, i) => (
            <div key={f.title} className="card card-hover fade-up"
                 style={{ padding: 28, animationDelay: `${i * 0.08}s` }}>
              <div style={{
                width: 48, height: 48, borderRadius: 12,
                background: 'var(--accent-grad-soft)',
                border: '1px solid rgba(98,207,244,0.2)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 22, marginBottom: 18,
              }}>{f.icon}</div>
              <h3 style={{ fontSize: 17, marginBottom: 8, fontWeight: 600 }}>{f.title}</h3>
              <p style={{ color: 'var(--text-secondary)', fontSize: 13.5, lineHeight: 1.6 }}>{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Featured fleet (real data) ────────── */}
      <section style={{ background: 'var(--bg-card)', borderTop: '1px solid var(--border)', padding: '90px 24px' }}>
        <div style={{ maxWidth: 1200, margin: '0 auto' }}>
          <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16, marginBottom: 36 }}>
            <div>
              <div style={{ fontSize: 12, fontWeight: 600, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--accent-cyan)', marginBottom: 10 }}>
                Featured Fleet
              </div>
              <h2 style={{ fontSize: 'clamp(28px, 4vw, 40px)' }}>
                The most sought-after vehicles
              </h2>
            </div>
            <button className="btn-ghost" onClick={() => navigate('/cars')} style={{ padding: '10px 20px' }}>
              View all →
            </button>
          </div>

          {loading ? (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(280px,1fr))', gap: 20 }}>
              {[1,2,3].map(i => <div key={i} className="skeleton" style={{ height: 320 }} />)}
            </div>
          ) : featured.length === 0 ? (
            <div className="card" style={{ padding: 48, textAlign: 'center', color: 'var(--text-muted)' }}>
              No featured vehicles available right now.
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(280px,1fr))', gap: 20 }}>
              {featured.map((c, i) => (
                <div key={c.car_id} className="card card-hover fade-up"
                     style={{ padding: 0, overflow: 'hidden', cursor: 'pointer', animationDelay: `${i * 0.1}s` }}
                     onClick={() => navigate(`/book/${c.car_id}`)}>
                  <div style={{ height: 200, background: 'var(--bg-elevated)', position: 'relative', overflow: 'hidden' }}>
                    {c.image_url
                      ? <img src={c.image_url} alt={c.model} style={{ width: '100%', height: '100%', objectFit: 'cover', transition: 'transform 0.6s' }}
                            onMouseEnter={e => e.currentTarget.style.transform = 'scale(1.06)'}
                            onMouseLeave={e => e.currentTarget.style.transform = 'scale(1)'} />
                      : <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', fontSize: 56 }}>🚗</div>}
                    {c.source === 'Community' && (
                      <span style={{
                        position: 'absolute', top: 12, left: 12,
                        background: 'var(--accent-soft)', color: 'var(--accent-cyan)',
                        border: '1px solid rgba(98,207,244,0.3)',
                        padding: '3px 10px', borderRadius: 999,
                        fontSize: 10, fontWeight: 600, letterSpacing: '0.06em',
                      }}>
                        ✦ Community
                      </span>
                    )}
                    <span style={{
                      position: 'absolute', top: 12, right: 12,
                      background: 'rgba(5,5,7,0.7)', backdropFilter: 'blur(10px)',
                      color: 'var(--text-primary)', border: '1px solid var(--border-strong)',
                      padding: '3px 10px', borderRadius: 999, fontSize: 11, fontWeight: 500,
                    }}>
                      {c.category_name || 'Vehicle'}
                    </span>
                  </div>
                  <div style={{ padding: 22 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 }}>
                      <div>
                        <div style={{ fontFamily: 'Outfit, sans-serif', fontSize: 18, fontWeight: 700 }}>
                          {c.brand} {c.model}
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                          {c.year} · {c.transmission_type}
                        </div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div className="text-accent" style={{ fontSize: 18, fontWeight: 700 }}>
                          Rs {Number(c.price_per_day).toLocaleString()}
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>per day</div>
                      </div>
                    </div>
                    <button className="btn-primary" style={{ width: '100%', padding: 11, fontSize: 13.5 }}>
                      Book Now
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ── How it works ──────────────────────── */}
      <section style={{ padding: '90px 24px' }}>
        <div style={{ maxWidth: 980, margin: '0 auto', textAlign: 'center' }}>
          <div style={{ fontSize: 12, fontWeight: 600, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--accent-cyan)', marginBottom: 12 }}>
            Simple Process
          </div>
          <h2 style={{ fontSize: 'clamp(28px, 4vw, 40px)', marginBottom: 56 }}>How it works</h2>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: 32, position: 'relative' }}>
            {[
              { step: '01', title: 'Pick a vehicle',  desc: 'Browse our curated fleet and choose the car for your trip.' },
              { step: '02', title: 'Book & confirm',  desc: 'Pick your dates, add services, and confirm in under a minute.' },
              { step: '03', title: 'Drive away',      desc: 'Pick up at our hub or have it delivered straight to you.' },
            ].map(s => (
              <div key={s.step} style={{ position: 'relative' }}>
                <div style={{
                  width: 78, height: 78, borderRadius: '50%',
                  background: 'var(--bg-card)',
                  border: '1px solid rgba(98,207,244,0.25)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  margin: '0 auto 22px',
                  fontFamily: 'Outfit, sans-serif',
                  fontSize: 22, fontWeight: 700,
                  color: 'var(--accent-cyan)',
                  boxShadow: '0 0 40px rgba(44,103,242,0.15)',
                }}>{s.step}</div>
                <h3 style={{ fontSize: 17, marginBottom: 8 }}>{s.title}</h3>
                <p style={{ color: 'var(--text-secondary)', fontSize: 13.5, lineHeight: 1.6, maxWidth: 260, margin: '0 auto' }}>
                  {s.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA ───────────────────────────────── */}
      <section style={{ padding: '0 24px 100px' }}>
        <div className="card" style={{
          maxWidth: 1100, margin: '0 auto',
          padding: 'clamp(32px, 6vw, 64px)',
          textAlign: 'center',
          background: 'var(--accent-grad-soft)',
          border: '1px solid rgba(98,207,244,0.2)',
        }}>
          <h2 style={{ fontSize: 'clamp(26px, 4vw, 38px)', marginBottom: 14 }}>
            Ready to drive something extraordinary?
          </h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: 15, maxWidth: 520, margin: '0 auto 28px' }}>
            Join thousands of customers who trust CarMatrix for their journeys.
          </p>
          <button className="btn-primary" style={{ padding: '14px 36px', fontSize: 15 }} onClick={() => navigate('/cars')}>
            Find Your Car →
          </button>
        </div>
      </section>

      {/* ── Footer ────────────────────────────── */}
      <footer style={{ borderTop: '1px solid var(--border)', padding: '32px 24px', textAlign: 'center' }}>
        <div style={{ maxWidth: 1200, margin: '0 auto', color: 'var(--text-muted)', fontSize: 13 }}>
          © {new Date().getFullYear()} CarMatrix · Premium rentals across Pakistan
        </div>
      </footer>
    </div>
  );
}
