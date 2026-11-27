import { useMemo, useState } from 'react';
import {
  BellRing,
  LayoutDashboard,
  MapPin,
  Package,
  ScanLine,
} from 'lucide-react';
import { AlertsView } from './components/AlertsView';
import { DashboardView } from './components/DashboardView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { InventoryView } from './components/InventoryView';
import { MedicineDetailModal } from './components/MedicineDetailModal';
import { MedicineFormModal } from './components/MedicineFormModal';
import { PharmaciesView } from './components/PharmaciesView';
import { ScannerView } from './components/ScannerView';
import { SettingsView } from './components/SettingsView';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { useInventory } from './hooks/useInventory';
import type { Medicine, NavTab } from './types';
import { computeInventoryStats, generateCsvReport } from './utils/medicineRules';

function MediTrackShell() {
  const {
    user,
    loadingData,
    authError,
    medicines,
    familyMembers,
    preferences,
    addMedicine,
    updateMedicine,
    adjustQuantity,
    acknowledgeAlert,
    deleteMedicine,
    addFamilyMember,
    deleteFamilyMember,
    updateAlertPreferences,
    updateStorageLocations,
    resetSampleData,
    handleSignIn,
    handleSignOut,
  } = useInventory();

  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedMedicineId, setSelectedMedicineId] = useState<string | null>(null);
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingMedicine, setEditingMedicine] = useState<Medicine | null>(null);
  const [pharmacyQuery, setPharmacyQuery] = useState('');

  const stats = useMemo(() => computeInventoryStats(medicines), [medicines]);
  const alertCount = stats.expired + stats.expiringSoon;

  const selectedMedicine = useMemo(
    () => medicines.find((m) => m.id === selectedMedicineId) ?? null,
    [medicines, selectedMedicineId]
  );

  const handleDownloadReport = () => {
    const csv = generateCsvReport(medicines);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dateStamp = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `meditrack-inventory-${dateStamp}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleFindPharmacy = (medicineName: string) => {
    setPharmacyQuery(medicineName);
    setActiveTab('pharmacies');
  };

  const handleOpenAddModal = () => {
    setEditingMedicine(null);
    setFormModalOpen(true);
  };

  const handleOpenEditModal = (med: Medicine) => {
    setEditingMedicine(med);
    setFormModalOpen(true);
  };

  const handleSaveForm = async (
    input: Parameters<typeof addMedicine>[0],
    editingId?: string
  ) => {
    if (editingId) {
      await updateMedicine(editingId, input);
    } else {
      await addMedicine(input);
    }
  };

  const mobileTabs: Array<{ id: NavTab; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'dashboard', label: 'Home', icon: LayoutDashboard },
    { id: 'scan', label: 'Scan', icon: ScanLine },
    { id: 'inventory', label: 'Medicines', icon: Package },
    { id: 'alerts', label: 'Alerts', icon: BellRing },
    { id: 'pharmacies', label: 'Pharmacy', icon: MapPin },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        alertCount={alertCount}
        user={user}
        onSignIn={() => void handleSignIn()}
        onSignOut={() => void handleSignOut()}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col min-h-screen">
        <TopBar
          activeTab={activeTab}
          medicines={medicines}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onSelectMedicine={(med) => setSelectedMedicineId(med.id)}
          onQuickAdd={handleOpenAddModal}
          onViewInventory={() => setActiveTab('inventory')}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-20 lg:pb-8 max-w-7xl w-full mx-auto">
          {loadingData ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-28 rounded-2xl bg-white border border-slate-200 animate-pulse"
                />
              ))}
            </div>
          ) : (
            <>
              {activeTab === 'dashboard' && (
                <DashboardView
                  medicines={medicines}
                  onNavigate={setActiveTab}
                  onSelectMedicine={(med) => setSelectedMedicineId(med.id)}
                  onDownloadReport={handleDownloadReport}
                  onOpenAddModal={handleOpenAddModal}
                  onFindPharmacy={handleFindPharmacy}
                />
              )}

              {activeTab === 'scan' && (
                <ScannerView
                  familyMembers={familyMembers}
                  storageLocations={preferences.storageLocations}
                  defaultLowStockThreshold={preferences.defaultLowStockThreshold}
                  onSaveMedicine={async (input) => {
                    await addMedicine(input);
                  }}
                  onSavedNavigate={() => setActiveTab('inventory')}
                />
              )}

              {activeTab === 'inventory' && (
                <InventoryView
                  medicines={medicines}
                  familyMembers={familyMembers}
                  storageLocations={preferences.storageLocations}
                  onSelectMedicine={(med) => setSelectedMedicineId(med.id)}
                  onEditMedicine={handleOpenEditModal}
                  onDeleteMedicine={deleteMedicine}
                  onAdjustQuantity={adjustQuantity}
                  onOpenAddModal={handleOpenAddModal}
                />
              )}

              {activeTab === 'alerts' && (
                <AlertsView
                  medicines={medicines}
                  reminderDays={preferences.reminderDays}
                  onAcknowledge={acknowledgeAlert}
                  onEditMedicine={handleOpenEditModal}
                  onFindPharmacy={handleFindPharmacy}
                  onDownloadReport={handleDownloadReport}
                />
              )}

              {activeTab === 'pharmacies' && (
                <PharmaciesView initialMedicineSearch={pharmacyQuery} />
              )}

              {activeTab === 'settings' && (
                <SettingsView
                  user={user}
                  authError={authError}
                  medicines={medicines}
                  familyMembers={familyMembers}
                  preferences={preferences}
                  onSignIn={handleSignIn}
                  onSignOut={handleSignOut}
                  onAddFamilyMember={addFamilyMember}
                  onDeleteFamilyMember={deleteFamilyMember}
                  onUpdateAlertPreferences={updateAlertPreferences}
                  onUpdateStorageLocations={updateStorageLocations}
                  onDownloadReport={handleDownloadReport}
                  onResetSampleData={resetSampleData}
                />
              )}
            </>
          )}
        </main>

        {/* Compact Mobile Bottom Navigation Bar */}
        <nav
          aria-label="Mobile quick navigation"
          className="lg:hidden fixed bottom-0 left-0 right-0 h-14 bg-white border-t border-slate-200 grid grid-cols-5 z-30"
        >
          {mobileTabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
                  active ? 'text-teal-700' : 'text-slate-500'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <MedicineDetailModal
        medicine={selectedMedicine}
        onClose={() => setSelectedMedicineId(null)}
        onEdit={handleOpenEditModal}
        onDelete={deleteMedicine}
        onAdjustQuantity={adjustQuantity}
        onFindPharmacy={handleFindPharmacy}
      />

      <MedicineFormModal
        open={formModalOpen}
        editingMedicine={editingMedicine}
        familyMembers={familyMembers}
        storageLocations={preferences.storageLocations}
        defaultLowStockThreshold={preferences.defaultLowStockThreshold}
        onClose={() => {
          setFormModalOpen(false);
          setEditingMedicine(null);
        }}
        onSave={handleSaveForm}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MediTrackShell />
    </ErrorBoundary>
  );
}
