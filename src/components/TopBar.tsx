import { useState } from 'react';
import { MapPin, Menu, Plus, Search, X } from 'lucide-react';
import type { Medicine, NavTab } from '../types';
import { getExpiryBadgeText, getExpiryStatus } from '../utils/medicineRules';

interface TopBarProps {
  activeTab: NavTab;
  medicines: Medicine[];
  onOpenMobileMenu: () => void;
  onSelectMedicine: (medicine: Medicine) => void;
  onQuickAdd: () => void;
  onViewInventory: () => void;
}

const TAB_TITLES: Record<NavTab, string> = {
  dashboard: 'Dashboard',
  scan: 'Scan Medicine',
  inventory: 'My Medicines',
  alerts: 'Expiry Alerts',
  pharmacies: 'Nearby Pharmacies',
  settings: 'Settings',
};

export function TopBar({
  activeTab,
  medicines,
  onOpenMobileMenu,
  onSelectMedicine,
  onQuickAdd,
  onViewInventory,
}: TopBarProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

  const trimmed = searchQuery.trim().toLowerCase();
  const matches = trimmed
    ? medicines
        .filter((m) =>
          [m.name, m.storageLocation, m.category, m.familyMemberName, m.batchNumber]
            .join(' ')
            .toLowerCase()
            .includes(trimmed)
        )
        .slice(0, 6)
    : [];

  const renderSearchDropdown = () =>
    focused &&
    trimmed.length > 0 && (
      <div className="absolute left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden z-50">
        {matches.length === 0 ? (
          <div className="px-4 py-3 text-sm text-slate-500">
            No stored medicines match "{searchQuery}".
          </div>
        ) : (
          <ul className="divide-y divide-slate-100" role="listbox">
            {matches.map((med) => {
              const status = getExpiryStatus(med.expiryDate);
              return (
                <li key={med.id}>
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      onSelectMedicine(med);
                      setSearchQuery('');
                      setFocused(false);
                      setMobileSearchOpen(false);
                    }}
                    className="w-full px-4 py-2.5 text-left hover:bg-slate-50 flex items-center justify-between gap-3 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">{med.name}</p>
                      <p className="text-xs text-slate-500 flex items-center gap-1.5 truncate mt-0.5">
                        <MapPin className="w-3 h-3 text-teal-600 shrink-0" />
                        <span>{med.storageLocation}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {med.quantity} {med.unit}
                        </span>
                      </p>
                    </div>
                    <span
                      className={`text-xs font-medium whitespace-nowrap shrink-0 ${
                        status === 'expired'
                          ? 'text-red-600'
                          : status === 'safe'
                            ? 'text-teal-700'
                            : 'text-amber-700'
                      }`}
                    >
                      {getExpiryBadgeText(med.expiryDate)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    );

  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-30 shrink-0">
      <div className="h-14 lg:h-16 px-4 lg:px-8 flex items-center justify-between gap-4">
        {/* Zone 1: Mobile trigger + Current page title */}
        <div className="flex items-center gap-3 min-w-0 shrink-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100"
          >
            <Menu className="w-5 h-5" />
          </button>
          <h1 className="font-display text-base lg:text-lg font-semibold text-slate-900 whitespace-nowrap truncate">
            {TAB_TITLES[activeTab]}
          </h1>
        </div>

        {/* Zone 2: Instant Global Medicine Search */}
        <div className="relative flex-1 max-w-md hidden sm:block">
          <label htmlFor="global-medicine-search" className="sr-only">
            Instant medicine search
          </label>
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            id="global-medicine-search"
            type="search"
            value={searchQuery}
            onFocus={() => setFocused(true)}
            onBlur={() => setTimeout(() => setFocused(false), 180)}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Instant search by medicine name or location..."
            className="w-full pl-9 pr-8 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              aria-label="Clear instant search"
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          {renderSearchDropdown()}
        </div>

        {/* Zone 3: Mobile search trigger + Primary Action */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            aria-label="Toggle medicine search"
            onClick={() => setMobileSearchOpen((v) => !v)}
            className="sm:hidden p-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100"
          >
            <Search className="w-4 h-4" />
          </button>

          {activeTab === 'scan' ? (
            <button
              type="button"
              onClick={onViewInventory}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <span>View Medicines</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onQuickAdd}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 ${
                activeTab === 'dashboard'
                  ? 'text-slate-700 bg-white border border-slate-200 hover:bg-slate-50'
                  : 'text-white bg-teal-600 hover:bg-teal-700'
              }`}
            >
              <Plus className="w-4 h-4" />
              <span>Add Medicine</span>
            </button>
          )}
        </div>
      </div>

      {mobileSearchOpen && (
        <div className="sm:hidden px-4 pb-3 relative">
          <label htmlFor="mobile-medicine-search" className="sr-only">
            Search medicines
          </label>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="mobile-medicine-search"
              type="search"
              autoFocus
              value={searchQuery}
              onFocus={() => setFocused(true)}
              onBlur={() => setTimeout(() => setFocused(false), 180)}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search medicine or storage location..."
              className="w-full pl-9 pr-8 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:bg-white focus:border-teal-500"
            />
            {renderSearchDropdown()}
          </div>
        </div>
      )}
    </header>
  );
}
