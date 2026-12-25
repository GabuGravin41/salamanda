'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Landmark,
  TrendingUp,
  Percent,
  CalendarDays,
  CalendarRange,
  BellRing,
  Scale,
  ShieldCheck,
  Search,
  Menu,
  Newspaper,
  BookOpen,
} from 'lucide-react';
import { ThemeToggle } from './ThemeToggle';
import { GlobalSearchDialog } from './GlobalSearchDialog';
import { SalamandaLogo } from './ui/SalamandaLogo';

const primaryNavigation = [
  { label: 'Front Page & Yields', href: '/', icon: LayoutDashboard },
  { label: 'Kenya Gazette', href: '/gazette', icon: Newspaper },
  { label: 'Sovereign bonds & IFBs', href: '/bonds', icon: Landmark },
  { label: 'T-Bill auctions', href: '/tbills', icon: Percent },
  { label: 'MMF leaderboard', href: '/mmf', icon: TrendingUp },
  { label: 'NSE dividends', href: '/dividends', icon: CalendarDays },
  { label: 'Corporate autopsies', href: '/autopsies', icon: BookOpen },
];

const researchNavigation = [
  { label: 'Net-yield comparator', href: '/compare', icon: Scale },
  { label: 'Bond ladder planner', href: '/ladder', icon: CalendarRange },
  { label: 'Yield alerts', href: '/alerts', icon: BellRing },
  { label: 'Sources & freshness', href: '/sources', icon: ShieldCheck },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('salamanda-sidebar-collapsed');
      if (saved === 'true') setSidebarCollapsed(true);
    } catch {}
  }, []);

  const handleLogoToggle = () => {
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setMobileMenuOpen(false);
      return;
    }
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('salamanda-sidebar-collapsed', String(next));
      } catch {}
      return next;
    });
  };

  // Keyboard shortcut listener for Cmd+K and /
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if (e.key === '/' && !['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)) {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const allNav = [...primaryNavigation, ...researchNavigation];
  const currentNav =
    allNav.find((n) => n.href === pathname)?.label || 'Kenya Real-Economy Dispatch';

  return (
    <div className="app-shell">
      {/* Mobile Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 bg-black/40 z-20 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Editorial Left Navigation */}
      <aside
        className={`sidebar ${sidebarCollapsed ? 'sidebar-collapsed' : ''} ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <button
          type="button"
          className="brand mb-5 w-full bg-transparent border-0 cursor-pointer text-left hover:opacity-85 transition-opacity"
          onClick={handleLogoToggle}
          title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-expanded={!sidebarCollapsed}
        >
          {sidebarCollapsed ? (
            <SalamandaLogo size={30} variant="symbol" />
          ) : (
            <SalamandaLogo size={36} variant="full" />
          )}
        </button>

        {/* Primary Sections */}
        {!sidebarCollapsed && <div className="nav-label">SECTIONS</div>}
        <nav className="main-nav">
          {primaryNavigation.map((n) => {
            const isActive = pathname === n.href;
            return (
              <Link
                key={n.href}
                href={n.href}
                title={sidebarCollapsed ? n.label : undefined}
                aria-label={n.label}
                onClick={() => setMobileMenuOpen(false)}
                className={`nav-link ${isActive ? 'nav-active' : ''}`}
              >
                <n.icon size={16} className="shrink-0" />
                {!sidebarCollapsed && <span className="truncate">{n.label}</span>}
              </Link>
            );
          })}
        </nav>

        {/* Calculators & Reference */}
        {!sidebarCollapsed ? (
          <div className="nav-label mt-6">TOOLS &amp; VERIFICATION</div>
        ) : (
          <div className="my-3 border-t border-border/60" />
        )}
        <nav className="main-nav">
          {researchNavigation.map((n) => {
            const isActive = pathname === n.href;
            return (
              <Link
                key={n.href}
                href={n.href}
                title={sidebarCollapsed ? n.label : undefined}
                aria-label={n.label}
                onClick={() => setMobileMenuOpen(false)}
                className={`nav-link ${isActive ? 'nav-active' : ''}`}
              >
                <n.icon size={16} className="shrink-0" />
                {!sidebarCollapsed && <span className="truncate">{n.label}</span>}
              </Link>
            );
          })}
        </nav>

        {/* Clean Editorial Colophon */}
        {!sidebarCollapsed && (
          <div className="sidebar-bottom pt-4 border-t border-border/60 text-[11px] text-muted-foreground space-y-1">
            <p className="font-medium text-foreground">Free Public Edition</p>
            <p>Kenya · KES · CBK, CMA, NSE &amp; Kenya Gazette</p>
          </div>
        )}
      </aside>

      {/* Main Content Shell */}
      <div className={`main-shell ${sidebarCollapsed ? 'main-shell-collapsed' : ''}`}>
        <header className="topbar">
          <div className="flex items-center gap-2.5 text-sm min-w-0">
            <button
              type="button"
              className="lg:hidden p-1.5 text-muted-foreground hover:text-foreground shrink-0"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Toggle navigation"
            >
              <Menu size={18} />
            </button>
            <span className="font-medium text-foreground truncate">{currentNav}</span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Real Search Trigger */}
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search bonds, MMFs, and notices"
              className="flex items-center gap-2 px-2.5 py-1.5 rounded border border-border bg-card text-muted-foreground hover:text-foreground hover:bg-muted text-xs transition-colors cursor-pointer"
            >
              <Search size={13} />
              <span className="hidden sm:inline">Search bonds, MMFs, notices</span>
              <span className="sm:hidden">Search</span>
              <kbd className="px-1 py-0.5 text-[10px] bg-muted border border-border rounded ml-1 hidden sm:inline">
                /
              </kbd>
            </button>

            <ThemeToggle />
          </div>
        </header>

        <main className="page-content">
          {children}

          <footer className="page-footer">
            <span>Source-cited Kenyan public market &amp; Gazette dispatch</span>
            <span>Independent · Not financial or legal advice</span>
            <span className="font-mono">All figures KES</span>
          </footer>
        </main>
      </div>

      {/* Global Search Dialog */}
      <GlobalSearchDialog isOpen={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  );
}
