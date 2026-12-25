import React, { useState, useRef, useEffect } from 'react';
import { Menu, X, User, ChevronDown, LogOut, Check, SlidersHorizontal, BadgePercent } from 'lucide-react';
import { useCurrency, Currency, CURRENCIES } from '../context/CurrencyContext';
import { useAuth } from '../context/AuthContext';
import { useComparison } from '../context/ComparisonContext';
import { HeaderSearchBar } from './HeaderSearchBar';

interface NavbarProps {
  currentPath: string;
  onNavigate: (path: string) => void;
}

export const Navbar: React.FC<NavbarProps> = ({ currentPath, onNavigate }) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [currencyDropdownOpen, setCurrencyDropdownOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const {
    currency,
    setCurrency,
    detectedCountry,
    userIp,
    isAutoDetected,
    resetToIpCurrency,
  } = useCurrency();
  const { user, logout } = useAuth();
  const { comparedSlugs, openComparisonModal } = useComparison();

  const currencyRef = useRef<HTMLDivElement>(null);
  const userRef = useRef<HTMLDivElement>(null);

  // Close dropdowns on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (currencyRef.current && !currencyRef.current.contains(e.target as Node)) {
        setCurrencyDropdownOpen(false);
      }
      if (userRef.current && !userRef.current.contains(e.target as Node)) {
        setUserDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const navLinks = [
    { label: 'Multi-day Tours', path: '/tours' },
    { label: 'Day Tours', path: '/day-tours' },
    { label: 'Destinations', path: '/destinations' },
    // Advisors see full prices, so there are no deals for them.
    ...(user?.role === 'advisor' ? [] : [{ label: 'Deals', path: '/deals' }]),
    { label: 'Journal', path: '/blog' },
    { label: 'About Us', path: '/about' },
    { label: 'Contact', path: '/contact' },
  ];

  const handleLinkClick = (path: string) => {
    onNavigate(path);
    setMobileMenuOpen(false);
    setUserDropdownOpen(false);
    setCurrencyDropdownOpen(false);
  };

  const currencyList: Currency[] = ['USD', 'EUR', 'AUD', 'NZD', 'CAD', 'GBP'];

  return (
    <header data-sticky-header className="sticky top-[var(--sale-bar)] z-50 border-b border-border bg-white/96 backdrop-blur-md">
      <div className="container-page flex h-18 items-center justify-between gap-3 sm:gap-6 lg:gap-8">
        {/* Zone 1: Brand Wordmark */}
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            handleLinkClick('/');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="inline-flex items-center shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-sm transition-opacity hover:opacity-90"
          aria-label="Atlas Global Tours Home"
        >
          <img
            src="/atlas-logo.png"
            alt="Atlas Global Tours"
            className="h-[37px] w-auto object-contain"
          />
        </a>

        {/* Zone 2: Clean Single-Line Navigation Links */}
        <nav className="hidden xl:flex items-center gap-4 2xl:gap-6" aria-label="Main navigation">
          {navLinks.map((link) => {
            const isActive =
              currentPath === link.path ||
              (link.path !== '/' && currentPath.startsWith(link.path));
            return (
              <a
                key={link.path}
                href={link.path}
                onClick={(e) => { e.preventDefault(); handleLinkClick(link.path); }}
                className={`relative py-2 text-sm font-semibold whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:text-primary ${
                  isActive
                    ? 'text-primary'
                    : link.path === '/deals'
                      ? 'text-cta hover:text-cta/80'
                      : 'text-foreground/85 hover:text-primary'
                }`}
              >
                {link.path === '/deals' ? (
                  <span className="inline-flex items-center gap-1">
                    <BadgePercent className="size-4" aria-hidden="true" />
                    {link.label}
                  </span>
                ) : (
                  link.label
                )}
                {isActive && (
                  <span
                    className="absolute inset-x-0 -bottom-[1.15rem] h-[2.5px] bg-primary rounded-full"
                    aria-hidden="true"
                  />
                )}
              </a>
            );
          })}
        </nav>

        {/* Zone 3: Search, Currency & Primary Traveler Action */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          <HeaderSearchBar onNavigate={handleLinkClick} />

          {/* Quick Tour Comparison Trigger (only when user has selected tours) */}
          {comparedSlugs.length > 0 && (
            <button
              type="button"
              onClick={openComparisonModal}
              className="inline-flex items-center gap-1.5 h-9 px-2 sm:px-3 rounded-lg border border-primary/25 bg-secondary text-secondary-foreground hover:bg-primary/15 transition-colors text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
              title={`Compare ${comparedSlugs.length} selected tour${comparedSlugs.length !== 1 ? 's' : ''}`}
            >
              <SlidersHorizontal className="size-3.5" />
              <span className="sr-only 2xl:not-sr-only">Compare</span>
              <span className="tabular-nums font-bold">({comparedSlugs.length})</span>
            </button>
          )}

          {/* Clean Currency Switcher (narrow phones use the one in the mobile menu, so the menu button fits) */}
          <div className="relative hidden min-[480px]:block" ref={currencyRef}>
            <button
              type="button"
              onClick={() => setCurrencyDropdownOpen(!currencyDropdownOpen)}
              className="inline-flex items-center gap-1.5 h-9 px-2.5 rounded-lg border border-border bg-white hover:bg-paper transition-colors text-xs font-semibold text-foreground cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              title={`Active Currency: ${currency} (${CURRENCIES[currency].name})`}
              aria-label="Toggle currency selector"
              aria-expanded={currencyDropdownOpen}
            >
              <span className="text-xs leading-none select-none">{CURRENCIES[currency].flag}</span>
              <span className="tracking-tight">{currency}</span>
              <ChevronDown
                className={`size-3.5 text-muted-foreground transition-transform duration-150 ${
                  currencyDropdownOpen ? 'rotate-180 text-foreground' : ''
                }`}
              />
            </button>

            {currencyDropdownOpen && (
              <div className="absolute right-0 mt-2 w-64 rounded-xl border border-border bg-white p-2 shadow-xl z-50">
                <div className="px-2.5 py-2 border-b border-border mb-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[0.7rem] font-bold text-ink uppercase tracking-wider">
                      Display Currency
                    </span>
                    <a
                      href="https://www.oanda.com/currency-converter/en/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[0.68rem] font-semibold text-primary hover:underline"
                    >
                      OANDA FX
                    </a>
                  </div>

                  <div className="flex items-center justify-between gap-1.5 mt-1 text-[0.68rem] text-muted-foreground">
                    <span className="truncate">
                      {detectedCountry ? `Detected: ${detectedCountry}` : userIp ? `IP ${userIp}` : 'Auto-detected'}
                    </span>
                    {isAutoDetected ? (
                      <span className="text-[0.65rem] font-semibold text-primary shrink-0">
                        Auto
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          resetToIpCurrency();
                        }}
                        className="text-[0.65rem] text-primary hover:underline font-semibold cursor-pointer shrink-0"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                </div>

                <div className="space-y-0.5">
                  {currencyList.map((c) => {
                    const info = CURRENCIES[c];
                    const isSelected = currency === c;
                    return (
                      <button
                        key={c}
                        type="button"
                        onClick={() => {
                          setCurrency(c);
                          setCurrencyDropdownOpen(false);
                        }}
                        className={`w-full text-left px-2.5 py-2 text-xs rounded-lg font-medium cursor-pointer transition-colors flex items-center justify-between ${
                          isSelected
                            ? 'bg-primary text-primary-foreground font-semibold'
                            : 'text-foreground hover:bg-paper'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span className="text-sm select-none">{info.flag}</span>
                          <span className="font-semibold">{info.code}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className={`text-[0.7rem] ${isSelected ? 'text-primary-foreground/90' : 'text-muted-foreground'}`}>
                            {info.name}
                          </span>
                          {isSelected && <Check className="size-3.5 shrink-0" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Primary Action: Traveler Portal / My Bookings */}
          {user ? (
            <div className="relative" ref={userRef}>
              <button
                type="button"
                onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                aria-expanded={userDropdownOpen}
                className="inline-flex items-center gap-1.5 h-9 text-xs font-semibold text-primary-foreground bg-primary hover:bg-primary/90 rounded-lg px-3.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <User className="size-3.5 shrink-0" />
                <span className="sr-only sm:not-sr-only sm:truncate sm:max-w-[120px]">{user.name}</span>
                <ChevronDown className="size-3.5 shrink-0" />
              </button>

              {userDropdownOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-xl border border-border bg-white p-1.5 shadow-xl z-50">
                  <div className="px-3 py-2 text-[0.72rem] text-muted-foreground border-b border-border">
                    Traveler Account
                    <span className="font-semibold text-foreground truncate block mt-0.5">
                      {user.email}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleLinkClick('/account')}
                    className="w-full text-left px-3 py-2 text-xs rounded-lg font-semibold text-foreground hover:bg-paper cursor-pointer transition-colors flex items-center justify-between mt-1"
                  >
                    <span>My Bookings & Vouchers</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setUserDropdownOpen(false);
                      logout();
                    }}
                    className="w-full text-left px-3 py-2 text-xs rounded-lg font-medium text-destructive hover:bg-destructive/10 cursor-pointer transition-colors border-t border-border mt-1 flex items-center gap-1.5"
                  >
                    <LogOut className="size-3.5" />
                    <span>Sign out</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => handleLinkClick('/login')}
              className="inline-flex items-center gap-1.5 h-9 text-xs font-semibold text-primary-foreground bg-primary hover:bg-primary/90 rounded-lg px-3.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
            >
              <User className="size-3.5 shrink-0" />
              <span className="sr-only sm:not-sr-only">My Bookings</span>
            </button>
          )}

          {/* Mobile Menu Button */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Toggle menu"
            className="inline-flex size-10 items-center justify-center rounded-lg border border-border xl:hidden text-foreground hover:bg-paper cursor-pointer"
          >
            {mobileMenuOpen ? <X className="size-4" /> : <Menu className="size-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer Navigation */}
      {mobileMenuOpen && (
        <div className="border-t border-border bg-white xl:hidden shadow-lg">
          <nav className="container-page flex flex-col py-4">
            {navLinks.map((link) => {
              const isActive =
                currentPath === link.path ||
                (link.path !== '/' && currentPath.startsWith(link.path));
              return (
                <a
                  key={link.path}
                  href={link.path}
                  onClick={(e) => { e.preventDefault(); handleLinkClick(link.path); }}
                  className={`border-b border-border/70 py-3.5 text-left text-sm font-semibold cursor-pointer ${
                    isActive ? 'text-primary' : link.path === '/deals' ? 'text-cta' : 'text-foreground'
                  }`}
                >
                  {link.label}
                </a>
              );
            })}

            <div className="pt-4 space-y-2">
              {user ? (
                <>
                  <button
                    type="button"
                    onClick={() => handleLinkClick('/account')}
                    className="w-full text-left py-2.5 px-3.5 rounded-lg text-sm font-semibold text-primary-foreground bg-primary cursor-pointer"
                  >
                    My Bookings & Travel Vouchers
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      logout();
                      setMobileMenuOpen(false);
                    }}
                    className="w-full text-left py-2 px-3 text-sm font-medium text-destructive cursor-pointer flex items-center gap-2"
                  >
                    <LogOut className="size-4" />
                    <span>Sign out ({user.name})</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => handleLinkClick('/login')}
                  className="w-full text-left py-2.5 px-3.5 rounded-lg text-sm font-semibold text-primary-foreground bg-primary cursor-pointer flex items-center gap-2"
                >
                  <User className="size-4" />
                  <span>Traveler Login & Booking Lookup</span>
                </button>
              )}
            </div>

            {/* Mobile Currency Switcher */}
            <div className="pt-4 pb-2 border-t border-border mt-4 space-y-2">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span className="font-semibold uppercase tracking-wider text-[0.7rem]">
                  Currency
                </span>
                <span className="text-[0.68rem] font-medium">
                  {detectedCountry ? detectedCountry : 'Auto'}
                </span>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                {currencyList.map((c) => {
                  const info = CURRENCIES[c];
                  const isSelected = currency === c;
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setCurrency(c)}
                      className={`py-2 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-paper text-foreground border border-border'
                      }`}
                    >
                      <span className="text-xs">{info.flag}</span>
                      <span>{info.code}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quick Impact Links */}
            <div className="pt-3 border-t border-border mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
              <button
                type="button"
                onClick={() => handleLinkClick('/sustainable-tourism')}
                className="hover:text-primary transition-colors cursor-pointer"
              >
                Sustainable Tourism
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => handleLinkClick('/responsible-travel')}
                className="hover:text-primary transition-colors cursor-pointer"
              >
                Responsible Travel
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => handleLinkClick('/atlas-cares')}
                className="text-primary font-semibold hover:underline cursor-pointer"
              >
                Atlas Cares
              </button>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
};
