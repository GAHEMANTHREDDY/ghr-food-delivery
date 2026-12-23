import { Menu, ShoppingBag, X } from 'lucide-react';
import { useState } from 'react';
import type { AppView } from '../lib/types';

interface HeaderProps {
  currentView: AppView;
  onNavigate: (view: AppView) => void;
  cartCount: number;
  onOpenCart: () => void;
  isAdmin: boolean;
  isPartner: boolean;
  isSignedIn: boolean;
  onOpenLogin: () => void;
}

export function Header({
  currentView,
  onNavigate,
  cartCount,
  onOpenCart,
  isAdmin,
  isPartner,
  isSignedIn,
  onOpenLogin,
}: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: { label: string; view: AppView }[] = [
    { label: 'Menu', view: 'menu' },
    { label: 'Track Order', view: 'track' },
    { label: 'Reservations', view: 'bookings' },
    { label: isSignedIn ? 'Account' : 'Sign In', view: 'account' },
  ];

  if (isPartner || isAdmin) {
    navItems.push({ label: isAdmin ? 'Admin' : 'Partner', view: isAdmin ? 'admin' : 'partner' });
  }

  const handleNav = (view: AppView) => {
    setMobileOpen(false);
    if (view === 'account' && !isSignedIn) {
      onOpenLogin();
      return;
    }
    onNavigate(view);
  };

  return (
    <header className="sticky top-0 z-40 w-full bg-[#09090B]/95 border-b border-[#C9A24B]/20 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-5 md:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="font-display text-lg md:text-xl font-semibold tracking-wider gold-gradient-text whitespace-nowrap shrink-0"
        >
          REDDY ANNA
        </button>

        {/* Zone 2: 4–5 single-line clean typography nav links */}
        <nav className="hidden md:flex items-center gap-7" aria-label="Primary navigation">
          {navItems.map((item) => {
            const active = currentView === item.view;
            return (
              <button
                key={item.view}
                type="button"
                onClick={() => handleNav(item.view)}
                className={`text-sm font-medium transition-colors whitespace-nowrap shrink-0 py-1 border-b ${
                  active
                    ? 'text-[#E5C77B] border-[#C9A24B]'
                    : 'text-[#C8C1B4] border-transparent hover:text-[#F5F2EB]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenCart}
            aria-label={`Open cart with ${cartCount} items`}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#C9A24B] text-[#09090B] text-xs font-semibold hover:bg-[#E5C77B] transition-colors whitespace-nowrap shrink-0"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>Cart</span>
            <span className="font-mono-tabular">({cartCount})</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="md:hidden p-2 rounded-lg text-[#F5F2EB] border border-white/15 hover:border-[#C9A24B]/50"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden border-t border-[#C9A24B]/15 bg-[#0E0E12] px-5 py-4 flex flex-col gap-2"
        >
          {navItems.map((item) => (
            <button
              key={item.view}
              type="button"
              onClick={() => handleNav(item.view)}
              className={`text-left py-2.5 px-3 rounded-lg text-sm font-medium ${
                currentView === item.view
                  ? 'bg-[#C9A24B]/15 text-[#E5C77B]'
                  : 'text-[#C8C1B4] hover:text-[#F5F2EB]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>
      )}
    </header>
  );
}
