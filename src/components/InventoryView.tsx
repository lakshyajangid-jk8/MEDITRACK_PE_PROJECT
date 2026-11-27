import { useState } from 'react';
import {
  AlertCircle,
  Calendar,
  MapPin,
  Minus,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { MEDICINE_CATEGORIES } from '../types';
import type { FamilyMember, Medicine, MedicineCategory } from '../types';
import {
  filterMedicines,
  getExpiryBadgeText,
  getExpiryStatus,
  isLowStock,
} from '../utils/medicineRules';
import { MedicineImage } from './MedicineImage';

interface InventoryViewProps {
  medicines: Medicine[];
  familyMembers: FamilyMember[];
  storageLocations: string[];
  onSelectMedicine: (medicine: Medicine) => void;
  onEditMedicine: (medicine: Medicine) => void;
  onDeleteMedicine: (id: string) => Promise<void>;
  onAdjustQuantity: (id: string, delta: number) => Promise<void>;
  onOpenAddModal: () => void;
}

export function InventoryView({
  medicines,
  familyMembers,
  storageLocations,
  onSelectMedicine,
  onEditMedicine,
  onDeleteMedicine,
  onAdjustQuantity,
  onOpenAddModal,
}: InventoryViewProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<MedicineCategory | 'All'>('All');
  const [status, setStatus] = useState<'all' | 'expiring_soon' | 'expired' | 'low_stock' | 'safe'>('all');
  const [memberId, setMemberId] = useState('all');
  const [location, setLocation] = useState('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = filterMedicines(medicines, {
    query,
    category,
    status,
    memberId,
    location,
  });

  const allLocations = Array.from(
    new Set([...storageLocations, ...medicines.map((m) => m.storageLocation).filter(Boolean)])
  );

  return (
    <div className="space-y-5">
      {/* Filter Toolbar */}
      <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <label htmlFor="inventory-search" className="sr-only">
              Search medicines
            </label>
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="inventory-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search medicine name, batch, or storage shelf..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
            />
          </div>

          <div className="md:col-span-2">
            <label htmlFor="inventory-status-filter" className="sr-only">
              Filter by status
            </label>
            <select
              id="inventory-status-filter"
              value={status}
              onChange={(e) =>
                setStatus(
                  e.target.value as 'all' | 'expiring_soon' | 'expired' | 'low_stock' | 'safe'
                )
              }
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-teal-500"
            >
              <option value="all">All Statuses</option>
              <option value="expiring_soon">Expiring Soon (30d)</option>
              <option value="expired">Expired</option>
              <option value="low_stock">Low Stock</option>
              <option value="safe">Safe (&gt;30d)</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="inventory-member-filter" className="sr-only">
              Filter by family member
            </label>
            <select
              id="inventory-member-filter"
              value={memberId}
              onChange={(e) => setMemberId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-teal-500"
            >
              <option value="all">All Family</option>
              {familyMembers.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <label htmlFor="inventory-location-filter" className="sr-only">
              Filter by storage location
            </label>
            <select
              id="inventory-location-filter"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-teal-500"
            >
              <option value="all">All Storage Locations</option>
              {allLocations.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Category Segmented Tabs */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div
            className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl overflow-x-auto max-w-full"
            role="tablist"
            aria-label="Filter by medicine category"
          >
            {(['All', ...MEDICINE_CATEGORIES] as const).map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setCategory(cat)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          <p className="text-xs text-slate-500 tabular-nums">
            Showing {filtered.length} of {medicines.length} medicines
          </p>
        </div>
      </section>

      {/* Medicine Grid */}
      {filtered.length === 0 ? (
        <section className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3">
          <p className="font-display text-base font-semibold text-slate-900">
            No medicines match your current filters
          </p>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            Try clearing your search or category filter, or add a new medicine to your household inventory.
          </p>
          <div className="flex items-center justify-center gap-2 pt-2">
            {(query || category !== 'All' || status !== 'all' || memberId !== 'all' || location !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setCategory('All');
                  setStatus('all');
                  setMemberId('all');
                  setLocation('all');
                }}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg"
              >
                Reset Filters
              </button>
            )}
            <button
              type="button"
              onClick={onOpenAddModal}
              className="px-4 py-2 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg"
            >
              Add Medicine
            </button>
          </div>
        </section>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filtered.map((med) => {
            const expiryState = getExpiryStatus(med.expiryDate);
            const lowStock = isLowStock(med.quantity, med.lowStockThreshold);

            const expiryHighlight =
              expiryState === 'expired'
                ? 'bg-red-50 border-red-200 text-red-700'
                : expiryState === 'safe'
                  ? 'bg-teal-50/70 border-teal-200 text-teal-800'
                  : 'bg-amber-50 border-amber-200 text-amber-800';

            return (
              <article
                key={med.id}
                className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col justify-between transition-colors hover:border-slate-300"
              >
                <div>
                  <button
                    type="button"
                    onClick={() => onSelectMedicine(med)}
                    aria-label={`View details for ${med.name}`}
                    className="w-full h-40 bg-slate-100 block overflow-hidden text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
                  >
                    <MedicineImage
                      src={med.imageUrl}
                      alt={med.name}
                      category={med.category}
                      className="w-full h-full hover:scale-[1.02] transition-transform"
                    />
                  </button>

                  <div className="p-5 space-y-3">
                    <div>
                      <p className="text-xs text-slate-500 truncate">
                        {med.category}
                        {med.batchNumber ? ` · Batch ${med.batchNumber}` : ''}
                        {` · ${med.familyMemberName}`}
                      </p>
                      <button
                        type="button"
                        onClick={() => onSelectMedicine(med)}
                        className="font-display text-base font-semibold text-slate-900 hover:text-teal-700 text-left mt-1 block truncate w-full"
                      >
                        {med.name}
                      </button>
                    </div>

                    <div className={`px-3 py-2 rounded-xl border text-xs font-medium flex items-center justify-between ${expiryHighlight}`}>
                      <span className="flex items-center gap-1.5 font-mono">
                        <Calendar className="w-3.5 h-3.5 shrink-0" />
                        <span>Exp: {med.expiryDate}</span>
                      </span>
                      <span className="font-semibold tabular-nums">
                        {getExpiryBadgeText(med.expiryDate)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-xs text-slate-600 pt-0.5">
                      <span className="flex items-center gap-1.5 min-w-0 truncate">
                        <MapPin className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                        <span className="truncate font-medium text-slate-800">
                          {med.storageLocation}
                        </span>
                      </span>
                      {lowStock && (
                        <span className="inline-flex items-center gap-1 text-amber-700 font-semibold shrink-0 ml-2">
                          <AlertCircle className="w-3.5 h-3.5" />
                          Low Stock
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50/50">
                  {confirmDeleteId === med.id ? (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-red-700">Delete record?</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmDeleteId(null);
                            void onDeleteMedicine(med.id);
                          }}
                          className="px-2.5 py-1 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          aria-label={`Decrease quantity for ${med.name}`}
                          onClick={() => void onAdjustQuantity(med.id, -1)}
                          disabled={med.quantity <= 0}
                          className="w-7 h-7 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 flex items-center justify-center text-slate-700"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="text-xs font-mono font-semibold text-slate-900 px-1.5 tabular-nums">
                          {med.quantity} {med.unit}
                        </span>
                        <button
                          type="button"
                          aria-label={`Increase quantity for ${med.name}`}
                          onClick={() => void onAdjustQuantity(med.id, 1)}
                          className="w-7 h-7 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 flex items-center justify-center text-slate-700"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          aria-label={`Edit ${med.name}`}
                          onClick={() => onEditMedicine(med)}
                          className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-white border border-transparent hover:border-slate-200 transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${med.name}`}
                          onClick={() => setConfirmDeleteId(med.id)}
                          className="p-2 rounded-lg text-slate-500 hover:text-red-600 hover:bg-white border border-transparent hover:border-red-200 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
