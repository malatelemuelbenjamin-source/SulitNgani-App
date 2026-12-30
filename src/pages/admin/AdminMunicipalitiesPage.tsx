import { useState } from 'react';
import { MapPin, PencilLine, Plus, Power } from 'lucide-react';
import { AdminShell } from '@/src/components/layout/AdminShell';
import { Card, CardDescription, CardTitle } from '@/src/components/ui/Card';
import { Button } from '@/src/components/ui/Button';
import { Modal } from '@/src/components/ui/Modal';
import { Input, Select } from '@/src/components/ui/FormControls';
import { useAuth } from '@/src/contexts/AuthContext';
import { useToast } from '@/src/contexts/ToastContext';
import { useLocalDb } from '@/src/hooks/useLocalDb';
import { useAdminStore } from '@/src/hooks/useAdminStore';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import {
  adminAddMunicipality,
  adminAddProvince,
  adminUpdateMunicipality,
} from '@/src/services/adminStore';
import type { MunicipalityRecord } from '@/src/types/database';

export function AdminMunicipalitiesPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const db = useLocalDb();
  const adminStore = useAdminStore();

  const [addProvOpen, setAddProvOpen] = useState(false);
  const [provName, setProvName] = useState('');
  const [addMuniOpen, setAddMuniOpen] = useState(false);
  const [muniName, setMuniName] = useState('');
  const [muniProvinceId, setMuniProvinceId] = useState(() => adminStore.provinces[0]?.id || '');
  const [editingMuni, setEditingMuni] = useState<MunicipalityRecord | null>(null);
  const [editName, setEditName] = useState('');

  useDocumentMeta({
    title: 'Municipalities | SulitNgani Super Admin',
    description: 'Manage provinces and service municipalities across the Philippines.',
    noIndex: true,
  });

  const handleAddProvince = () => {
    if (!user) return;
    try {
      adminAddProvince(user.id, provName);
      showToast({ type: 'success', title: 'Province added', description: `${provName.trim()} is now available.` });
      setProvName('');
      setAddProvOpen(false);
    } catch (err) {
      showToast({ type: 'error', title: 'Could not add province', description: err instanceof Error ? err.message : 'Check input.' });
    }
  };

  const handleAddMunicipality = () => {
    if (!user) return;
    try {
      adminAddMunicipality(user.id, muniProvinceId || adminStore.provinces[0]?.id || '', muniName);
      showToast({ type: 'success', title: 'Municipality added', description: `${muniName.trim()} added successfully.` });
      setMuniName('');
      setAddMuniOpen(false);
    } catch (err) {
      showToast({ type: 'error', title: 'Could not add municipality', description: err instanceof Error ? err.message : 'Check input.' });
    }
  };

  const handleRename = () => {
    if (!user || !editingMuni) return;
    try {
      adminUpdateMunicipality(user.id, editingMuni.id, { name: editName });
      showToast({ type: 'success', title: 'Municipality updated', description: `Renamed to ${editName.trim()}.` });
      setEditingMuni(null);
    } catch (err) {
      showToast({ type: 'error', title: 'Update failed', description: err instanceof Error ? err.message : 'Check name.' });
    }
  };

  const handleToggle = (m: MunicipalityRecord) => {
    if (!user) return;
    try {
      adminUpdateMunicipality(user.id, m.id, { is_active: !m.is_active });
      showToast({
        type: 'success',
        title: m.is_active ? 'Municipality disabled' : 'Municipality enabled',
        description: `${m.name} is now ${m.is_active ? 'disabled' : 'enabled'}.`,
      });
    } catch (err) {
      showToast({ type: 'error', title: 'Toggle failed', description: err instanceof Error ? err.message : 'Error.' });
    }
  };

  return (
    <AdminShell
      breadcrumbs={[
        { label: 'Super Admin', to: '/admin/dashboard' },
        { label: 'Municipalities' },
      ]}
    >
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#E2E8E4] dark:border-[#233830]">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold tracking-tight text-[#14251F] dark:text-[#EDF4F0]">
              Provinces &amp; Municipalities
            </h1>
            <p className="text-sm text-[#64748B] dark:text-[#94ABA0]">
              Manage supported launch locations starting with Marinduque and expand nationwide as new provinces launch.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" leftIcon={<Plus className="w-4 h-4" />} onClick={() => setAddProvOpen(true)}>
              Add Province
            </Button>
            <Button
              variant="primary"
              size="sm"
              leftIcon={<Plus className="w-4 h-4" />}
              onClick={() => {
                setMuniProvinceId(adminStore.provinces[0]?.id || '');
                setAddMuniOpen(true);
              }}
            >
              Add Municipality
            </Button>
          </div>
        </div>

        {adminStore.provinces.map((prov) => {
          const provMunis = adminStore.municipalities.filter((m) => m.province_id === prov.id);
          return (
            <div key={prov.id} className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-[#14251F] dark:text-[#EDF4F0]">
                  {prov.name} <span className="text-sm font-normal text-[#64748B] dark:text-[#94ABA0]">· {prov.country}</span>
                </h2>
                <span className="text-xs text-[#64748B] dark:text-[#94ABA0] tabular-nums">
                  {provMunis.length} municipalit{provMunis.length === 1 ? 'y' : 'ies'}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {provMunis.map((m) => {
                  const bizCount = db.businesses.filter(
                    (b) => b.municipality.toLowerCase() === m.name.toLowerCase()
                  ).length;
                  const activeCount = db.businesses.filter(
                    (b) => b.municipality.toLowerCase() === m.name.toLowerCase() && b.status === 'active'
                  ).length;
                  return (
                    <Card key={m.id} className={`p-5 space-y-4 ${!m.is_active ? 'opacity-70' : ''}`}>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-9 h-9 rounded-[10px] bg-[#D1FAE5]/70 dark:bg-[#1A3B2E] text-[#087F5B] dark:text-[#34D399] flex items-center justify-center shrink-0">
                            <MapPin className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <CardTitle className="truncate">{m.name}</CardTitle>
                            <CardDescription>
                              {m.is_active ? 'Active' : 'Disabled'}
                            </CardDescription>
                          </div>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingMuni(m);
                              setEditName(m.name);
                            }}
                            aria-label={`Edit ${m.name}`}
                            className="p-1.5 rounded-[8px] text-[#64748B] hover:text-[#087F5B] hover:bg-[#F1F5F3] dark:hover:bg-[#1A2D26] cursor-pointer"
                          >
                            <PencilLine className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggle(m)}
                            aria-label={m.is_active ? `Disable ${m.name}` : `Enable ${m.name}`}
                            className="p-1.5 rounded-[8px] text-[#64748B] hover:text-[#DC2626] hover:bg-[#F1F5F3] dark:hover:bg-[#1A2D26] cursor-pointer"
                          >
                            <Power className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-3 pt-3 border-t border-[#EEF2EF] dark:border-[#1E312A] text-xs">
                        <div>
                          <p className="text-[#64748B] dark:text-[#94ABA0]">Registered</p>
                          <p className="text-xl font-bold tabular-nums text-[#14251F] dark:text-[#EDF4F0]">
                            {bizCount}
                          </p>
                        </div>
                        <div>
                          <p className="text-[#64748B] dark:text-[#94ABA0]">Active</p>
                          <p className="text-xl font-bold tabular-nums text-[#087F5B] dark:text-[#34D399]">
                            {activeCount}
                          </p>
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      <Modal open={addProvOpen} onClose={() => setAddProvOpen(false)} title="Add Province" maxWidth="sm">
        <div className="space-y-4">
          <Input label="Province Name" required placeholder="e.g., Oriental Mindoro" value={provName} onChange={(e) => setProvName(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setAddProvOpen(false)}>Cancel</Button>
            <Button variant="primary" size="sm" onClick={handleAddProvince}>Add Province</Button>
          </div>
        </div>
      </Modal>

      <Modal open={addMuniOpen} onClose={() => setAddMuniOpen(false)} title="Add Municipality" maxWidth="sm">
        <div className="space-y-4">
          <Select
            label="Province"
            value={muniProvinceId}
            onChange={(e) => setMuniProvinceId(e.target.value)}
            options={adminStore.provinces.map((p) => ({ value: p.id, label: p.name }))}
          />
          <Input label="Municipality / City Name" required placeholder="e.g., Calapan City" value={muniName} onChange={(e) => setMuniName(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setAddMuniOpen(false)}>Cancel</Button>
            <Button variant="primary" size="sm" onClick={handleAddMunicipality}>Add Municipality</Button>
          </div>
        </div>
      </Modal>

      <Modal open={Boolean(editingMuni)} onClose={() => setEditingMuni(null)} title="Edit Municipality Name" maxWidth="sm">
        <div className="space-y-4">
          <Input label="Municipality Name" required value={editName} onChange={(e) => setEditName(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setEditingMuni(null)}>Cancel</Button>
            <Button variant="primary" size="sm" onClick={handleRename}>Save Name</Button>
          </div>
        </div>
      </Modal>
    </AdminShell>
  );
}
