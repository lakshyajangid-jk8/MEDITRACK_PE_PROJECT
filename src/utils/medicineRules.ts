import type { ExpiryStatus, Medicine, MedicineCategory } from '../types';

export const CATEGORY_IMAGES: Record<MedicineCategory, string> = {
  Tablets: '/src/assets/images/med_tablets_pack_1794988865898.jpg',
  Syrups: '/src/assets/images/med_syrup_bottle_1794988866293.jpg',
  Capsules: '/src/assets/images/med_capsules_jar_1794988867125.jpg',
  Injections: '/src/assets/images/med_injection_vial_1794988868321.jpg',
  Ointments: '/src/assets/images/med_tablets_pack_1794988865898.jpg',
  Drops: '/src/assets/images/med_syrup_bottle_1794988866293.jpg',
};

export function parseLocalDate(dateStr: string): Date | null {
  if (!dateStr || typeof dateStr !== 'string') return null;
  const trimmed = dateStr.trim();
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]) - 1;
    const day = Number(isoMatch[3]);
    const d = new Date(year, month, day);
    if (d.getFullYear() === year && d.getMonth() === month && d.getDate() === day) {
      return d;
    }
    return null;
  }
  const monthYearMatch = /^(\d{2})\/(\d{4})$/.exec(trimmed);
  if (monthYearMatch) {
    const month = Number(monthYearMatch[1]);
    const year = Number(monthYearMatch[2]);
    if (month >= 1 && month <= 12) {
      return new Date(year, month, 0);
    }
  }
  return null;
}

export function formatIsoDateOffset(referenceDate: Date, offsetDays: number): string {
  const d = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate() + offsetDays
  );
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function calculateDaysUntilExpiry(expiryDate: string, referenceDate: Date = new Date()): number | null {
  const target = parseLocalDate(expiryDate);
  if (!target) return null;
  const refMidnight = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );
  const targetMidnight = new Date(target.getFullYear(), target.getMonth(), target.getDate());
  const diffMs = targetMidnight.getTime() - refMidnight.getTime();
  return Math.round(diffMs / (1000 * 60 * 60 * 24));
}

export function getExpiryStatus(expiryDate: string, referenceDate: Date = new Date()): ExpiryStatus {
  const days = calculateDaysUntilExpiry(expiryDate, referenceDate);
  if (days === null) return 'invalid';
  if (days < 0) return 'expired';
  if (days <= 7) return 'critical_7d';
  if (days <= 15) return 'warning_15d';
  if (days <= 30) return 'upcoming_30d';
  return 'safe';
}

export function getExpiryBadgeText(expiryDate: string, referenceDate: Date = new Date()): string {
  const days = calculateDaysUntilExpiry(expiryDate, referenceDate);
  if (days === null) return 'Invalid date';
  if (days < 0) {
    const ago = Math.abs(days);
    return ago === 1 ? 'Expired 1 day ago' : `Expired ${ago} days ago`;
  }
  if (days === 0) return 'Expires today';
  if (days === 1) return 'Expires in 1 day';
  return `${days} days left`;
}

export function isLowStock(quantity: number, threshold: number): boolean {
  return quantity <= threshold;
}

export interface MedicineFilterOptions {
  query?: string;
  category?: MedicineCategory | 'All';
  status?: 'all' | 'expiring_soon' | 'expired' | 'low_stock' | 'safe';
  memberId?: string;
  location?: string;
}

export function filterMedicines(
  medicines: Medicine[],
  options: MedicineFilterOptions,
  referenceDate: Date = new Date()
): Medicine[] {
  const q = (options.query ?? '').trim().toLowerCase();

  return medicines.filter((med) => {
    if (q) {
      const haystack = [
        med.name,
        med.batchNumber,
        med.category,
        med.storageLocation,
        med.familyMemberName,
        med.notes,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }

    if (options.category && options.category !== 'All' && med.category !== options.category) {
      return false;
    }

    if (options.memberId && options.memberId !== 'all' && med.familyMemberId !== options.memberId) {
      return false;
    }

    if (options.location && options.location !== 'all' && med.storageLocation !== options.location) {
      return false;
    }

    if (options.status && options.status !== 'all') {
      const status = getExpiryStatus(med.expiryDate, referenceDate);
      if (options.status === 'expired' && status !== 'expired') return false;
      if (
        options.status === 'expiring_soon' &&
        status !== 'critical_7d' &&
        status !== 'warning_15d' &&
        status !== 'upcoming_30d'
      ) {
        return false;
      }
      if (options.status === 'safe' && status !== 'safe') return false;
      if (options.status === 'low_stock' && !isLowStock(med.quantity, med.lowStockThreshold)) {
        return false;
      }
    }

    return true;
  });
}

export interface InventoryStats {
  total: number;
  expiringSoon: number;
  critical7d: number;
  warning15d: number;
  upcoming30d: number;
  expired: number;
  lowStock: number;
  safe: number;
  byCategory: Record<MedicineCategory, number>;
  byLocation: Array<{ location: string; count: number }>;
}

export function computeInventoryStats(
  medicines: Medicine[],
  referenceDate: Date = new Date()
): InventoryStats {
  const byCategory: Record<MedicineCategory, number> = {
    Tablets: 0,
    Syrups: 0,
    Capsules: 0,
    Injections: 0,
    Ointments: 0,
    Drops: 0,
  };
  const locationMap = new Map<string, number>();

  let critical7d = 0;
  let warning15d = 0;
  let upcoming30d = 0;
  let expired = 0;
  let lowStock = 0;
  let safe = 0;

  for (const med of medicines) {
    byCategory[med.category] = (byCategory[med.category] ?? 0) + 1;
    locationMap.set(med.storageLocation, (locationMap.get(med.storageLocation) ?? 0) + 1);

    const status = getExpiryStatus(med.expiryDate, referenceDate);
    if (status === 'expired') expired += 1;
    else if (status === 'critical_7d') critical7d += 1;
    else if (status === 'warning_15d') warning15d += 1;
    else if (status === 'upcoming_30d') upcoming30d += 1;
    else if (status === 'safe') safe += 1;

    if (isLowStock(med.quantity, med.lowStockThreshold)) {
      lowStock += 1;
    }
  }

  const byLocation = Array.from(locationMap.entries())
    .map(([location, count]) => ({ location, count }))
    .sort((a, b) => b.count - a.count);

  return {
    total: medicines.length,
    expiringSoon: critical7d + warning15d + upcoming30d,
    critical7d,
    warning15d,
    upcoming30d,
    expired,
    lowStock,
    safe,
    byCategory,
    byLocation,
  };
}

function escapeCsvCell(value: string | number | boolean): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function generateCsvReport(medicines: Medicine[], referenceDate: Date = new Date()): string {
  const headers = [
    'Medicine Name',
    'Category',
    'Quantity',
    'Unit',
    'Low Stock',
    'Batch Number',
    'Mfg Date',
    'Expiry Date',
    'Days Remaining',
    'Expiry Status',
    'Storage Location',
    'Family Member',
    'Notes',
  ];

  const rows = medicines.map((med) => {
    const days = calculateDaysUntilExpiry(med.expiryDate, referenceDate);
    const status = getExpiryStatus(med.expiryDate, referenceDate);
    return [
      med.name,
      med.category,
      med.quantity,
      med.unit,
      isLowStock(med.quantity, med.lowStockThreshold) ? 'Yes' : 'No',
      med.batchNumber,
      med.mfgDate,
      med.expiryDate,
      days ?? '',
      status,
      med.storageLocation,
      med.familyMemberName,
      med.notes,
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  return [headers.map(escapeCsvCell).join(','), ...rows].join('\n');
}

export function validateMedicineDraft(draft: {
  name: string;
  expiryDate: string;
  quantity: number;
  storageLocation: string;
}): string | null {
  if (!draft.name.trim()) return 'Medicine name is required.';
  if (!draft.expiryDate.trim() || !parseLocalDate(draft.expiryDate)) {
    return 'A valid expiry date (YYYY-MM-DD) is required.';
  }
  if (!Number.isFinite(draft.quantity) || draft.quantity < 0) {
    return 'Quantity must be 0 or greater.';
  }
  if (!draft.storageLocation.trim()) {
    return 'Storage location is required.';
  }
  return null;
}

export function normalizeCategory(raw: string): MedicineCategory {
  const lower = (raw || '').toLowerCase();
  if (lower.includes('syrup') || lower.includes('liquid') || lower.includes('solution')) return 'Syrups';
  if (lower.includes('capsule')) return 'Capsules';
  if (lower.includes('inject') || lower.includes('vial') || lower.includes('ampoule')) return 'Injections';
  if (lower.includes('oint') || lower.includes('cream') || lower.includes('gel')) return 'Ointments';
  if (lower.includes('drop')) return 'Drops';
  return 'Tablets';
}

export function haversineDistanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return Number((R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(2));
}
