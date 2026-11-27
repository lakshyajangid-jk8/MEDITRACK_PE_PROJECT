import React, { useState } from 'react';
import {
  Bell,
  Check,
  Download,
  LogIn,
  LogOut,
  MapPin,
  Plus,
  Printer,
  RotateCcw,
  Trash2,
  Users,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { FamilyMember, Medicine, UserPreferences } from '../types';

interface SettingsViewProps {
  user: User | null;
  authError: string | null;
  medicines: Medicine[];
  familyMembers: FamilyMember[];
  preferences: UserPreferences;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onAddFamilyMember: (name: string, relation: string) => Promise<void>;
  onDeleteFamilyMember: (id: string) => Promise<void>;
  onUpdateAlertPreferences: (threshold: number, reminderDays: number[]) => Promise<void>;
  onUpdateStorageLocations: (locations: string[]) => Promise<void>;
  onDownloadReport: () => void;
  onResetSampleData: () => Promise<void>;
}

const REMINDER_OPTIONS = [30, 15, 7];

export function SettingsView({
  user,
  authError,
  medicines,
  familyMembers,
  preferences,
  onSignIn,
  onSignOut,
  onAddFamilyMember,
  onDeleteFamilyMember,
  onUpdateAlertPreferences,
  onUpdateStorageLocations,
  onDownloadReport,
  onResetSampleData,
}: SettingsViewProps) {
  const [memberName, setMemberName] = useState('');
  const [memberRelation, setMemberRelation] = useState('Family');
  const [newLocation, setNewLocation] = useState('');
  const [threshold, setThreshold] = useState(String(preferences.defaultLowStockThreshold));
  const [reminderDays, setReminderDays] = useState<number[]>(preferences.reminderDays);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [resetting, setResetting] = useState(false);

  const showNotice = (msg: string) => {
    setSavedNotice(msg);
    setTimeout(() => setSavedNotice(null), 2500);
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!memberName.trim()) return;
    await onAddFamilyMember(memberName.trim(), memberRelation.trim() || 'Family');
    setMemberName('');
    setMemberRelation('Family');
    showNotice('Family member added.');
  };

  const handleAddLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newLocation.trim();
    if (!cleaned || preferences.storageLocations.includes(cleaned)) return;
    await onUpdateStorageLocations([...preferences.storageLocations, cleaned]);
    setNewLocation('');
    showNotice('Storage location added.');
  };

  const handleRemoveLocation = async (loc: string) => {
    await onUpdateStorageLocations(preferences.storageLocations.filter((l) => l !== loc));
    showNotice('Storage location removed.');
  };

  const toggleReminderDay = (day: number) => {
    setReminderDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort((a, b) => b - a)
    );
  };

  const handleSavePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    await onUpdateAlertPreferences(Number(threshold) || 5, reminderDays);
    showNotice('Reminder preferences updated.');
  };

  const handleResetDemo = async () => {
    setResetting(true);
    try {
      await onResetSampleData();
      showNotice('Sample demonstration medicines restored.');
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {savedNotice && (
        <div className="p-3.5 rounded-xl bg-teal-50 border border-teal-200 text-xs sm:text-sm font-medium text-teal-800 flex items-center gap-2">
          <Check className="w-4 h-4 text-teal-600 shrink-0" />
          <span>{savedNotice}</span>
        </div>
      )}

      {/* Account & Cloud Sync */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Account & Cloud Sync
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              {user
                ? `Signed in as ${user.displayName || user.email}. Changes sync live with Firebase Firestore.`
                : 'Currently running in local household demo mode. Sign in with Google to sync inventory to Firebase.'}
            </p>
          </div>

          {user ? (
            <button
              type="button"
              onClick={() => void onSignOut()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl whitespace-nowrap"
            >
              <LogOut className="w-4 h-4" />
              Sign out
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void onSignIn()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-xl whitespace-nowrap"
            >
              <LogIn className="w-4 h-4" />
              Sign in with Google
            </button>
          )}
        </div>

        {authError && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
            {authError}
          </div>
        )}
      </section>

      {/* Family Medicine Inventory Profiles */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <Users className="w-5 h-5 text-teal-600" />
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Family Medicine Profiles
            </h2>
            <p className="text-xs text-slate-500">
              Organize prescriptions and supplements per household member.
            </p>
          </div>
        </div>

        <ul className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
          {familyMembers.map((member) => {
            const count = medicines.filter((m) => m.familyMemberId === member.id).length;
            return (
              <li
                key={member.id}
                className="px-4 py-3 bg-white flex items-center justify-between gap-3 text-sm"
              >
                <div>
                  <span className="font-medium text-slate-900">{member.name}</span>
                  <span className="text-xs text-slate-500 ml-2">
                    {member.relation} · <span className="tabular-nums">{count} medicines</span>
                  </span>
                </div>
                {familyMembers.length > 1 && (
                  <button
                    type="button"
                    aria-label={`Remove ${member.name}`}
                    onClick={() => void onDeleteFamilyMember(member.id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </li>
            );
          })}
        </ul>

        <form onSubmit={(e) => void handleAddMember(e)} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <input
            type="text"
            value={memberName}
            onChange={(e) => setMemberName(e.target.value)}
            placeholder="Family member name"
            aria-label="Family member name"
            className="sm:col-span-6 px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-500"
          />
          <input
            type="text"
            value={memberRelation}
            onChange={(e) => setMemberRelation(e.target.value)}
            placeholder="Relation (e.g., Father, Child)"
            aria-label="Family member relation"
            className="sm:col-span-4 px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-500"
          />
          <button
            type="submit"
            className="sm:col-span-2 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg"
          >
            <Plus className="w-4 h-4" />
            Add
          </button>
        </form>
      </section>

      {/* Household Storage Locations */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <MapPin className="w-5 h-5 text-sky-600" />
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Medicine Storage Locations
            </h2>
            <p className="text-xs text-slate-500">
              Track exact cabinets, shelves, and kits where medicines are kept.
            </p>
          </div>
        </div>

        <ul className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
          {preferences.storageLocations.map((loc) => {
            const count = medicines.filter((m) => m.storageLocation === loc).length;
            return (
              <li
                key={loc}
                className="px-4 py-2.5 bg-white flex items-center justify-between gap-3 text-sm"
              >
                <span className="text-slate-900 font-medium">
                  {loc}{' '}
                  <span className="text-xs font-normal text-slate-500 tabular-nums">
                    ({count} stored)
                  </span>
                </span>
                {preferences.storageLocations.length > 1 && (
                  <button
                    type="button"
                    aria-label={`Remove location ${loc}`}
                    onClick={() => void handleRemoveLocation(loc)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </li>
            );
          })}
        </ul>

        <form onSubmit={(e) => void handleAddLocation(e)} className="flex gap-2.5">
          <input
            type="text"
            value={newLocation}
            onChange={(e) => setNewLocation(e.target.value)}
            placeholder="Add new storage zone (e.g., Upstairs Bathroom Shelf)"
            aria-label="New storage location"
            className="flex-1 px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-500"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg shrink-0"
          >
            <Plus className="w-4 h-4" />
            Add Zone
          </button>
        </form>
      </section>

      {/* Expiry & Low-Stock Preferences */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <Bell className="w-5 h-5 text-amber-600" />
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Smart Alert & Low-Stock Thresholds
            </h2>
            <p className="text-xs text-slate-500">
              Configure when expiry warnings and low-stock alerts appear.
            </p>
          </div>
        </div>

        <form onSubmit={(e) => void handleSavePreferences(e)} className="space-y-4">
          <div>
            <p className="text-xs font-medium text-slate-700 mb-2">
              Expiry Reminder Windows
            </p>
            <div className="flex flex-wrap gap-3">
              {REMINDER_OPTIONS.map((days) => {
                const checked = reminderDays.includes(days);
                return (
                  <label
                    key={days}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-medium cursor-pointer ${
                      checked
                        ? 'bg-teal-50 border-teal-300 text-teal-900'
                        : 'bg-white border-slate-200 text-slate-700'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleReminderDay(days)}
                      className="accent-teal-600"
                    />
                    <span>{days} days before expiry</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="max-w-xs">
            <label
              htmlFor="settings-low-stock"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Default Low-Stock Threshold
            </label>
            <input
              id="settings-low-stock"
              type="number"
              min={0}
              max={1000}
              value={threshold}
              onChange={(e) => setThreshold(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-teal-500"
            />
          </div>

          <button
            type="submit"
            className="px-4 py-2 text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg"
          >
            Save Alert Preferences
          </button>
        </form>
      </section>

      {/* Reports & Presentation Controls */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900">
            Inventory Reports & Demo Controls
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Download a full CSV inventory report or restore sample medicines for demonstration.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onDownloadReport}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-sky-800 bg-sky-50 border border-sky-200 hover:bg-sky-100 rounded-lg"
          >
            <Download className="w-3.5 h-3.5" />
            Download CSV Report
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg"
          >
            <Printer className="w-3.5 h-3.5" />
            Print Summary
          </button>
          <button
            type="button"
            disabled={resetting}
            onClick={() => void handleResetDemo()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg disabled:opacity-60"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {resetting ? 'Restoring...' : 'Reset Sample Data'}
          </button>
        </div>
      </section>
    </div>
  );
}
