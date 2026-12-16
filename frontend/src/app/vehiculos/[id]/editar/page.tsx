'use client';

import { BackLink } from '@/components/ui/BackLink';
import { UserMinus } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ChangeEvent, useEffect, useState } from 'react';
import { AuthGuard } from '@/components/AuthGuard';
import { MaintenanceSection } from '@/components/MaintenanceSection';
import { VehicleForm } from '@/components/VehicleForm';
import { Button } from '@/components/ui/Button';
import { PhotoGrid } from '@/components/ui/PhotoGrid';
import { ErrorText, LoadingRows } from '@/components/ui/States';
import { ApiError } from '@/lib/api';
import { createAssignment, unassignVehicle } from '@/lib/assignments';
import { getDrivers } from '@/lib/drivers';
import {
  deleteVehiclePhoto,
  getVehicle,
  getVehicles,
  updateVehicle,
  uploadVehiclePhotos,
} from '@/lib/vehicles';
import type { Driver } from '@/types/driver';
import type { PopulatedDriverRef, Vehicle } from '@/types/vehicle';

function EditVehicleContent() {
  const params = useParams<{ id: string }>();
  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [photoUploading, setPhotoUploading] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [removingPhoto, setRemovingPhoto] = useState<string | null>(null);

  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [otherVehicles, setOtherVehicles] = useState<Vehicle[]>([]);
  const [selectedDriverId, setSelectedDriverId] = useState('');
  const [assigning, setAssigning] = useState(false);
  const [assignError, setAssignError] = useState<string | null>(null);

  useEffect(() => {
    let ignore = false;

    getVehicle(params.id)
      .then((data) => {
        if (!ignore) setVehicle(data);
      })
      .catch((err) => {
        if (!ignore) {
          setError(
            err instanceof ApiError
              ? err.message
              : 'No se pudo cargar el vehículo',
          );
        }
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });

    return () => {
      ignore = true;
    };
  }, [params.id]);

  useEffect(() => {
    let ignore = false;
    getDrivers()
      .then((data) => {
        if (!ignore) setDrivers(data);
      })
      .catch(() => {
        // La lista de conductores es auxiliar; si falla, el selector queda vacío.
      });
    return () => {
      ignore = true;
    };
  }, []);

  useEffect(() => {
    let ignore = false;
    getVehicles()
      .then((data) => {
        if (!ignore) setOtherVehicles(data.filter((v) => v._id !== params.id));
      })
      .catch(() => {
        // Se usa solo para filtrar conductores ya asignados; si falla, no se filtra.
      });
    return () => {
      ignore = true;
    };
  }, [params.id]);

  // Las fotos se suben apenas se eligen. Antes quedaban "pendientes" hasta
  // pulsar un botón aparte, y como "Guardar cambios" del formulario recarga
  // la página, era fácil perderlas sin que nada lo avisara.
  async function handlePhotosChange(event: ChangeEvent<HTMLInputElement>) {
    const files = event.target.files;
    if (!files || files.length === 0) return;
    const selected = Array.from(files);
    event.target.value = '';
    setPhotoError(null);
    setPhotoUploading(true);
    try {
      const updated = await uploadVehiclePhotos(params.id, selected);
      setVehicle(updated);
    } catch (err) {
      setPhotoError(
        err instanceof ApiError ? err.message : 'No se pudo subir la foto',
      );
    } finally {
      setPhotoUploading(false);
    }
  }

  async function handleRemovePhoto(url: string) {
    setPhotoError(null);
    setRemovingPhoto(url);
    try {
      const updated = await deleteVehiclePhoto(params.id, url);
      setVehicle(updated);
    } catch (err) {
      setPhotoError(
        err instanceof ApiError ? err.message : 'No se pudo eliminar la foto',
      );
    } finally {
      setRemovingPhoto(null);
    }
  }

  async function handleAssign() {
    if (!selectedDriverId) return;
    setAssignError(null);
    setAssigning(true);
    try {
      await createAssignment({
        vehicleId: params.id,
        driverId: selectedDriverId,
      });
      const [updated, updatedVehicles] = await Promise.all([
        getVehicle(params.id),
        getVehicles(),
      ]);
      setVehicle(updated);
      setOtherVehicles(updatedVehicles.filter((v) => v._id !== params.id));
      setSelectedDriverId('');
    } catch (err) {
      setAssignError(
        err instanceof ApiError ? err.message : 'No se pudo asignar el conductor',
      );
    } finally {
      setAssigning(false);
    }
  }

  async function handleUnassign() {
    setAssignError(null);
    setAssigning(true);
    try {
      await unassignVehicle(params.id);
      const [updated, updatedVehicles] = await Promise.all([
        getVehicle(params.id),
        getVehicles(),
      ]);
      setVehicle(updated);
      setOtherVehicles(updatedVehicles.filter((v) => v._id !== params.id));
    } catch (err) {
      setAssignError(
        err instanceof ApiError ? err.message : 'No se pudo quitar la asignación',
      );
    } finally {
      setAssigning(false);
    }
  }

  const assignedDriverIds = new Set(
    otherVehicles
      .map((v) =>
        typeof v.currentDriverId === 'string'
          ? v.currentDriverId
          : v.currentDriverId?._id,
      )
      .filter((id): id is string => Boolean(id)),
  );
  const availableDrivers = drivers.filter((d) => !assignedDriverIds.has(d._id));

  const currentDriver: PopulatedDriverRef | null =
    vehicle && typeof vehicle.currentDriverId === 'object'
      ? vehicle.currentDriverId
      : null;

  return (
    <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:px-10 lg:py-10">
      <BackLink href={'/vehiculos'}>Flota</BackLink>
      <h1 className="mb-6 font-display text-[2rem] font-bold leading-none tracking-tight text-ink sm:text-[2.5rem]">
        Editar vehículo
      </h1>
      {loading && <LoadingRows rows={4} />}
      {error && <ErrorText>{error}</ErrorText>}
      {vehicle && (
        <>
          <VehicleForm
            initialValues={vehicle}
            submitLabel="Guardar cambios"
            onSubmit={(data) => updateVehicle(params.id, data)}
          />

          <section className="mt-6 rounded-token-lg border border-line bg-surface p-5 shadow-token-sm">
            <div className="mb-4">
              <h2 className="font-display text-lg font-semibold text-ink">Fotos del vehículo</h2>
              <p className="mt-0.5 text-[13px] text-ink-muted">La primera foto es la portada en la lista de la flota.</p>
            </div>
            <PhotoGrid
              photos={vehicle.photos}
              alt={`${vehicle.brand} ${vehicle.model}`}
              onAdd={handlePhotosChange}
              onRemove={handleRemovePhoto}
              removing={removingPhoto}
              uploading={photoUploading}
              error={photoError}
            />
          </section>

          <section className="mt-6 rounded-token-lg border border-line bg-surface p-5 shadow-token-sm">
            <div className="mb-4">
              <h2 className="font-display text-lg font-semibold text-ink">Conductor asignado</h2>
            </div>
            <div className="mb-4 flex items-center gap-3 rounded-token-md bg-surface-sunken p-3">
              {currentDriver ? (
                <>
                  <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-asphalt text-[13px] font-semibold text-white">
                    {currentDriver.fullName.split(' ').slice(0, 2).map((w) => w[0]).join('').toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-ink">{currentDriver.fullName}</p>
                    <p className="text-[13px] text-ink-muted tabular">{currentDriver.phone}</p>
                  </div>
                  <Button variant="secondary" size="sm" onClick={handleUnassign} disabled={assigning} icon={<UserMinus aria-hidden className="h-4 w-4" />}>
                    {assigning ? 'Quitando…' : 'Quitar'}
                  </Button>
                </>
              ) : (
                <p className="text-sm text-ink-muted">Este vehículo no tiene conductor asignado.</p>
              )}
            </div>
            {availableDrivers.length > 0 ? (
              <div className="flex flex-col gap-2 sm:flex-row">
                <label htmlFor="assign-driver" className="sr-only">Conductor para asignar</label>
                <select
                  id="assign-driver"
                  value={selectedDriverId}
                  onChange={(e) => setSelectedDriverId(e.target.value)}
                  className="input sm:max-w-xs"
                >
                  <option value="">Seleccione un conductor…</option>
                  {availableDrivers.map((driver) => (
                    <option key={driver._id} value={driver._id}>
                      {driver.fullName}
                    </option>
                  ))}
                </select>
                <Button onClick={handleAssign} disabled={!selectedDriverId || assigning}>
                  {assigning ? 'Asignando…' : currentDriver ? 'Reasignar' : 'Asignar'}
                </Button>
              </div>
            ) : (
              <p className="text-sm text-ink-muted">
                No hay conductores libres.{' '}
                <Link href="/conductores/nuevo" className="font-medium text-plate hover:underline">
                  Registrar un conductor
                </Link>
              </p>
            )}
            {assignError && <div className="mt-2"><ErrorText>{assignError}</ErrorText></div>}
          </section>

          <MaintenanceSection vehicleId={params.id} />
        </>
      )}
    </main>
  );
}

export default function EditVehiclePage() {
  return (
    <AuthGuard>
      <EditVehicleContent />
    </AuthGuard>
  );
}
