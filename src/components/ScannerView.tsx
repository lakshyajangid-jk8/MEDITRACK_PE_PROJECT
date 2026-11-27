import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  FileImage,
  Loader2,
  RotateCcw,
  ScanLine,
  Sparkles,
  Upload,
} from 'lucide-react';
import { MEDICINE_CATEGORIES } from '../types';
import type { FamilyMember, MedicineCategory, OcrExtractedMedicine } from '../types';
import type { MedicineInput } from '../hooks/useInventory';
import {
  CATEGORY_IMAGES,
  normalizeCategory,
  validateMedicineDraft,
} from '../utils/medicineRules';

interface ScannerViewProps {
  familyMembers: FamilyMember[];
  storageLocations: string[];
  defaultLowStockThreshold: number;
  onSaveMedicine: (input: MedicineInput) => Promise<void>;
  onSavedNavigate: () => void;
}

const SAMPLE_OCR_IMAGE = '/src/assets/images/sample_ocr_medicine_box_1794988868288.jpg';

async function compressImageDataUrl(dataUrl: string, maxW = 360, maxH = 270): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const ratio = Math.min(maxW / img.width, maxH / img.height, 1);
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * ratio);
      canvas.height = Math.round(img.height * ratio);
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve('');
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/jpeg', 0.65));
    };
    img.onerror = () => resolve('');
    img.src = dataUrl;
  });
}

export function ScannerView({
  familyMembers,
  storageLocations,
  defaultLowStockThreshold,
  onSaveMedicine,
  onSavedNavigate,
}: ScannerViewProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [thumbnailUrl, setThumbnailUrl] = useState<string>('');
  const [scanning, setScanning] = useState(false);
  const [ocrError, setOcrError] = useState<string | null>(null);
  const [ocrNote, setOcrNote] = useState<string | null>(null);

  // Editable Medicine Verification Form
  const [name, setName] = useState('');
  const [category, setCategory] = useState<MedicineCategory>('Tablets');
  const [batchNumber, setBatchNumber] = useState('');
  const [mfgDate, setMfgDate] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [quantity, setQuantity] = useState('10');
  const [unit, setUnit] = useState('tablets');
  const [lowStockThreshold, setLowStockThreshold] = useState(String(defaultLowStockThreshold));
  const [storageLocation, setStorageLocation] = useState(
    storageLocations[0] || 'Kitchen Upper Cabinet'
  );
  const [familyMemberId, setFamilyMemberId] = useState(familyMembers[0]?.id || 'fam-household');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  const runOcrExtraction = async (dataUrl: string, mimeType: string) => {
    setScanning(true);
    setOcrError(null);
    setOcrNote(null);
    setSaveSuccess(false);

    try {
      const thumb = await compressImageDataUrl(dataUrl);
      if (thumb && thumb.length < 31000) {
        setThumbnailUrl(thumb);
      } else {
        setThumbnailUrl('');
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 25000);
      const response = await fetch('/api/ocr-medicine', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: dataUrl,
          mimeType,
        }),
        signal: controller.signal,
      });
      clearTimeout(timer);

      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error || 'Failed to read medicine packaging.');
      }

      const extracted = payload.extracted as OcrExtractedMedicine;
      if (extracted.name) setName(extracted.name);
      if (extracted.category) setCategory(normalizeCategory(extracted.category));
      if (extracted.batchNumber !== undefined) setBatchNumber(extracted.batchNumber);
      if (extracted.mfgDate !== undefined) setMfgDate(extracted.mfgDate);
      if (extracted.expiryDate !== undefined) setExpiryDate(extracted.expiryDate);
      if (extracted.suggestedQuantity) setQuantity(String(extracted.suggestedQuantity));
      if (extracted.unit) setUnit(extracted.unit);
      setOcrNote(
        extracted.confidenceNote || 'Packaging scanned. Review extracted details below before saving.'
      );
    } catch (err) {
      setOcrError(err instanceof Error ? err.message : 'OCR scan failed.');
    } finally {
      setScanning(false);
    }
  };

  const handleStartCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Camera access is not supported in this browser. Please upload a photo instead.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCameraActive(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      });
    } catch {
      setCameraError('Camera permission denied or unavailable. You can upload a packaging image below.');
    }
  };

  const handleCapturePhoto = () => {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    stopCamera();
    setPreviewUrl(dataUrl);
    void runOcrExtraction(dataUrl, 'image/jpeg');
  };

  const handleFileSelected = (file: File) => {
    if (!file.type.startsWith('image/')) {
      setOcrError('Please upload a JPG, PNG, or WebP image of the medicine packaging.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) return;
      stopCamera();
      setPreviewUrl(result);
      void runOcrExtraction(result, file.type || 'image/jpeg');
    };
    reader.readAsDataURL(file);
  };

  const handleUseSamplePackaging = async () => {
    setOcrError(null);
    stopCamera();
    setPreviewUrl(SAMPLE_OCR_IMAGE);
    try {
      const res = await fetch(SAMPLE_OCR_IMAGE);
      const blob = await res.blob();
      const reader = new FileReader();
      reader.onload = () => {
        const result = typeof reader.result === 'string' ? reader.result : '';
        if (result) {
          void runOcrExtraction(result, 'image/jpeg');
        }
      };
      reader.readAsDataURL(blob);
    } catch {
      setOcrError('Unable to load sample packaging image.');
    }
  };

  const handleReset = () => {
    stopCamera();
    setPreviewUrl(null);
    setThumbnailUrl('');
    setOcrError(null);
    setOcrNote(null);
    setFormError(null);
    setSaveSuccess(false);
    setName('');
    setBatchNumber('');
    setMfgDate('');
    setExpiryDate('');
    setQuantity('10');
    setNotes('');
  };

  const handleSave = async (e: React.FormEvent) => {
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
      setFormError(validationError);
      return;
    }

    const member = familyMembers.find((m) => m.id === familyMemberId) ?? familyMembers[0];

    setSaving(true);
    setFormError(null);
    try {
      await onSaveMedicine({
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
        imageUrl: thumbnailUrl || CATEGORY_IMAGES[category],
        acknowledgedAlert: false,
      });
      setSaveSuccess(true);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save medicine.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left: Camera & Upload Capture */}
      <section className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Scan Medicine Packaging
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Use your camera or upload a photo of the medicine box or strip to auto-extract details via OCR.
          </p>
        </div>

        <div className="aspect-[4/3] rounded-xl border border-slate-200 bg-slate-50 overflow-hidden relative flex items-center justify-center">
          {cameraActive ? (
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover"
            />
          ) : previewUrl ? (
            <img
              src={previewUrl}
              alt="Scanned medicine packaging preview"
              className="w-full h-full object-contain bg-white"
            />
          ) : (
            <div className="p-6 text-center space-y-2">
              <div className="w-12 h-12 rounded-xl bg-teal-50 border border-teal-200 text-teal-700 flex items-center justify-center mx-auto">
                <ScanLine className="w-6 h-6" />
              </div>
              <p className="text-sm font-medium text-slate-700">No packaging image captured</p>
              <p className="text-xs text-slate-500">
                Position the expiry date, batch number, and name clearly in view.
              </p>
            </div>
          )}

          {scanning && (
            <div className="absolute inset-0 bg-slate-900/55 backdrop-blur-[1px] flex flex-col items-center justify-center text-white gap-2.5">
              <Loader2 className="w-7 h-7 animate-spin" />
              <span className="text-sm font-medium">Reading packaging with AI OCR...</span>
            </div>
          )}
        </div>

        {cameraError && (
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
            {cameraError}
          </div>
        )}

        {ocrError && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
            {ocrError}
          </div>
        )}

        {ocrNote && !ocrError && (
          <div className="p-3 rounded-xl bg-teal-50 border border-teal-200 text-xs text-teal-800 flex items-start gap-2">
            <Sparkles className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{ocrNote}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {cameraActive ? (
            <button
              type="button"
              onClick={handleCapturePhoto}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-xl"
            >
              <Camera className="w-4 h-4" />
              Capture & Extract
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void handleStartCamera()}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-xl"
            >
              <Camera className="w-4 h-4" />
              Open Camera
            </button>
          )}

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl"
          >
            <Upload className="w-4 h-4" />
            Upload Image
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleFileSelected(file);
              e.target.value = '';
            }}
          />
        </div>

        <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => void handleUseSamplePackaging()}
            disabled={scanning}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-700 hover:text-sky-900 disabled:opacity-50 whitespace-nowrap"
          >
            <FileImage className="w-3.5 h-3.5 shrink-0" />
            Try Sample Packaging
          </button>

          {(previewUrl || cameraActive) && (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          )}
        </div>
      </section>

      {/* Right: Editable Extracted Details Form */}
      <section className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6">
        <div className="mb-5">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Verify & Save Medicine Details
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Review OCR-extracted fields, correct any details if needed, and assign a household storage location.
          </p>
        </div>

        {saveSuccess && (
          <div className="mb-5 p-4 rounded-xl bg-teal-50 border border-teal-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-sm font-medium text-teal-900">
              <CheckCircle2 className="w-5 h-5 text-teal-600 shrink-0" />
              <span>Medicine saved to your digital inventory.</span>
            </div>
            <button
              type="button"
              onClick={onSavedNavigate}
              className="px-3.5 py-1.5 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg whitespace-nowrap"
            >
              View My Medicines
            </button>
          </div>
        )}

        {formError && (
          <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700">
            {formError}
          </div>
        )}

        <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
          <div>
            <label htmlFor="scan-name" className="block text-xs font-medium text-slate-700 mb-1">
              Medicine Name *
            </label>
            <input
              id="scan-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Paracetamol 500mg Tablets"
              className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="scan-category" className="block text-xs font-medium text-slate-700 mb-1">
                Category
              </label>
              <select
                id="scan-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as MedicineCategory)}
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
              >
                {MEDICINE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="scan-batch" className="block text-xs font-medium text-slate-700 mb-1">
                Batch Number
              </label>
              <input
                id="scan-batch"
                type="text"
                value={batchNumber}
                onChange={(e) => setBatchNumber(e.target.value)}
                placeholder="e.g., BTX4092"
                className="w-full px-3.5 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="scan-mfg" className="block text-xs font-medium text-slate-700 mb-1">
                Manufacturing Date
              </label>
              <input
                id="scan-mfg"
                type="date"
                value={mfgDate}
                onChange={(e) => setMfgDate(e.target.value)}
                className="w-full px-3.5 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
              />
            </div>

            <div>
              <label htmlFor="scan-exp" className="block text-xs font-medium text-slate-700 mb-1">
                Expiry Date *
              </label>
              <input
                id="scan-exp"
                type="date"
                required
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                className="w-full px-3.5 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label htmlFor="scan-qty" className="block text-xs font-medium text-slate-700 mb-1">
                Quantity *
              </label>
              <input
                id="scan-qty"
                type="number"
                min={0}
                required
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
              />
            </div>
            <div>
              <label htmlFor="scan-unit" className="block text-xs font-medium text-slate-700 mb-1">
                Unit
              </label>
              <input
                id="scan-unit"
                type="text"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
              />
            </div>
            <div>
              <label htmlFor="scan-threshold" className="block text-xs font-medium text-slate-700 mb-1">
                Low Stock At
              </label>
              <input
                id="scan-threshold"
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
              <label htmlFor="scan-location" className="block text-xs font-medium text-slate-700 mb-1">
                Storage Location *
              </label>
              <input
                id="scan-location"
                list="scan-locations-list"
                required
                value={storageLocation}
                onChange={(e) => setStorageLocation(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
              />
              <datalist id="scan-locations-list">
                {storageLocations.map((loc) => (
                  <option key={loc} value={loc} />
                ))}
              </datalist>
            </div>

            <div>
              <label htmlFor="scan-member" className="block text-xs font-medium text-slate-700 mb-1">
                Family Member
              </label>
              <select
                id="scan-member"
                value={familyMemberId}
                onChange={(e) => setFamilyMemberId(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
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
            <label htmlFor="scan-notes" className="block text-xs font-medium text-slate-700 mb-1">
              Notes / Dosage
            </label>
            <textarea
              id="scan-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional instructions or doctor notes"
              className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={handleReset}
              className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl"
            >
              Clear Form
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-xl disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save to Inventory'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
