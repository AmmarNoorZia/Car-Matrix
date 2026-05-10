import { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../api/axios';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [isOwner, setIsOwner] = useState(false);
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    if (user?.role === 'Customer') {
      api.get('/users/me')
        .then(({ data }) => setIsOwner(!!data.owner_id))
        .catch(() => setIsOwner(false));
    } else {
      setIsOwner(false);
    }
  }, [user?.role, location.pathname]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => { setOpen(false); }, [location.pathname]);

  const handleLogout = () => { logout(); navigate('/login'); };
  const isActive = (p) => location.pathname === p;

  const links = [
    { to: '/',      label: 'Home' },
    { to: '/cars',  label: 'Browse Cars' },
    ...(user ? [{ to: '/bookings', label: 'My Bookings' }] : []),
    ...(user?.role === 'Customer'
        ? (isOwner
            ? [{ to: '/owner/dashboard', label: 'Host Dashboard' }]
            : [{ to: '/owner/register',  label: 'Become a Host' }])
        : []),
    ...(user ? [{ to: '/profile', label: 'My Profile' }] : []),
    ...(user?.role === 'Admin'  ? [{ to: '/admin', label: 'Admin' }] : []),
    ...(user?.role === 'Driver' ? [{ to: '/driver/dashboard', label: 'Driver' }] : []),
  ];

  return (
    <>
      <nav style={{
        position: 'sticky', top: 0, zIndex: 100,
        background: scrolled ? 'rgba(5,5,7,0.85)' : 'rgba(5,5,7,0.55)',
        backdropFilter: 'blur(18px)', WebkitBackdropFilter: 'blur(18px)',
        borderBottom: `1px solid ${scrolled ? 'var(--border-strong)' : 'var(--border)'}`,
        transition: 'all 0.25s ease',
      }}>
        <div style={{
          maxWidth: 1280, margin: '0 auto', height: 70,
          padding: '0 24px',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        }}>
          {/* Logo */}
          <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{
              width: 38, height: 38, borderRadius: 11,
              background: 'var(--accent-grad)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 17, fontWeight: 800, color: '#fff',
              boxShadow: '0 6px 18px var(--accent-glow)',
            }}>C</div>
            <span style={{
              fontFamily: 'Outfit, sans-serif',
              fontSize: 20, fontWeight: 700,
              letterSpacing: '-0.02em',
            }}>
              Car<span className="text-accent">Matrix</span>
            </span>
          </Link>

          {/* Desktop links */}
          <div className="navbar-links" style={{
            display: 'flex', alignItems: 'center', gap: 4,
          }}>
            {links.map(link => (
              <Link key={link.to} to={link.to} style={{
                padding: '8px 14px', borderRadius: 8,
                fontSize: 13.5, fontWeight: 500,
                color: isActive(link.to) ? 'var(--accent-cyan)' : 'var(--text-secondary)',
                background: isActive(link.to) ? 'var(--accent-soft)' : 'transparent',
                transition: 'var(--transition)',
                whiteSpace: 'nowrap',
              }}>{link.label}</Link>
            ))}
          </div>

          {/* Auth area */}
          <div className="navbar-auth" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {user ? (
              <>
                <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                  Hi, <span style={{ color: 'var(--accent-cyan)', fontWeight: 600 }}>{user.name?.split(' ')[0]}</span>
                </span>
                <button onClick={handleLogout} className="btn-ghost" style={{ padding: '8px 16px', fontSize: 13 }}>
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link to="/login">
                  <button className="btn-ghost" style={{ padding: '8px 18px', fontSize: 13 }}>Login</button>
                </Link>
                <Link to="/register">
                  <button className="btn-primary" style={{ padding: '8px 20px', fontSize: 13 }}>Register</button>
                </Link>
              </>
            )}
          </div>

          {/* Mobile burger */}
          <button className="navbar-burger" onClick={() => setOpen(o => !o)}
            aria-label="Open menu"
            style={{
              display: 'none', background: 'transparent', border: 'none',
              color: 'var(--text-primary)', cursor: 'pointer', fontSize: 24, padding: 6,
            }}>
            {open ? '✕' : '☰'}
          </button>
        </div>

        {/* Mobile drawer */}
        {open && (
          <div className="navbar-mobile" style={{
            display: 'none', flexDirection: 'column',
            padding: '12px 24px 22px',
            borderTop: '1px solid var(--border)',
            background: 'rgba(5,5,7,0.95)',
            backdropFilter: 'blur(18px)',
          }}>
            {links.map(link => (
              <Link key={link.to} to={link.to} style={{
                padding: '12px 14px', borderRadius: 8, fontSize: 14, fontWeight: 500,
                color: isActive(link.to) ? 'var(--accent-cyan)' : 'var(--text-secondary)',
                background: isActive(link.to) ? 'var(--accent-soft)' : 'transparent',
              }}>{link.label}</Link>
            ))}
            <div style={{ borderTop: '1px solid var(--border)', marginTop: 10, paddingTop: 14, display: 'flex', gap: 10 }}>
              {user ? (
                <>
                  <span style={{ flex: 1, fontSize: 13, color: 'var(--text-secondary)', alignSelf: 'center' }}>
                    {user.name}
                  </span>
                  <button onClick={handleLogout} className="btn-ghost" style={{ padding: '8px 16px', fontSize: 13 }}>Logout</button>
                </>
              ) : (
                <>
                  <Link to="/login" style={{ flex: 1 }}>
                    <button className="btn-ghost" style={{ width: '100%', padding: '10px', fontSize: 13 }}>Login</button>
                  </Link>
                  <Link to="/register" style={{ flex: 1 }}>
                    <button className="btn-primary" style={{ width: '100%', padding: '10px', fontSize: 13 }}>Register</button>
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </nav>

      {/* Responsive rules in inline <style> so we don't need a CSS module */}
      <style>{`
        @media (max-width: 900px) {
          .navbar-links { display: none !important; }
          .navbar-auth  { display: none !important; }
          .navbar-burger { display: inline-flex !important; }
          .navbar-mobile { display: flex !important; }
        }
      `}</style>
    </>
  );
}
