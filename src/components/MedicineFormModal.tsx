import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { MEDICINE_CATEGORIES } from '../types';
import type { FamilyMember, Medicine, MedicineCategory } from '../types';
import type { MedicineInput } from '../hooks/useInventory';
import { CATEGORY_IMAGES, validateMedicineDraft } from '../utils/medicineRules';

interface MedicineFormModalProps {
  open: boolean;
  editingMedicine: Medicine | null;
  familyMembers: FamilyMember[];
  storageLocations: string[];
  defaultLowStockThreshold: number;
  onClose: () => void;
  onSave: (input: MedicineInput, editingId?: string) => Promise<void>;
}

export function MedicineFormModal({
  open,
  editingMedicine,
  familyMembers,
  storageLocations,
  defaultLowStockThreshold,
  onClose,
  onSave,
}: MedicineFormModalProps) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<MedicineCategory>('Tablets');
  const [batchNumber, setBatchNumber] = useState('');
  const [mfgDate, setMfgDate] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [quantity, setQuantity] = useState('10');
  const [unit, setUnit] = useState('tablets');
  const [lowStockThreshold, setLowStockThreshold] = useState(String(defaultLowStockThreshold));
  const [storageLocation, setStorageLocation] = useState(storageLocations[0] || 'Kitchen Upper Cabinet');
  const [familyMemberId, setFamilyMemberId] = useState(familyMembers[0]?.id || 'fam-household');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingMedicine) {
      setName(editingMedicine.name);
      setCategory(editingMedicine.category);
      setBatchNumber(editingMedicine.batchNumber);
      setMfgDate(editingMedicine.mfgDate);
      setExpiryDate(editingMedicine.expiryDate);
      setQuantity(String(editingMedicine.quantity));
      setUnit(editingMedicine.unit);
      setLowStockThreshold(String(editingMedicine.lowStockThreshold));
      setStorageLocation(editingMedicine.storageLocation);
      setFamilyMemberId(editingMedicine.familyMemberId);
      setNotes(editingMedicine.notes);
    } else {
      setName('');
      setCategory('Tablets');
      setBatchNumber('');
      setMfgDate('');
      setExpiryDate('');
      setQuantity('10');
      setUnit('tablets');
      setLowStockThreshold(String(defaultLowStockThreshold));
      setStorageLocation(storageLocations[0] || 'Kitchen Upper Cabinet');
      setFamilyMemberId(familyMembers[0]?.id || 'fam-household');
      setNotes('');
    }
  }, [open, editingMedicine, familyMembers, storageLocations, defaultLowStockThreshold]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const qtyNum = Number(quantity);
    const thresholdNum = Number(lowStockThreshold);

    const validationError = validateMedicineDraft({
      name,
      expiryDate,
      quantity: qtyNum,
      storageLocation,
    });
    if (validationError) {
      setError(validationError);
      return;
    }

    const member = familyMembers.find((m) => m.id === familyMemberId) ?? familyMembers[0];

    setSaving(true);
    setError(null);
    try {
      await onSave(
        {
          name: name.trim(),
          category,
          batchNumber: batchNumber.trim(),
          mfgDate: mfgDate.trim(),
          expiryDate: expiryDate.trim(),
          quantity: Math.max(0, Math.round(qtyNum)),
          unit: unit.trim() || 'units',
          lowStockThreshold: Math.max(0, Math.round(Number.isFinite(thresholdNum) ? thresholdNum : 5)),
          storageLocation: storageLocation.trim(),
          familyMemberId: member?.id || 'fam-household',
          familyMemberName: member?.name || 'Shared Household',
          notes: notes.trim(),
          imageUrl: editingMedicine?.imageUrl || CATEGORY_IMAGES[category],
          acknowledgedAlert: editingMedicine?.acknowledgedAlert ?? false,
        },
        editingMedicine?.id
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save medicine record.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="medicine-form-title"
    >
      <div className="bg-white border border-slate-200 rounded-2xl max-w-xl w-full shadow-xl max-h-[92vh] flex flex-col">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between shrink-0">
          <h2 id="medicine-form-title" className="font-display text-lg font-semibold text-slate-900">
            {editingMedicine ? 'Edit Medicine' : 'Add Medicine Manually'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close form"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="p-6 overflow-y-auto space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-700">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="med-form-name" className="block text-xs font-medium text-slate-700 mb-1">
              Medicine Name *
            </label>
            <input
              id="med-form-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Paracetamol 500mg Tablets"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="med-form-category" className="block text-xs font-medium text-slate-700 mb-1">
                Category
              </label>
              <select
                id="med-form-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as MedicineCategory)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
              >
                {MEDICINE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="med-form-batch" className="block text-xs font-medium text-slate-700 mb-1">
                Batch Number
              </label>
              <input
                id="med-form-batch"
                type="text"
                value={batchNumber}
                onChange={(e) => setBatchNumber(e.target.value)}
                placeholder="e.g., BTX4092"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="med-form-mfg" className="block text-xs font-medium text-slate-700 mb-1">
                Manufacturing Date
              </label>
              <input
                id="med-form-mfg"
                type="date"
                value={mfgDate}
                onChange={(e) => setMfgDate(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
              />
            </div>

            <div>
              <label htmlFor="med-form-exp" className="block text-xs font-medium text-slate-700 mb-1">
                Expiry Date *
              </label>
              <input
                id="med-form-exp"
                type="date"
                required
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label htmlFor="med-form-qty" className="block text-xs font-medium text-slate-700 mb-1">
                Quantity *
              </label>
              <input
                id="med-form-qty"
                type="number"
                min={0}
                required
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
              />
            </div>
            <div>
              <label htmlFor="med-form-unit" className="block text-xs font-medium text-slate-700 mb-1">
                Unit
              </label>
              <input
                id="med-form-unit"
                type="text"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="tablets, ml"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
              />
            </div>
            <div>
              <label htmlFor="med-form-threshold" className="block text-xs font-medium text-slate-700 mb-1">
                Low Stock At
              </label>
              <input
                id="med-form-threshold"
                type="number"
                min={0}
                value={lowStockThreshold}
                onChange={(e) => setLowStockThreshold(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="med-form-location" className="block text-xs font-medium text-slate-700 mb-1">
                Storage Location *
              </label>
              <input
                id="med-form-location"
                list="med-storage-locations"
                required
                value={storageLocation}
                onChange={(e) => setStorageLocation(e.target.value)}
                placeholder="e.g., Kitchen Upper Cabinet"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
              />
              <datalist id="med-storage-locations">
                {storageLocations.map((loc) => (
                  <option key={loc} value={loc} />
                ))}
              </datalist>
            </div>

            <div>
              <label htmlFor="med-form-member" className="block text-xs font-medium text-slate-700 mb-1">
                Family Member
              </label>
              <select
                id="med-form-member"
                value={familyMemberId}
                onChange={(e) => setFamilyMemberId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
              >
                {familyMembers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.relation})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="med-form-notes" className="block text-xs font-medium text-slate-700 mb-1">
              Dosage & Notes
            </label>
            <textarea
              id="med-form-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Dosage schedule, storage instructions, or doctor's notes"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg disabled:opacity-60"
            >
              {saving ? 'Saving...' : editingMedicine ? 'Save Changes' : 'Save Medicine'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
