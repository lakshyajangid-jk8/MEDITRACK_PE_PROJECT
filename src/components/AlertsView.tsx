import {
  AlertOctagon,
  BellRing,
  Check,
  Clock,
  Download,
  MapPin,
  Search,
  TrendingDown,
} from 'lucide-react';
import type { Medicine } from '../types';
import {
  computeInventoryStats,
  getExpiryBadgeText,
  getExpiryStatus,
  isLowStock,
} from '../utils/medicineRules';

interface AlertsViewProps {
  medicines: Medicine[];
  reminderDays: number[];
  onAcknowledge: (id: string, acknowledged: boolean) => Promise<void>;
  onEditMedicine: (medicine: Medicine) => void;
  onFindPharmacy: (medicineName: string) => void;
  onDownloadReport: () => void;
}

export function AlertsView({
  medicines,
  reminderDays,
  onAcknowledge,
  onEditMedicine,
  onFindPharmacy,
  onDownloadReport,
}: AlertsViewProps) {
  const stats = computeInventoryStats(medicines);

  const expiredMeds = medicines.filter((m) => getExpiryStatus(m.expiryDate) === 'expired');
  const critical7dMeds = medicines.filter((m) => getExpiryStatus(m.expiryDate) === 'critical_7d');
  const warning15dMeds = medicines.filter((m) => getExpiryStatus(m.expiryDate) === 'warning_15d');
  const upcoming30dMeds = medicines.filter(
    (m) => getExpiryStatus(m.expiryDate) === 'upcoming_30d'
  );
  const lowStockMeds = medicines.filter((m) => isLowStock(m.quantity, m.lowStockThreshold));

  const sections = [
    {
      id: 'expired',
      title: 'Expired Medicines — Do Not Consume',
      description: 'Highlighted in red. Remove from active cabinets and dispose safely.',
      items: expiredMeds,
      cardClass: 'bg-red-50/70 border-red-200',
      badgeClass: 'bg-red-100 text-red-800 border-red-200',
      icon: AlertOctagon,
      iconColor: 'text-red-600',
    },
    {
      id: '7d',
      title: '7-Day Urgent Expiry Reminders',
      description: 'Highlighted in orange. Expiring within the next 7 days.',
      items: critical7dMeds,
      cardClass: 'bg-orange-50/70 border-orange-200',
      badgeClass: 'bg-orange-100 text-orange-800 border-orange-200',
      icon: BellRing,
      iconColor: 'text-orange-600',
    },
    {
      id: '15d',
      title: '15-Day Expiry Reminders',
      description: 'Plan replacements for medicines expiring in 8–15 days.',
      items: warning15dMeds,
      cardClass: 'bg-amber-50/70 border-amber-200',
      badgeClass: 'bg-amber-100 text-amber-800 border-amber-200',
      icon: Clock,
      iconColor: 'text-amber-600',
    },
    {
      id: '30d',
      title: '30-Day Advance Reminders',
      description: 'Upcoming expiries within 16–30 days.',
      items: upcoming30dMeds,
      cardClass: 'bg-amber-50/40 border-amber-200',
      badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
      icon: Clock,
      iconColor: 'text-amber-600',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header & Summary */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">
            Smart Expiry & Low-Stock Notification Center
          </h2>
          <p className="text-xs text-slate-600 mt-1">
            Active reminder schedule: {reminderDays.slice().sort((a, b) => b - a).join(' days, ')} days before expiry.
          </p>
        </div>

        <button
          type="button"
          onClick={onDownloadReport}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-sky-800 bg-sky-50 border border-sky-200 hover:bg-sky-100 rounded-xl whitespace-nowrap shrink-0"
        >
          <Download className="w-4 h-4" />
          Download Expiry Report (CSV)
        </button>
      </section>

      {/* Alert Bucket Counters */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-red-50 border border-red-200 rounded-xl p-4">
          <p className="text-xs font-medium text-red-700">Expired</p>
          <p className="font-display text-2xl font-bold text-red-700 mt-1 tabular-nums">
            {stats.expired}
          </p>
        </div>
        <div className="bg-orange-50 border border-orange-200 rounded-xl p-4">
          <p className="text-xs font-medium text-orange-800">7-Day Reminders</p>
          <p className="font-display text-2xl font-bold text-orange-700 mt-1 tabular-nums">
            {stats.critical7d}
          </p>
        </div>
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
          <p className="text-xs font-medium text-amber-800">15-Day Reminders</p>
          <p className="font-display text-2xl font-bold text-amber-700 mt-1 tabular-nums">
            {stats.warning15d}
          </p>
        </div>
        <div className="bg-amber-50/50 border border-amber-200 rounded-xl p-4">
          <p className="text-xs font-medium text-amber-800">30-Day Reminders</p>
          <p className="font-display text-2xl font-bold text-amber-700 mt-1 tabular-nums">
            {stats.upcoming30d}
          </p>
        </div>
        <div className="bg-sky-50 border border-sky-200 rounded-xl p-4 col-span-2 lg:col-span-1">
          <p className="text-xs font-medium text-sky-800">Low Stock</p>
          <p className="font-display text-2xl font-bold text-sky-700 mt-1 tabular-nums">
            {stats.lowStock}
          </p>
        </div>
      </div>

      {/* Expiry Reminder Sections */}
      <div className="space-y-5">
        {sections.map((section) => {
          const Icon = section.icon;
          if (section.items.length === 0) return null;
          return (
            <section
              key={section.id}
              className={`border rounded-2xl p-5 space-y-4 ${section.cardClass}`}
            >
              <div className="flex items-start gap-3">
                <Icon className={`w-5 h-5 mt-0.5 shrink-0 ${section.iconColor}`} />
                <div>
                  <h3 className="font-display text-base font-semibold text-slate-900">
                    {section.title}
                  </h3>
                  <p className="text-xs text-slate-600 mt-0.5">{section.description}</p>
                </div>
              </div>

              <div className="space-y-2.5">
                {section.items.map((med) => (
                  <div
                    key={med.id}
                    className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="font-display text-sm font-semibold text-slate-900">
                          {med.name}
                        </h4>
                        <span
                          className={`text-xs font-semibold px-2 py-0.5 rounded-md border tabular-nums ${section.badgeClass}`}
                        >
                          {getExpiryBadgeText(med.expiryDate)}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 flex items-center gap-2 flex-wrap">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-teal-600" />
                          {med.storageLocation}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{med.familyMemberName}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">Exp: {med.expiryDate}</span>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void onAcknowledge(med.id, !med.acknowledgedAlert)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                          med.acknowledgedAlert
                            ? 'bg-teal-50 border-teal-200 text-teal-800'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                        {med.acknowledgedAlert ? 'Acknowledged' : 'Mark Acknowledged'}
                      </button>

                      <button
                        type="button"
                        onClick={() => onEditMedicine(med)}
                        className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg"
                      >
                        Update Date / Stock
                      </button>

                      <button
                        type="button"
                        onClick={() => onFindPharmacy(med.name)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg"
                      >
                        <Search className="w-3.5 h-3.5" />
                        Find Nearby Pharmacy
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          );
        })}

        {expiredMeds.length === 0 &&
          critical7dMeds.length === 0 &&
          warning15dMeds.length === 0 &&
          upcoming30dMeds.length === 0 && (
            <section className="bg-white border border-slate-200 rounded-2xl p-8 text-center">
              <p className="font-display text-base font-semibold text-slate-900">
                No active expiry alerts
              </p>
              <p className="text-sm text-slate-500 mt-1">
                All medicines in your inventory have more than 30 days remaining before expiry.
              </p>
            </section>
          )}
      </div>

      {/* Low Stock Reminders */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
        <div className="flex items-start gap-3">
          <TrendingDown className="w-5 h-5 text-sky-600 mt-0.5 shrink-0" />
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              Low-Stock Restock Reminders
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Medicines at or below their configured stock threshold
            </p>
          </div>
        </div>

        {lowStockMeds.length === 0 ? (
          <p className="text-sm text-slate-500">All medicines have sufficient stock.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {lowStockMeds.map((med) => (
              <div
                key={med.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900">{med.name}</p>
                  <p className="text-xs text-slate-600 mt-0.5 tabular-nums">
                    Remaining: <strong className="text-amber-700">{med.quantity} {med.unit}</strong> (Threshold: {med.lowStockThreshold}) · {med.storageLocation}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onEditMedicine(med)}
                    className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg"
                  >
                    Restock Quantity
                  </button>
                  <button
                    type="button"
                    onClick={() => onFindPharmacy(med.name)}
                    className="px-3 py-1.5 text-xs font-semibold text-sky-800 bg-sky-50 border border-sky-200 hover:bg-sky-100 rounded-lg"
                  >
                    Find Pharmacy
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
