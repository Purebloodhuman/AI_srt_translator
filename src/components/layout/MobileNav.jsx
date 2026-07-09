import { Link, useLocation } from 'react-router-dom';
import { Home, PenLine } from 'lucide-react';

const navItems = [
  { to: '/', icon: Home, label: 'Home', id: 'nav-home' },
  { to: '/editor', icon: PenLine, label: 'Editor', id: 'nav-editor' },
];

export default function MobileNav() {
  const { pathname } = useLocation();

  return (
    <nav className="mobile-nav fixed bottom-0 left-0 right-0 z-50 flex md:hidden safe-area-pb">
      {navItems.map(({ to, icon: Icon, label, id }) => {
        const active = pathname === to || (to === '/editor' && pathname === '/translating');
        return (
          <Link
            key={to}
            to={to}
            id={id}
            className={`flex-1 flex flex-col items-center gap-1 py-3 transition-all ${
              active
                ? 'text-[var(--color-violet-light)]'
                : 'text-[var(--color-text-dim)] hover:text-[var(--color-text-muted)]'
            }`}
          >
            <Icon size={22} strokeWidth={active ? 2.5 : 1.8} />
            <span className="text-[10px] font-medium">{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
