import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';

export default function DashboardLayout({
  roleBadge,
  title,
  subtitle,
  navItems = [], // [{ id, label, icon, badge }]
  activeTab,
  onTabChange,
  headerActions = null,
  sidebarFooter = null,
  children
}) {
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const handleSelectTab = (id) => {
    onTabChange(id);
    setMobileSidebarOpen(false);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
      {/* Top Role Header Banner */}
      <div className="p-6 sm:p-7 rounded-3xl bg-gradient-to-r from-slate-900/90 via-purple-950/25 to-slate-900/90 border border-slate-800 shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-5 mb-8">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            {roleBadge}
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(!mobileSidebarOpen)}
              className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-slate-800/80 border border-slate-700 text-xs font-semibold text-slate-200"
            >
              {mobileSidebarOpen ? <X className="w-3.5 h-3.5" /> : <Menu className="w-3.5 h-3.5" />}
              <span>Workspace Menu</span>
            </button>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">{title}</h1>
          {subtitle && <p className="text-xs sm:text-sm text-slate-400 max-w-2xl">{subtitle}</p>}
        </div>

        {headerActions && (
          <div className="flex flex-wrap items-center gap-3 shrink-0">{headerActions}</div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Mobile Sidebar Drawer */}
        {mobileSidebarOpen && (
          <div className="lg:hidden col-span-1 p-4 rounded-2xl bg-slate-900/95 border border-purple-500/30 space-y-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectTab(item.id)}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    isActive
                      ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-md shadow-purple-900/30'
                      : 'text-slate-300 hover:bg-slate-800/80'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    {Icon && <Icon className="w-4 h-4" />}
                    <span>{item.label}</span>
                  </span>
                  {item.badge !== undefined && item.badge !== null && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-black/25">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
            {sidebarFooter && <div className="pt-2 border-t border-slate-800">{sidebarFooter}</div>}
          </div>
        )}

        {/* Desktop Sticky Sidebar */}
        <aside className="hidden lg:block lg:col-span-3 sticky top-24 space-y-4">
          <div className="p-4 rounded-3xl bg-slate-900/75 border border-slate-800/80 backdrop-blur-md space-y-1.5">
            <p className="px-3 pb-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Navigation
            </p>
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectTab(item.id)}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    isActive
                      ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-md shadow-purple-900/30'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/60'
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    {Icon && <Icon className="w-4 h-4 shrink-0" />}
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.badge !== undefined && item.badge !== null && (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-mono shrink-0 ${
                        isActive ? 'bg-white/20 text-white' : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {sidebarFooter && (
            <div className="p-4 rounded-3xl bg-slate-900/60 border border-slate-800/80">
              {sidebarFooter}
            </div>
          )}
        </aside>

        {/* Main Content */}
        <div className="lg:col-span-9 space-y-6">{children}</div>
      </div>
    </div>
  );
}
