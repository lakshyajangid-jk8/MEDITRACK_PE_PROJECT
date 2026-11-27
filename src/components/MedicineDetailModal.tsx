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
  User,
  X,
} from 'lucide-react';
import type { Medicine } from '../types';
import {
  getExpiryBadgeText,
  getExpiryStatus,
  isLowStock,
} from '../utils/medicineRules';
import { MedicineImage } from './MedicineImage';

interface MedicineDetailModalProps {
  medicine: Medicine | null;
  onClose: () => void;
  onEdit: (medicine: Medicine) => void;
  onDelete: (id: string) => Promise<void>;
  onAdjustQuantity: (id: string, delta: number) => Promise<void>;
  onFindPharmacy: (medicineName: string) => void;
}

export function MedicineDetailModal({
  medicine,
  onClose,
  onEdit,
  onDelete,
  onAdjustQuantity,
  onFindPharmacy,
}: MedicineDetailModalProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!medicine) return null;

  const status = getExpiryStatus(medicine.expiryDate);
  const lowStock = isLowStock(medicine.quantity, medicine.lowStockThreshold);

  const statusTone =
    status === 'expired'
      ? 'bg-red-50 text-red-700 border-red-200'
      : status === 'safe'
        ? 'bg-teal-50 text-teal-800 border-teal-200'
        : 'bg-amber-50 text-amber-800 border-amber-200';

  const handleConfirmDelete = async () => {
    setBusy(true);
    try {
      await onDelete(medicine.id);
      onClose();
    } finally {
      setBusy(false);
      setConfirmDelete(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="medicine-detail-title"
    >
      <div className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full overflow-hidden shadow-xl max-h-[92vh] flex flex-col">
        <div className="relative h-48 bg-slate-100 shrink-0">
          <MedicineImage
            src={medicine.imageUrl}
            alt={medicine.name}
            category={medicine.category}
            className="w-full h-full"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close medicine details"
            className="absolute top-3 right-3 w-9 h-9 rounded-full bg-white/95 border border-slate-200 text-slate-700 hover:text-slate-900 flex items-center justify-center shadow-sm"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          <div>
            <p className="text-xs font-medium text-slate-500">
              {medicine.category}
              {medicine.batchNumber ? ` · Batch ${medicine.batchNumber}` : ''}
            </p>
            <h2
              id="medicine-detail-title"
              className="font-display text-xl font-bold text-slate-900 mt-1"
            >
              {medicine.name}
            </h2>
          </div>

          <div className={`px-3.5 py-2.5 rounded-xl border text-sm font-medium flex items-center justify-between ${statusTone}`}>
            <span className="flex items-center gap-2">
              <Calendar className="w-4 h-4 shrink-0" />
              <span>Expiry: {medicine.expiryDate}</span>
            </span>
            <span className="font-semibold tabular-nums">
              {getExpiryBadgeText(medicine.expiryDate)}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-4 text-sm">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <p className="text-xs text-slate-500 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-teal-600" />
                Storage Location
              </p>
              <p className="font-semibold text-slate-900 mt-1">
                {medicine.storageLocation}
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <p className="text-xs text-slate-500 flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-sky-600" />
                Assigned To
              </p>
              <p className="font-semibold text-slate-900 mt-1">
                {medicine.familyMemberName}
              </p>
            </div>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 flex items-center justify-between gap-4">
            <div>
              <p className="text-xs text-slate-500">Available Quantity</p>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="font-display text-lg font-bold text-slate-900 tabular-nums">
                  {medicine.quantity} {medicine.unit}
                </span>
                {lowStock && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700">
                    <AlertCircle className="w-3.5 h-3.5" />
                    Low Stock
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label={`Decrease quantity of ${medicine.name}`}
                onClick={() => void onAdjustQuantity(medicine.id, -1)}
                disabled={medicine.quantity <= 0}
                className="w-9 h-9 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 flex items-center justify-center text-slate-700"
              >
                <Minus className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label={`Increase quantity of ${medicine.name}`}
                onClick={() => void onAdjustQuantity(medicine.id, 1)}
                className="w-9 h-9 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center text-slate-700"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs text-slate-600">
            <div>
              <span className="text-slate-400 block">Manufacturing Date</span>
              <span className="font-mono text-slate-800">{medicine.mfgDate || 'Not recorded'}</span>
            </div>
            <div>
              <span className="text-slate-400 block">Low-Stock Alert At</span>
              <span className="font-mono text-slate-800 tabular-nums">
                {medicine.lowStockThreshold} {medicine.unit}
              </span>
            </div>
          </div>

          {medicine.notes && (
            <div className="text-sm text-slate-600 bg-slate-50 rounded-xl p-3.5 border border-slate-200">
              <p className="text-xs font-medium text-slate-500 mb-1">Dosage & Storage Notes</p>
              <p>{medicine.notes}</p>
            </div>
          )}

          {confirmDelete ? (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 flex items-center justify-between gap-3">
              <p className="text-xs font-medium text-red-800">
                Remove {medicine.name} from inventory?
              </p>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleConfirmDelete()}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg"
                >
                  {busy ? 'Removing...' : 'Confirm Delete'}
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onFindPharmacy(medicine.name);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-sky-700 bg-sky-50 border border-sky-200 hover:bg-sky-100 rounded-lg transition-colors"
              >
                <Search className="w-3.5 h-3.5" />
                Find at Nearby Pharmacy
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onEdit(medicine);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-red-700 bg-white border border-red-200 hover:bg-red-50 rounded-lg"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
