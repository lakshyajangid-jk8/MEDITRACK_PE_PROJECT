import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateDaysUntilExpiry,
  computeInventoryStats,
  filterMedicines,
  formatIsoDateOffset,
  generateCsvReport,
  getExpiryStatus,
  haversineDistanceKm,
  isLowStock,
  normalizeCategory,
  validateMedicineDraft,
} from './medicineRules';
import type { Medicine } from '../types';

const REF_DATE = new Date(2026, 10, 17); // Nov 17, 2026

function makeMed(overrides: Partial<Medicine>): Medicine {
  return {
    id: 'med-1',
    userId: 'user-1',
    name: 'Paracetamol 500mg',
    category: 'Tablets',
    batchNumber: 'BTX101',
    mfgDate: '2025-05-01',
    expiryDate: formatIsoDateOffset(REF_DATE, 60),
    quantity: 20,
    unit: 'tablets',
    lowStockThreshold: 5,
    storageLocation: 'Kitchen Cabinet',
    familyMemberId: 'fam-1',
    familyMemberName: 'Shared Household',
    notes: '',
    imageUrl: '',
    acknowledgedAlert: false,
    createdAt: '2026-10-01T00:00:00.000Z',
    updatedAt: '2026-10-01T00:00:00.000Z',
    ...overrides,
  };
}

test('calculateDaysUntilExpiry and getExpiryStatus classify expired, 7d, 15d, 30d, and safe accurately', () => {
  assert.equal(calculateDaysUntilExpiry(formatIsoDateOffset(REF_DATE, -5), REF_DATE), -5);
  assert.equal(getExpiryStatus(formatIsoDateOffset(REF_DATE, -5), REF_DATE), 'expired');

  assert.equal(getExpiryStatus(formatIsoDateOffset(REF_DATE, 0), REF_DATE), 'critical_7d');
  assert.equal(getExpiryStatus(formatIsoDateOffset(REF_DATE, 7), REF_DATE), 'critical_7d');

  assert.equal(getExpiryStatus(formatIsoDateOffset(REF_DATE, 8), REF_DATE), 'warning_15d');
  assert.equal(getExpiryStatus(formatIsoDateOffset(REF_DATE, 15), REF_DATE), 'warning_15d');

  assert.equal(getExpiryStatus(formatIsoDateOffset(REF_DATE, 16), REF_DATE), 'upcoming_30d');
  assert.equal(getExpiryStatus(formatIsoDateOffset(REF_DATE, 30), REF_DATE), 'upcoming_30d');

  assert.equal(getExpiryStatus(formatIsoDateOffset(REF_DATE, 31), REF_DATE), 'safe');
  assert.equal(getExpiryStatus('not-a-date', REF_DATE), 'invalid');
});

test('isLowStock detects threshold equality and below threshold', () => {
  assert.equal(isLowStock(5, 5), true);
  assert.equal(isLowStock(2, 5), true);
  assert.equal(isLowStock(6, 5), false);
});

test('filterMedicines filters by query, category, status, and family member', () => {
  const meds = [
    makeMed({
      id: '1',
      name: 'Paracetamol 500mg',
      category: 'Tablets',
      expiryDate: formatIsoDateOffset(REF_DATE, 5),
      familyMemberId: 'fam-1',
    }),
    makeMed({
      id: '2',
      name: 'Benadryl Cough Syrup',
      category: 'Syrups',
      expiryDate: formatIsoDateOffset(REF_DATE, -3),
      quantity: 2,
      lowStockThreshold: 4,
      familyMemberId: 'fam-2',
    }),
    makeMed({
      id: '3',
      name: 'Amoxicillin 500mg',
      category: 'Capsules',
      expiryDate: formatIsoDateOffset(REF_DATE, 120),
      familyMemberId: 'fam-1',
    }),
  ];

  assert.equal(filterMedicines(meds, { query: 'cough' }, REF_DATE).length, 1);
  assert.equal(filterMedicines(meds, { category: 'Syrups' }, REF_DATE).length, 1);
  assert.equal(filterMedicines(meds, { status: 'expired' }, REF_DATE).length, 1);
  assert.equal(filterMedicines(meds, { status: 'expiring_soon' }, REF_DATE).length, 1);
  assert.equal(filterMedicines(meds, { status: 'low_stock' }, REF_DATE).length, 1);
  assert.equal(filterMedicines(meds, { memberId: 'fam-1' }, REF_DATE).length, 2);
});

test('computeInventoryStats summarizes totals and categories cleanly', () => {
  const meds = [
    makeMed({ id: '1', category: 'Tablets', expiryDate: formatIsoDateOffset(REF_DATE, -1) }),
    makeMed({ id: '2', category: 'Syrups', expiryDate: formatIsoDateOffset(REF_DATE, 4), quantity: 1, lowStockThreshold: 2 }),
    makeMed({ id: '3', category: 'Capsules', expiryDate: formatIsoDateOffset(REF_DATE, 22) }),
    makeMed({ id: '4', category: 'Tablets', expiryDate: formatIsoDateOffset(REF_DATE, 90) }),
  ];
  const stats = computeInventoryStats(meds, REF_DATE);
  assert.equal(stats.total, 4);
  assert.equal(stats.expired, 1);
  assert.equal(stats.critical7d, 1);
  assert.equal(stats.upcoming30d, 1);
  assert.equal(stats.expiringSoon, 2);
  assert.equal(stats.lowStock, 1);
  assert.equal(stats.byCategory.Tablets, 2);
  assert.equal(stats.byCategory.Syrups, 1);
});

test('generateCsvReport escapes commas and quotes properly', () => {
  const csv = generateCsvReport(
    [makeMed({ name: 'Pain Relief, "Extra"', notes: 'Take after meals' })],
    REF_DATE
  );
  const lines = csv.split('\n');
  assert.equal(lines.length, 2);
  assert.ok(lines[1].includes('"Pain Relief, ""Extra"""'));
});

test('validateMedicineDraft catches missing required fields', () => {
  assert.ok(validateMedicineDraft({ name: '', expiryDate: '2027-01-01', quantity: 5, storageLocation: 'Cabinet' }));
  assert.ok(validateMedicineDraft({ name: 'Aspirin', expiryDate: 'bad', quantity: 5, storageLocation: 'Cabinet' }));
  assert.ok(validateMedicineDraft({ name: 'Aspirin', expiryDate: '2027-01-01', quantity: -1, storageLocation: 'Cabinet' }));
  assert.equal(validateMedicineDraft({ name: 'Aspirin', expiryDate: '2027-01-01', quantity: 5, storageLocation: 'Cabinet' }), null);
});

test('normalizeCategory and haversineDistanceKm behave deterministically', () => {
  assert.equal(normalizeCategory('Oral Cough Syrup 100ml'), 'Syrups');
  assert.equal(normalizeCategory('Sterile Injection Vial'), 'Injections');
  assert.equal(haversineDistanceKm(37.7749, -122.4194, 37.7749, -122.4194), 0);
  assert.ok(haversineDistanceKm(37.7749, -122.4194, 37.7849, -122.4094) > 1);
});
