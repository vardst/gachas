import { lazy, Suspense, useEffect, useState } from 'react';
import { HashRouter, Link, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import Hall from './pages/Hall';
import TierList from './pages/TierList';
import { setSound, soundOn } from './lib/sound';

// The 3D code is only needed in front of a machine.
const Play = lazy(() => import('./pages/Play'));

export default function App() {
  return (
    <HashRouter>
      <Top />
      <Suspense fallback={<p className="wait">Wheeling the machine in…</p>}>
        <Routes>
          <Route path="/" element={<Hall />} />
          <Route path="/tier-list" element={<TierList />} />
          <Route path="/play/:slug" element={<Play />} />
          <Route path="*" element={<Lost />} />
        </Routes>
      </Suspense>
    </HashRouter>
  );
}

function Top() {
  const { pathname } = useLocation();
  const [sound, setOn] = useState(soundOn);
  useEffect(() => { if (pathname !== '/') window.scrollTo(0, 0); }, [pathname]);
  return (
    <header className="top">
      <Link to="/" className="brand">Gacha Lab</Link>
      <nav>
        <NavLink to="/" end>Machines</NavLink>
        <NavLink to="/tier-list">Tier list</NavLink>
        <button className="sound" aria-pressed={sound} onClick={() => { setSound(!sound); setOn(!sound); }}>
          Sound {sound ? 'on' : 'off'}
        </button>
      </nav>
    </header>
  );
}

function Lost() {
  return <main className="lost"><h1>Nothing here</h1><p>That page does not exist.</p><Link to="/" className="btn red">See the machines</Link></main>;
}
