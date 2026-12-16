'use client';

import { CircleDot, ClipboardList, Gauge, Pencil, Plus, ShieldCheck, Store, Trash2, Wrench, type LucideIcon } from 'lucide-react';
import Image from 'next/image';
import { ChangeEvent, FormEvent, useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { useDialog } from '@/components/ui/Dialog';
import { EmptyState, ErrorText, LoadingRows } from '@/components/ui/States';
import { ApiError } from '@/lib/api';
import {
  createMaintenance,
  deleteMaintenance,
  getMaintenancesByVehicle,
  updateMaintenance,
  uploadMaintenancePhotos,
} from '@/lib/maintenances';
import type {
  CreateMaintenanceInput,
  Maintenance,
  MaintenanceType,
} from '@/types/maintenance';
import { MAINTENANCE_TYPE_LABELS } from '@/types/maintenance';

const TYPE_OPTIONS: MaintenanceType[] = [
  'preventivo',
  'reparacion',
  'llantas',
  'otro',
];

function formatDate(value: string): string {
  return new Date(value).toLocaleDateString('es-CR', { timeZone: 'UTC' });
}

function formatCRC(value: number): string {
  return `${value < 0 ? '−' : ''}₡${Math.abs(value).toLocaleString('es-CR')}`;
}

// Un ícono por tipo para reconocer la bitácora de un vistazo; el texto del
// tipo siempre acompaña al ícono.
const TYPE_ICONS: Record<MaintenanceType, LucideIcon> = {
  preventivo: ShieldCheck,
  reparacion: Wrench,
  llantas: CircleDot,
  otro: ClipboardList,
};

interface MaintenanceEditorProps {
  vehicleId: string;
  initialValues?: Maintenance;
  onSaved: (maintenance: Maintenance) => void;
  onClose: () => void;
}

function MaintenanceEditor({
  vehicleId,
  initialValues,
  onSaved,
  onClose,
}: MaintenanceEditorProps) {
  const [id, setId] = useState(initialValues?._id ?? null);
  const [photos, setPhotos] = useState<string[]>(initialValues?.photos ?? []);

  const [date, setDate] = useState(
    initialValues?.date.slice(0, 10) ?? new Date().toISOString().slice(0, 10),
  );
  const [type, setType] = useState<MaintenanceType>(
    initialValues?.type ?? 'preventivo',
  );
  const [description, setDescription] = useState(
    initialValues?.description ?? '',
  );
  const [cost, setCost] = useState(initialValues?.cost?.toString() ?? '');
  const [provider, setProvider] = useState(initialValues?.provider ?? '');
  const [mileageAtService, setMileageAtService] = useState(
    initialValues?.mileageAtService?.toString() ?? '',
  );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [photoUploading, setPhotoUploading] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const fields: CreateMaintenanceInput = {
        vehicleId,
        date,
        type,
        description,
        cost: Number(cost),
        provider,
        mileageAtService: Number(mileageAtService),
      };
      const result = id
        ? await updateMaintenance(id, fields)
        : await createMaintenance(fields);
      setId(result._id);
      setPhotos(result.photos);
      onSaved(result);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'No se pudo guardar el mantenimiento',
      );
    } finally {
      setSaving(false);
    }
  }

  async function handlePhotosChange(event: ChangeEvent<HTMLInputElement>) {
    const files = event.target.files;
    if (!files || files.length === 0 || !id) return;
    setPhotoError(null);
    setPhotoUploading(true);
    try {
      const result = await uploadMaintenancePhotos(id, files);
      setPhotos(result.photos);
      onSaved(result);
    } catch (err) {
      setPhotoError(
        err instanceof ApiError ? err.message : 'No se pudieron subir las fotos',
      );
    } finally {
      setPhotoUploading(false);
      event.target.value = '';
    }
  }

  return (
    <div className="rounded-token-lg border border-line bg-surface-sunken p-4 sm:p-5">
      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block text-sm font-medium text-ink-secondary">
            Fecha
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="input mt-1"
            />
          </label>
          <label className="block text-sm font-medium text-ink-secondary">
            Tipo
            <select
              value={type}
              onChange={(e) => setType(e.target.value as MaintenanceType)}
              className="input mt-1"
            >
              {TYPE_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {MAINTENANCE_TYPE_LABELS[option]}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-medium text-ink-secondary sm:col-span-2">
            Descripción
            <input
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="input mt-1"
            />
          </label>
          <label className="block text-sm font-medium text-ink-secondary">
            Costo (CRC)
            <input
              type="number"
              min={0}
              required
              value={cost}
              onChange={(e) => setCost(e.target.value)}
              className="input mt-1"
            />
          </label>
          <label className="block text-sm font-medium text-ink-secondary">
            Taller / proveedor
            <input
              required
              value={provider}
              onChange={(e) => setProvider(e.target.value)}
              className="input mt-1"
            />
          </label>
          <label className="block text-sm font-medium text-ink-secondary">
            Kilometraje al momento del servicio
            <input
              type="number"
              min={0}
              required
              value={mileageAtService}
              onChange={(e) => setMileageAtService(e.target.value)}
              className="input mt-1"
            />
          </label>
        </div>

        {error && <ErrorText>{error}</ErrorText>}

        <div className="flex flex-wrap gap-2 pt-1">
          <Button type="submit" disabled={saving}>
            {saving ? 'Guardando…' : id ? 'Guardar cambios' : 'Crear mantenimiento'}
          </Button>
          <Button variant="secondary" onClick={onClose}>
            {id ? 'Cerrar' : 'Cancelar'}
          </Button>
        </div>
      </form>

      {id && (
        <div className="mt-4 border-t border-line pt-4">
          <p className="mb-2 text-sm font-medium text-ink-secondary">
            Fotos (facturas / evidencia)
          </p>
          {photos.length > 0 && (
            <div className="mb-3 flex flex-wrap gap-3">
              {photos.map((url) => (
                <a key={url} href={url} target="_blank" rel="noopener noreferrer">
                  <Image
                    src={url}
                    alt="Evidencia de mantenimiento"
                    width={96}
                    height={96}
                    className="h-24 w-24 rounded-token-md border border-line object-cover transition-opacity hover:opacity-90"
                  />
                </a>
              ))}
            </div>
          )}
          <input
            type="file"
            accept="image/*"
            multiple
            onChange={handlePhotosChange}
            disabled={photoUploading}
            className="file-input"
          />
          {photoUploading && (
            <p className="mt-1 text-sm text-ink-muted">Subiendo…</p>
          )}
          {photoError && <ErrorText>{photoError}</ErrorText>}
        </div>
      )}
    </div>
  );
}

export function MaintenanceSection({ vehicleId }: { vehicleId: string }) {
  const { confirm, notify } = useDialog();
  const [maintenances, setMaintenances] = useState<Maintenance[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showNewForm, setShowNewForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  useEffect(() => {
    let ignore = false;

    getMaintenancesByVehicle(vehicleId)
      .then((data) => {
        if (!ignore) setMaintenances(data);
      })
      .catch((err) => {
        if (!ignore) {
          setError(
            err instanceof ApiError
              ? err.message
              : 'No se pudo cargar el historial de mantenimientos',
          );
        }
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });

    return () => {
      ignore = true;
    };
  }, [vehicleId]);

  function handleSaved(maintenance: Maintenance) {
    setMaintenances((prev) => {
      const exists = prev.some((m) => m._id === maintenance._id);
      const next = exists
        ? prev.map((m) => (m._id === maintenance._id ? maintenance : m))
        : [maintenance, ...prev];
      return [...next].sort(
        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
      );
    });
  }

  async function handleDelete(id: string) {
    const item = maintenances.find((m) => m._id === id);
    const ok = await confirm({
      title: '¿Eliminar este mantenimiento?',
      description: item ? `${item.description} · ${formatDate(item.date)}. Esta acción no se puede deshacer.` : 'Esta acción no se puede deshacer.',
      confirmLabel: 'Eliminar mantenimiento',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await deleteMaintenance(id);
      setMaintenances((prev) => prev.filter((m) => m._id !== id));
      if (editingId === id) setEditingId(null);
    } catch (err) {
      await notify({
        title: 'No se pudo eliminar el mantenimiento',
        description: err instanceof ApiError ? err.message : 'Revise la conexión e inténtelo de nuevo.',
        tone: 'error',
      });
    }
  }

  const total = maintenances.reduce((sum, m) => sum + m.cost, 0);
  const iconBtn = 'inline-flex h-8 w-8 items-center justify-center rounded-token-md text-ink-secondary transition-colors hover:bg-surface-hover hover:text-ink';

  return (
    <section className="mt-6 rounded-token-lg border border-line bg-surface p-5 shadow-token-sm">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-ink">Mantenimientos</h2>
          {maintenances.length > 0 && (
            <p className="text-[13px] text-ink-muted tabular">
              {maintenances.length} {maintenances.length === 1 ? 'servicio' : 'servicios'} · {formatCRC(total)} en total
            </p>
          )}
        </div>
        {!showNewForm && (
          <Button size="sm" onClick={() => setShowNewForm(true)} icon={<Plus aria-hidden className="h-4 w-4" />}>
            Nuevo mantenimiento
          </Button>
        )}
      </div>

      {loading && <LoadingRows rows={2} />}
      {error && <ErrorText>{error}</ErrorText>}

      {showNewForm && (
        <div className="mb-4">
          <MaintenanceEditor
            vehicleId={vehicleId}
            onSaved={handleSaved}
            onClose={() => setShowNewForm(false)}
          />
        </div>
      )}

      {!loading && !error && maintenances.length === 0 && !showNewForm && (
        <EmptyState
          icon={<Wrench aria-hidden className="h-6 w-6" />}
          title="Sin mantenimientos registrados"
          description="Registre cada servicio o reparación para llevar el costo real de este carro."
        />
      )}

      {maintenances.length > 0 && (
        // Bitácora: una línea vertical une los servicios, del más reciente al más antiguo.
        <ol className={`relative space-y-3 ${maintenances.length > 1 ? 'before:absolute before:bottom-4 before:left-[19px] before:top-4 before:w-px before:bg-line' : ''}`}>
          {maintenances.map((maintenance) => {
            if (editingId === maintenance._id) {
              return (
                <li key={maintenance._id} className="relative">
                  <MaintenanceEditor
                    vehicleId={vehicleId}
                    initialValues={maintenance}
                    onSaved={handleSaved}
                    onClose={() => setEditingId(null)}
                  />
                </li>
              );
            }
            const Icon = TYPE_ICONS[maintenance.type] ?? ClipboardList;
            return (
              <li key={maintenance._id} className="relative flex gap-3">
                <span aria-hidden className="relative z-[1] flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink-secondary">
                  <Icon className="h-[18px] w-[18px]" />
                </span>
                <div className="min-w-0 flex-1 rounded-token-lg border border-line px-4 py-3 transition-colors hover:border-line-strong">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[12px] font-medium uppercase tracking-[0.08em] text-ink-muted tabular">
                        {MAINTENANCE_TYPE_LABELS[maintenance.type]} · {formatDate(maintenance.date)}
                      </p>
                      <p className="mt-0.5 font-medium text-ink">{maintenance.description}</p>
                    </div>
                    <p className="shrink-0 font-display text-lg font-semibold text-ink tabular">{formatCRC(maintenance.cost)}</p>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-ink-secondary">
                      <span className="inline-flex items-center gap-1.5">
                        <Store aria-hidden className="h-3.5 w-3.5 text-ink-muted" />
                        {maintenance.provider}
                      </span>
                      <span className="inline-flex items-center gap-1.5 tabular">
                        <Gauge aria-hidden className="h-3.5 w-3.5 text-ink-muted" />
                        {maintenance.mileageAtService.toLocaleString('es-CR')} km
                      </span>
                      {maintenance.photos.length > 0 && (
                        <span className="text-ink-muted">
                          {maintenance.photos.length} {maintenance.photos.length === 1 ? 'foto' : 'fotos'}
                        </span>
                      )}
                    </div>
                    <div className="-mr-2 flex gap-0.5">
                      <button type="button" onClick={() => setEditingId(maintenance._id)} className={iconBtn} aria-label={`Editar ${maintenance.description}`} title="Editar">
                        <Pencil aria-hidden className="h-4 w-4" />
                      </button>
                      <button type="button" onClick={() => handleDelete(maintenance._id)} className={`${iconBtn} hover:bg-overdue-subtle hover:text-overdue`} aria-label={`Eliminar ${maintenance.description}`} title="Eliminar">
                        <Trash2 aria-hidden className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
