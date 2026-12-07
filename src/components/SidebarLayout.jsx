import { useState } from 'react';
import {
  LayoutGrid,
  FilePlus2,
  UsersRound,
  BadgeCheck,
  BarChart3,
  SlidersHorizontal,
  LogOut,
  Menu,
  X,
  ShieldCheck,
  Search,
  Bell,
  UserCircle2,
  Palette,
  ChevronRight,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';

const BASE_MENU_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', shortLabel: 'Home', breadcrumb: 'Overview', icon: LayoutGrid },
  { id: 'new-lending', label: 'Add New Lending', shortLabel: 'New Bond', breadcrumb: 'New Bond', icon: FilePlus2 },
  { id: 'borrowers', label: 'Active Borrowers', shortLabel: 'Borrowers', breadcrumb: 'Active Loans', icon: UsersRound },
  { id: 'settlement', label: 'Settlement & Payslip', shortLabel: 'Settle', breadcrumb: 'No-Due Payslip', icon: BadgeCheck },
  { id: 'revenue', label: 'Revenue & Analytics', shortLabel: 'Analytics', breadcrumb: 'Revenue', icon: BarChart3 },
  { id: 'settings', label: 'Settings & Profile', shortLabel: 'Settings', breadcrumb: 'Setting', icon: SlidersHorizontal },
];

const ADMIN_MENU_ITEMS = [
  { id: 'approvals', label: 'Admin Dashboard', shortLabel: 'Approvals', breadcrumb: 'Admin Approvals', icon: ShieldCheck },
  { id: 'settings', label: 'Settings & Profile', shortLabel: 'Settings', breadcrumb: 'Setting', icon: SlidersHorizontal },
];

export default function SidebarLayout({
  activeTab,
  onTabChange,
  lenderProfile,
  searchQuery,
  onSearchChange,
  alertCount = 0,
  pendingApprovalsCount = 0,
  children,
}) {
  const { logout, user, isAdmin } = useAuth();
  const { theme, themeId, setThemeId, themes } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  const MENU_ITEMS = isAdmin ? ADMIN_MENU_ITEMS : BASE_MENU_ITEMS;

  const handleSelect = (id) => {
    onTabChange(id);
    setMobileOpen(false);
  };

  const handleSearchKeyDown = (e) => {
    if (e.key === 'Enter' && searchQuery.trim()) {
      onTabChange('borrowers');
    }
  };

  const activeNav = MENU_ITEMS.find((n) => n.id === activeTab) || MENU_ITEMS[0];

  const renderNavItem = (item, isCompact = false) => {
    const Icon = item.icon;
    const active = activeTab === item.id;
    return (
      <button
        key={item.id}
        onClick={() => handleSelect(item.id)}
        title={isCompact ? item.label : undefined}
        style={active ? { backgroundColor: theme.primary, color: theme.btnText } : undefined}
        className={`w-full flex items-center ${
          isCompact ? 'justify-center px-2' : 'gap-3 px-3'
        } py-2 rounded-xl text-sm font-medium transition-all ${
          active
            ? 'shadow-sm'
            : 'text-stone-600 hover:bg-stone-100/90 hover:text-stone-900'
        }`}
      >
        <span
          className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
            active ? 'bg-white/20' : 'bg-stone-100 text-stone-500'
          }`}
        >
          <Icon className="w-4 h-4" strokeWidth={2} />
        </span>
        {!isCompact && <span className="truncate flex-1 text-left">{item.label}</span>}
        {!isCompact && item.id === 'approvals' && pendingApprovalsCount > 0 && (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500 text-white">
            {pendingApprovalsCount}
          </span>
        )}
      </button>
    );
  };

  const SidebarContent = ({ isCompact = false, isMobile = false }) => (
    <div className="flex flex-col h-full bg-white border-r border-stone-200/90">
      {/* Top Brand Header */}
      <div
        className="px-4 pt-3.5 pb-5 transition-colors border-b border-stone-200/80"
        style={{
          backgroundColor: theme.headerBg || theme.primary,
          color: theme.headerText || theme.btnText,
        }}
      >
        <div className={`flex ${isCompact ? 'justify-center mb-2.5' : 'justify-end mb-1'}`}>
          {isMobile ? (
            <button
              onClick={() => setMobileOpen(false)}
              className="p-1.5 rounded-lg bg-black/10 hover:bg-black/20"
              aria-label="Close menu"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            <button
              onClick={() => setCollapsed(!collapsed)}
              className="hidden lg:flex p-1.5 rounded-lg bg-black/10 hover:bg-black/20 transition-colors"
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-label="Toggle sidebar"
            >
              <Menu className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex flex-col items-center text-center">
          <img
            src="/icon-192.png"
            alt="Bondly"
            className="w-11 h-11 rounded-xl object-cover border border-black/10 mb-2.5 shadow-2xs"
          />
          {!isCompact && (
            <>
              <div className="font-bold text-base tracking-tight truncate max-w-full">
                Bondly
              </div>
              <div className="text-[11px] opacity-80 mt-0.5 truncate max-w-full">
                {isAdmin ? 'Admin Control Panel' : lenderProfile?.financeName || 'Lending & Bond Manager'}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Single Clean Navigation List (No Administration heading) */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {MENU_ITEMS.map((item) => renderNavItem(item, isCompact))}
      </nav>

      {/* Sidebar Theme Picker + Sign Out Button */}
      <div className="p-3.5 border-t border-stone-200 space-y-3">
        {!isCompact && (
          <div className="flex items-center justify-between px-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 flex items-center gap-1">
              <Palette className="w-3 h-3" /> Theme
            </span>
            <div className="flex items-center gap-1.5">
              {themes.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setThemeId(t.id)}
                  title={t.name}
                  aria-label={`Switch theme to ${t.name}`}
                  className={`w-4 h-4 rounded-full transition-transform ${
                    themeId === t.id
                      ? 'scale-125 ring-2 ring-offset-1 ring-stone-400'
                      : 'hover:scale-110 opacity-75 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: t.swatch }}
                />
              ))}
            </div>
          </div>
        )}

        <button
          onClick={() => {
            setMobileOpen(false);
            setShowLogoutConfirm(true);
          }}
          title={isCompact ? 'Sign Out' : undefined}
          className="w-full btn-brand flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold shadow-2xs"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          {!isCompact && <span>Sign Out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div
      className="min-h-screen flex transition-colors duration-200"
      style={{ backgroundColor: theme.canvasBg }}
    >
      {/* Desktop Full Sidebar (collapsible) */}
      <aside
        className={`hidden lg:block shrink-0 sticky top-0 h-screen transition-all duration-200 ${
          collapsed ? 'w-20' : 'w-60'
        }`}
      >
        <SidebarContent isCompact={collapsed} />
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-stone-900/40 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative w-64 max-w-[85vw] h-full z-10">
            <SidebarContent isMobile />
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header Bar */}
        <header
          className="sticky top-0 z-30 backdrop-blur-md border-b border-stone-300/70 px-4 sm:px-8 h-14 sm:h-16 flex items-center justify-between gap-3 transition-colors"
          style={{ backgroundColor: theme.topBarBg }}
        >
          <div className="flex items-center gap-2.5 flex-1 max-w-xl min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-xl text-stone-700 hover:bg-stone-100 shrink-0"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 lg:hidden shrink-0">
              <img
                src="/icon-192.png"
                alt="Bondly"
                className="w-7 h-7 rounded-lg object-cover border border-stone-200"
              />
              <span className="font-bold text-stone-900 text-sm">Bondly</span>
            </div>

            {!isAdmin && (
              <div className="relative flex-1 hidden sm:block">
                <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  onKeyDown={handleSearchKeyDown}
                  placeholder="Search borrowers by name, phone, or bond no..."
                  className="w-full pl-10 pr-4 py-2 rounded-full bg-stone-100/80 border border-stone-200/70 text-xs sm:text-sm text-stone-800 placeholder:text-stone-400 focus:outline-none focus:bg-white focus:border-stone-400"
                />
              </div>
            )}
          </div>

          {/* Right Controls: Bell + Profile */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {!isAdmin && (
              <button
                onClick={() => handleSelect('borrowers')}
                className="relative w-9 h-9 rounded-full bg-stone-100 border border-stone-200/80 flex items-center justify-center text-stone-600 hover:text-stone-900"
                title="Overdue & Due Alerts"
              >
                <Bell className="w-4 h-4" />
                {alertCount > 0 && (
                  <span className="absolute top-1.5 right-2 w-2 h-2 rounded-full bg-red-500 ring-2 ring-white" />
                )}
              </button>
            )}

            <button
              onClick={() => handleSelect('settings')}
              className="flex items-center gap-2.5 pl-1 pr-1 sm:pr-2 py-1 rounded-full hover:bg-stone-100 transition-colors text-left"
              title="Account Settings"
            >
              <div className="w-8 h-8 rounded-full bg-stone-100 border border-stone-300 overflow-hidden flex items-center justify-center">
                {lenderProfile?.avatarBase64 ? (
                  <img
                    src={lenderProfile.avatarBase64}
                    alt="Profile"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <UserCircle2 className="w-5 h-5 text-stone-600" />
                )}
              </div>
              <div className="leading-tight">
                <div className="text-xs font-semibold text-stone-900">
                  {isAdmin ? 'Sellan' : lenderProfile?.ownerName || user?.displayName || user?.email?.split('@')[0] || 'Lender'}
                </div>
                <div className="text-[10px] sm:text-[11px] text-stone-500">
                  {isAdmin ? 'Admin' : 'Lender'}
                </div>
              </div>
            </button>
          </div>
        </header>

        {/* Mobile Global Search Bar (always visible on < sm) */}
        {!isAdmin && (
          <div
            className="sm:hidden px-4 py-2 border-b border-stone-300/60"
            style={{ backgroundColor: theme.topBarBg }}
          >
            <div className="relative">
              <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                placeholder="Search borrowers by name, phone, or bond no..."
                className="w-full pl-10 pr-4 py-2 rounded-full bg-stone-100/90 border border-stone-200/80 text-xs text-stone-800 placeholder:text-stone-400 focus:outline-none focus:bg-white focus:border-stone-400"
              />
            </div>
          </div>
        )}

        {/* Main Content with extra bottom padding for Mobile Bottom Nav */}
        <main className="flex-1 p-4 sm:p-8 pb-24 lg:pb-8 max-w-7xl w-full mx-auto space-y-5">
          <div className="flex items-center gap-1.5 text-xs font-medium text-stone-500">
            <ChevronRight className="w-3.5 h-3.5 text-stone-400" />
            <span>{activeNav.breadcrumb}</span>
          </div>

          {children}
        </main>
      </div>

      {/* Native Android-Style Bottom Navigation Bar (Mobile & Tablet < lg) */}
      <nav
        aria-label="Mobile Navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-stone-200 px-1 pt-1.5 pb-safe shadow-[0_-4px_16px_rgba(0,0,0,0.04)]"
      >
        <div
          className={`grid gap-0.5 max-w-md mx-auto ${
            isAdmin ? 'grid-cols-2' : 'grid-cols-6'
          }`}
        >
          {MENU_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleSelect(item.id)}
                className="flex flex-col items-center justify-center py-1.5 rounded-xl transition-colors"
                style={active ? { color: theme.accentText } : { color: '#78716c' }}
              >
                <div
                  className={`p-1.5 rounded-xl transition-all ${
                    active ? 'bg-brand shadow-2xs scale-105' : ''
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <span className="text-[9.5px] sm:text-[10px] font-semibold mt-0.5 whitespace-nowrap">
                  {item.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Sign Out Confirmation Modal */}
      {showLogoutConfirm && (
        <div className="fixed inset-0 z-[90] bg-stone-900/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xs w-full p-6 space-y-4 shadow-xl border border-stone-200 text-center">
            <div className="w-11 h-11 rounded-full bg-red-50 border border-red-200 text-red-600 flex items-center justify-center mx-auto">
              <LogOut className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-stone-900 text-base">Sign Out?</h3>
              <p className="text-xs text-stone-500 mt-1">
                Are you sure you want to sign out of your account?
              </p>
            </div>
            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setShowLogoutConfirm(false)}
                className="flex-1 py-2.5 rounded-xl border border-stone-200 text-stone-700 text-xs font-semibold hover:bg-stone-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowLogoutConfirm(false);
                  logout();
                }}
                className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold"
              >
                Confirm Sign Out
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
