export type MedicineCategory =
  | 'Tablets'
  | 'Syrups'
  | 'Capsules'
  | 'Injections'
  | 'Ointments'
  | 'Drops';

export const MEDICINE_CATEGORIES: MedicineCategory[] = [
  'Tablets',
  'Syrups',
  'Capsules',
  'Injections',
  'Ointments',
  'Drops',
];

export type NavTab =
  | 'dashboard'
  | 'scan'
  | 'inventory'
  | 'alerts'
  | 'pharmacies'
  | 'settings';

export type ExpiryStatus =
  | 'expired'
  | 'critical_7d'
  | 'warning_15d'
  | 'upcoming_30d'
  | 'safe'
  | 'invalid';

export interface Medicine {
  id: string;
  userId: string;
  name: string;
  category: MedicineCategory;
  batchNumber: string;
  mfgDate: string;
  expiryDate: string;
  quantity: number;
  unit: string;
  lowStockThreshold: number;
  storageLocation: string;
  familyMemberId: string;
  familyMemberName: string;
  notes: string;
  imageUrl: string;
  acknowledgedAlert: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface FamilyMember {
  id: string;
  userId: string;
  name: string;
  relation: string;
  createdAt: string;
  updatedAt: string;
}

export interface UserPreferences {
  defaultLowStockThreshold: number;
  reminderDays: number[];
  storageLocations: string[];
}

export interface Pharmacy {
  id: string;
  name: string;
  address: string;
  phone: string;
  hours: string;
  lat: number;
  lng: number;
  distanceKm: number;
  commonStockTags: string[];
  stockVerified: boolean;
}

export interface OcrExtractedMedicine {
  name: string;
  category: MedicineCategory;
  batchNumber: string;
  mfgDate: string;
  expiryDate: string;
  suggestedQuantity: number;
  unit: string;
  confidenceNote: string;
}
