import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  ChevronDown,
  Globe,
  LayoutDashboard,
  LogOut,
  Menu,
  Sprout,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { NotificationAPI } from '../services/api';

export default function Navbar() {
  const { user, logout } = useAuth();
  const { language, setLanguage, t, languages } = useLanguage();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState({ unread_count: 0, items: [] });
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    async function loadNotifs() {
      if (!user) return;
      try {
        const data = await NotificationAPI.list();
        if (active) setNotifications(data);
      } catch {
        // ignore background notif poll error
      }
    }
    loadNotifs();
    const timer = setInterval(loadNotifs, 20000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [user, location.pathname]);

  const dashboardPath =
    user?.role === 'farmer'
      ? '/farmer'
      : user?.role === 'buyer'
      ? '/buyer'
      : user?.role === 'admin'
      ? '/admin'
      : '/login';

  const handleMarkAllRead = async () => {
    try {
      await NotificationAPI.markAllRead();
      setNotifications((prev) => ({
        unread_count: 0,
        items: prev.items.map((n) => ({ ...n, is_read: true })),
      }));
    } catch {
      // ignore
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/');
    setMobileOpen(false);
  };

  const navLinks = [
    { to: '/', label: t('navHome') },
    { to: '/marketplace', label: t('navMarketplace') },
    { to: '/market-intelligence', label: t('navMarketAI') },
    { to: '/equipment', label: t('navEquipment') },
    { to: '/assistant', label: t('navAssistant') },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-agri-100 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
        {/* Brand Logo */}
        <Link to="/" className="flex items-center gap-2.5 group">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-agri-600 to-agri-800 text-white shadow-sm group-hover:scale-105 transition-transform">
            <Sprout className="h-5 w-5" />
          </div>
          <div>
            <span className="text-lg font-extrabold tracking-tight text-slate-900">
              Agri<span className="text-agri-700">Connect</span> AI
            </span>
            <p className="hidden text-[10px] font-medium text-slate-500 sm:block">
              Direct Farm-to-Market Bidding
            </p>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden items-center gap-1 lg:flex">
          {navLinks.map((item) => {
            const active = location.pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-agri-50 text-agri-800 font-semibold'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Language Selector (All 22 Scheduled Languages + English) */}
          <div className="relative flex items-center">
            <Globe className="pointer-events-none absolute left-2.5 h-4 w-4 text-agri-700" />
            <select
              aria-label="Select language"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="appearance-none rounded-xl border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-7 text-xs font-semibold text-slate-700 hover:border-agri-300 focus:border-agri-600 focus:outline-none"
            >
              {languages.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.nativeName} ({lang.name})
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-2 h-3.5 w-3.5 text-slate-400" />
          </div>

          {user ? (
            <>
              {/* Notifications */}
              <div className="relative">
                <button
                  onClick={() => setNotifOpen((o) => !o)}
                  className="relative rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
                  aria-label="Notifications"
                >
                  <Bell className="h-4 w-4" />
                  {notifications.unread_count > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-red-600 text-[10px] font-bold text-white">
                      {notifications.unread_count}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl z-50">
                    <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-2">
                      <span className="text-sm font-bold text-slate-900">Notifications</span>
                      {notifications.unread_count > 0 && (
                        <button
                          onClick={handleMarkAllRead}
                          className="text-xs font-semibold text-agri-700 hover:underline"
                        >
                          Mark all read
                        </button>
                      )}
                    </div>
                    <div className="max-h-64 space-y-2 overflow-y-auto">
                      {notifications.items.length === 0 ? (
                        <p className="py-4 text-center text-xs text-slate-500">No notifications yet.</p>
                      ) : (
                        notifications.items.map((n) => (
                          <div
                            key={n.id}
                            className={`rounded-xl p-2.5 text-xs ${
                              n.is_read ? 'bg-slate-50 text-slate-600' : 'bg-agri-50 text-slate-900 border border-agri-100'
                            }`}
                          >
                            <p className="font-semibold">{n.title}</p>
                            <p className="mt-0.5 text-[11px] opacity-90">{n.message}</p>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              <Link
                to={dashboardPath}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-agri-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-agri-800"
              >
                <LayoutDashboard className="h-4 w-4" />
                {t('navDashboard')}
              </Link>

              <button
                onClick={handleLogout}
                className="hidden sm:inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                title={t('navLogout')}
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden md:inline">{t('navLogout')}</span>
              </button>
            </>
          ) : (
            <div className="hidden sm:flex items-center gap-2">
              <Link
                to="/login"
                className="rounded-xl px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
              >
                {t('navLogin')}
              </Link>
              <Link to="/register" className="btn-primary py-2 px-4 text-sm">
                {t('navRegister')}
              </Link>
            </div>
          )}

          {/* Mobile Hamburger */}
          <button
            onClick={() => setMobileOpen((v) => !v)}
            className="rounded-xl border border-slate-200 p-2 text-slate-700 lg:hidden"
            aria-label="Toggle Menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown */}
      {mobileOpen && (
        <div className="border-t border-slate-100 bg-white px-4 pb-4 pt-2 lg:hidden">
          <div className="flex flex-col gap-1">
            {navLinks.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={`rounded-xl px-3 py-2.5 text-sm font-medium ${
                  location.pathname === item.to
                    ? 'bg-agri-50 text-agri-800 font-semibold'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                {item.label}
              </Link>
            ))}
            <div className="mt-2 border-t border-slate-100 pt-2 flex flex-col gap-2">
              {user ? (
                <>
                  <Link
                    to={dashboardPath}
                    onClick={() => setMobileOpen(false)}
                    className="btn-primary w-full justify-center"
                  >
                    <LayoutDashboard className="h-4 w-4" />
                    {t('navDashboard')} ({user.role})
                  </Link>
                  <button
                    onClick={handleLogout}
                    className="btn-secondary w-full justify-center text-red-700 border-red-200"
                  >
                    <LogOut className="h-4 w-4" />
                    {t('navLogout')}
                  </button>
                </>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    to="/login"
                    onClick={() => setMobileOpen(false)}
                    className="btn-secondary justify-center"
                  >
                    {t('navLogin')}
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setMobileOpen(false)}
                    className="btn-primary justify-center"
                  >
                    {t('navRegister')}
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
