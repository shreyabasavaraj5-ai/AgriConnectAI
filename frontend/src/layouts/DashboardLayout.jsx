import React from 'react';
import Navbar from '../components/Navbar';

export default function DashboardLayout({ title, subtitle, tabs, activeTab, onTabChange, badge, children }) {
  return (
    <div className="min-h-screen bg-earth-50">
      <Navbar />

      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {/* Top Banner */}
        <div className="mb-6 flex flex-col justify-between gap-4 rounded-2xl bg-gradient-to-r from-agri-800 via-agri-700 to-emerald-700 p-6 text-white shadow-soft sm:flex-row sm:items-center">
          <div>
            {badge && (
              <span className="inline-flex items-center rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-agri-100 mb-2">
                {badge}
              </span>
            )}
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{title}</h1>
            {subtitle && <p className="mt-1 text-sm text-agri-100">{subtitle}</p>}
          </div>
        </div>

        <div className="flex flex-col gap-6 lg:flex-row">
          {/* Sidebar Navigation */}
          <aside className="lg:w-64 shrink-0">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-2 shadow-card lg:sticky lg:top-20">
              <div className="flex gap-1.5 overflow-x-auto lg:flex-col">
                {tabs.map((tab) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => onTabChange(tab.id)}
                      className={`flex shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-all text-left ${
                        active
                          ? 'bg-agri-700 text-white shadow-sm'
                          : 'text-slate-600 hover:bg-agri-50 hover:text-agri-900'
                      }`}
                    >
                      {Icon && <Icon className="h-4 w-4 shrink-0" />}
                      <span className="whitespace-nowrap">{tab.label}</span>
                      {tab.count !== undefined && tab.count > 0 && (
                        <span
                          className={`ml-auto rounded-full px-2 py-0.5 text-[11px] font-bold ${
                            active ? 'bg-white/20 text-white' : 'bg-agri-100 text-agri-800'
                          }`}
                        >
                          {tab.count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </aside>

          {/* Main Dashboard Content */}
          <div className="flex-1 min-w-0 animate-fade-up">{children}</div>
        </div>
      </div>
    </div>
  );
}
