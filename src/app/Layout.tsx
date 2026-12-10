import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Banners } from '../components/Banners';
import { useApp } from './AppContext';

export function Layout() {
  const { auth, session } = useApp();
  const navigate = useNavigate();
  return (
    <div className="shell">
      <a className="skip-link" href="#contenu">Aller au contenu</a>
      <header className="topbar">
        <NavLink to="/" className="brand" end>StudioView</NavLink>
        <nav aria-label="Navigation principale" className="topnav">
          <NavLink to="/" end>Accueil</NavLink>
          <NavLink to="/atelier">Œuvres</NavLink>
          <NavLink to="/presentations">Présentations</NavLink>
          <NavLink to="/accrochages">Espaces</NavLink>
          <NavLink to="/archives">Archives</NavLink>
          <NavLink to="/partages">Partages</NavLink>
        </nav>
        {auth.requiresLogin && session && (
          <div className="account">
            <span className="account-email">{session.email}</span>
            <button
              type="button"
              className="link-button"
              onClick={async () => {
                await auth.signOut();
                navigate('/login', { replace: true });
              }}
            >
              Se déconnecter
            </button>
          </div>
        )}
      </header>
      <Banners />
      <main id="contenu" tabIndex={-1}>
        <Outlet />
      </main>
    </div>
  );
}
