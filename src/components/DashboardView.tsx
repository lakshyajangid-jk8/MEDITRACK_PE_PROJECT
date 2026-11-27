import {
  AlertTriangle,
  ArrowRight,
  Clock,
  Download,
  MapPin,
  Package,
  Plus,
  ScanLine,
  TrendingDown,
} from 'lucide-react';
import { MEDICINE_CATEGORIES } from '../types';
import type { Medicine, NavTab } from '../types';
import {
  computeInventoryStats,
  getExpiryBadgeText,
  getExpiryStatus,
  isLowStock,
} from '../utils/medicineRules';
import { MedicineImage } from './MedicineImage';

interface DashboardViewProps {
  medicines: Medicine[];
  onNavigate: (tab: NavTab) => void;
  onSelectMedicine: (medicine: Medicine) => void;
  onDownloadReport: () => void;
  onOpenAddModal: () => void;
  onFindPharmacy: (medicineName: string) => void;
}

export function DashboardView({
  medicines,
  onNavigate,
  onSelectMedicine,
  onDownloadReport,
  onOpenAddModal,
  onFindPharmacy,
}: DashboardViewProps) {
  const stats = computeInventoryStats(medicines);

  const urgentItems = medicines
    .filter((m) => {
      const s = getExpiryStatus(m.expiryDate);
      return s === 'expired' || s === 'critical_7d' || s === 'warning_15d' || s === 'upcoming_30d';
    })
    .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate))
    .slice(0, 5);

  const recentItems = medicines.slice(0, 4);

  return (
    <div className="space-y-6">
      {/* Hero Workspace Banner */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
        <div className="max-w-2xl">
          <h2 className="font-display text-2xl font-bold text-slate-900 tracking-tight text-balance">
            Household Medicine Overview
          </h2>
          <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
            Track stored medicines, monitor 30/15/7-day expiry windows, and locate exact cabinet shelves or nearby pharmacies in seconds.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('scan')}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-xl transition-colors whitespace-nowrap"
          >
            <ScanLine className="w-4 h-4" />
            Scan Packaging
          </button>
          <button
            type="button"
            onClick={onOpenAddModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Add Manually
          </button>
          <button
            type="button"
            onClick={onDownloadReport}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-sky-800 bg-sky-50 border border-sky-200 hover:bg-sky-100 rounded-xl transition-colors whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            Export Report
          </button>
        </div>
      </section>

      {/* 4-Column KPI Strip */}
      <section aria-label="Inventory summary metrics" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('inventory')}
          className="text-left bg-white border border-slate-200 hover:border-teal-300 rounded-2xl p-5 transition-colors"
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Total Medicines Stored</span>
            <Package className="w-4 h-4 text-teal-600" />
          </div>
          <p className="font-display text-3xl font-bold text-slate-900 mt-2 tabular-nums">
            {stats.total}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Across {stats.byLocation.length || 0} storage zones
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('alerts')}
          className="text-left bg-white border border-slate-200 hover:border-amber-300 rounded-2xl p-5 transition-colors"
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Expiring Soon (30d)</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <p className="font-display text-3xl font-bold text-amber-700 mt-2 tabular-nums">
            {stats.expiringSoon}
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            {stats.critical7d} within 7 days
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('alerts')}
          className="text-left bg-white border border-slate-200 hover:border-red-300 rounded-2xl p-5 transition-colors"
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Expired Medicines</span>
            <AlertTriangle className="w-4 h-4 text-red-600" />
          </div>
          <p className="font-display text-3xl font-bold text-red-600 mt-2 tabular-nums">
            {stats.expired}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Requires safe disposal
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('inventory')}
          className="text-left bg-white border border-slate-200 hover:border-sky-300 rounded-2xl p-5 transition-colors"
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Low-Stock Items</span>
            <TrendingDown className="w-4 h-4 text-sky-600" />
          </div>
          <p className="font-display text-3xl font-bold text-sky-700 mt-2 tabular-nums">
            {stats.lowStock}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            At or below threshold
          </p>
        </button>
      </section>

      {/* Main 2-Column Workspace Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Urgent Expiry Attention Queue */}
        <section className="xl:col-span-2 bg-white border border-slate-200 rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900">
                Expiry Attention Queue
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Medicines expired or entering 30-day, 15-day, and 7-day reminder windows
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('alerts')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800 whitespace-nowrap"
            >
              View All Alerts
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {urgentItems.length === 0 ? (
            <div className="py-10 text-center border border-dashed border-slate-200 rounded-xl">
              <p className="text-sm font-medium text-slate-700">
                All stored medicines are outside the 30-day expiry window.
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Scan or add new medicines to keep household tracking up to date.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {urgentItems.map((med) => {
                const status = getExpiryStatus(med.expiryDate);
                const isExpired = status === 'expired';
                return (
                  <li
                    key={med.id}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-12 h-12 rounded-xl overflow-hidden border border-slate-200 shrink-0">
                        <MedicineImage
                          src={med.imageUrl}
                          alt={med.name}
                          category={med.category}
                          className="w-full h-full"
                        />
                      </div>
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => onSelectMedicine(med)}
                          className="text-sm font-semibold text-slate-900 hover:text-teal-700 text-left truncate block max-w-full"
                        >
                          {med.name}
                        </button>
                        <p className="text-xs text-slate-500 mt-0.5 truncate">
                          {med.storageLocation} · {med.familyMemberName} ·{' '}
                          <span className="tabular-nums">
                            {med.quantity} {med.unit}
                          </span>
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
                      <span
                        className={`text-xs font-semibold tabular-nums px-2.5 py-1 rounded-lg border ${
                          isExpired
                            ? 'bg-red-50 text-red-700 border-red-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                      >
                        {getExpiryBadgeText(med.expiryDate)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onFindPharmacy(med.name)}
                        className="text-xs font-medium text-sky-700 hover:text-sky-900 whitespace-nowrap"
                      >
                        Restock Nearby
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Inventory Overview by Category & Storage Zones */}
        <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-6">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              Inventory Overview
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">Distribution by medicine form</p>
            <div className="mt-4 space-y-3">
              {MEDICINE_CATEGORIES.map((category) => {
                const count = stats.byCategory[category] ?? 0;
                const pct = stats.total > 0 ? Math.round((count / stats.total) * 100) : 0;
                return (
                  <div key={category}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-medium text-slate-700">{category}</span>
                      <span className="font-mono text-slate-500 tabular-nums">
                        {count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-teal-600 rounded-full transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pt-5 border-t border-slate-100">
            <h4 className="font-display text-sm font-semibold text-slate-900 mb-3">
              Storage Locations
            </h4>
            {stats.byLocation.length === 0 ? (
              <p className="text-xs text-slate-500">No storage locations recorded yet.</p>
            ) : (
              <ul className="space-y-2">
                {stats.byLocation.slice(0, 5).map((item) => (
                  <li
                    key={item.location}
                    className="flex items-center justify-between text-xs text-slate-600"
                  >
                    <span className="flex items-center gap-1.5 truncate">
                      <MapPin className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                      <span className="truncate">{item.location}</span>
                    </span>
                    <span className="font-mono font-medium text-slate-900 tabular-nums shrink-0">
                      {item.count}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>

      {/* Recently Added Medicines */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              Recently Added Medicines
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Quick access to storage shelves and stock levels
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('inventory')}
            className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800 whitespace-nowrap"
          >
            Open Full Inventory
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {recentItems.length === 0 ? (
          <div className="py-10 text-center">
            <p className="text-sm text-slate-600">No medicines stored yet.</p>
            <button
              type="button"
              onClick={() => onNavigate('scan')}
              className="mt-3 px-4 py-2 text-xs font-semibold text-white bg-teal-600 rounded-lg"
            >
              Scan First Medicine
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {recentItems.map((med) => {
              const status = getExpiryStatus(med.expiryDate);
              const low = isLowStock(med.quantity, med.lowStockThreshold);
              return (
                <button
                  key={med.id}
                  type="button"
                  onClick={() => onSelectMedicine(med)}
                  className="text-left group bg-slate-50/70 hover:bg-white border border-slate-200 hover:border-teal-300 rounded-xl overflow-hidden transition-colors"
                >
                  <div className="h-32 bg-slate-100 overflow-hidden">
                    <MedicineImage
                      src={med.imageUrl}
                      alt={med.name}
                      category={med.category}
                      className="w-full h-full group-hover:scale-[1.02] transition-transform"
                    />
                  </div>
                  <div className="p-3.5 space-y-1.5">
                    <p className="text-xs text-slate-500 truncate">
                      {med.category} · {med.familyMemberName}
                    </p>
                    <h4 className="font-display text-sm font-semibold text-slate-900 truncate">
                      {med.name}
                    </h4>
                    <p className="text-xs text-slate-600 flex items-center gap-1 truncate">
                      <MapPin className="w-3 h-3 text-teal-600 shrink-0" />
                      <span className="truncate">{med.storageLocation}</span>
                    </p>
                    <div className="flex items-center justify-between pt-1 text-xs tabular-nums">
                      <span className={low ? 'font-semibold text-amber-700' : 'text-slate-600'}>
                        {med.quantity} {med.unit}
                      </span>
                      <span
                        className={`font-medium ${
                          status === 'expired'
                            ? 'text-red-600'
                            : status === 'safe'
                              ? 'text-teal-700'
                              : 'text-amber-700'
                        }`}
                      >
                        {getExpiryBadgeText(med.expiryDate)}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
