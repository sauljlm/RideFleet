'use client';

import { BackLink } from '@/components/ui/BackLink';
import { Unlink } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ChangeEvent, useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { PhotoGrid } from '@/components/ui/PhotoGrid';
import { Plate } from '@/components/ui/Plate';
import { ErrorText, LoadingRows } from '@/components/ui/States';
import { AuthGuard } from '@/components/AuthGuard';
import { DriverForm } from '@/components/DriverForm';
import { PaymentSection } from '@/components/PaymentSection';
import {
  createAssignment,
  getAssignmentsByDriver,
  unassignDriver,
} from '@/lib/assignments';
import { ApiError } from '@/lib/api';
import {
  deleteDriverPhoto,
  getDriver,
  updateDriver,
  uploadDriverContractPhotos,
  uploadDriverPhoto,
} from '@/lib/drivers';
import { getVehicles } from '@/lib/vehicles';
import type { Assignment, PopulatedVehicleRef } from '@/types/assignment';
import type { Driver } from '@/types/driver';
import type { Vehicle } from '@/types/vehicle';

function formatDate(value: string): string {
  return new Date(value).toLocaleDateString('es-CR', { timeZone: 'UTC' });
}

function EditDriverContent() {
  const params = useParams<{ id: string }>();
  const [driver, setDriver] = useState<Driver | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [assignmentsLoading, setAssignmentsLoading] = useState(true);

  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [selectedVehicleId, setSelectedVehicleId] = useState('');
  const [assigning, setAssigning] = useState(false);
  const [assignError, setAssignError] = useState<string | null>(null);

  const [photoUploading, setPhotoUploading] = useState(false);
  const [photoRemoving, setPhotoRemoving] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);

  const [contractUploading, setContractUploading] = useState(false);
  const [contractError, setContractError] = useState<string | null>(null);

  useEffect(() => {
    let ignore = false;

    getDriver(params.id)
      .then((data) => {
        if (!ignore) setDriver(data);
      })
      .catch((err) => {
        if (!ignore) {
          setError(
            err instanceof ApiError
              ? err.message
              : 'No se pudo cargar el conductor',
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

    getAssignmentsByDriver(params.id)
      .then((data) => {
        if (!ignore) setAssignments(data);
      })
      .catch(() => {
        // El historial es informativo; si falla, simplemente se omite.
      })
      .finally(() => {
        if (!ignore) setAssignmentsLoading(false);
      });

    return () => {
      ignore = true;
    };
  }, [params.id]);

  useEffect(() => {
    let ignore = false;
    getVehicles()
      .then((data) => {
        if (!ignore) setVehicles(data);
      })
      .catch(() => {
        // La lista de vehículos es auxiliar; si falla, el selector queda vacío.
      });
    return () => {
      ignore = true;
    };
  }, []);

  async function handleAssignVehicle() {
    if (!selectedVehicleId) return;
    setAssignError(null);
    setAssigning(true);
    try {
      await createAssignment({
        vehicleId: selectedVehicleId,
        driverId: params.id,
      });
      const [updatedAssignments, updatedVehicles] = await Promise.all([
        getAssignmentsByDriver(params.id),
        getVehicles(),
      ]);
      setAssignments(updatedAssignments);
      setVehicles(updatedVehicles);
      setSelectedVehicleId('');
    } catch (err) {
      setAssignError(
        err instanceof ApiError ? err.message : 'No se pudo asignar el vehículo',
      );
    } finally {
      setAssigning(false);
    }
  }

  async function handleUnassignVehicle() {
    setAssignError(null);
    setAssigning(true);
    try {
      await unassignDriver(params.id);
      const [updatedAssignments, updatedVehicles] = await Promise.all([
        getAssignmentsByDriver(params.id),
        getVehicles(),
      ]);
      setAssignments(updatedAssignments);
      setVehicles(updatedVehicles);
    } catch (err) {
      setAssignError(
        err instanceof ApiError ? err.message : 'No se pudo quitar la asignación',
      );
    } finally {
      setAssigning(false);
    }
  }

  // La foto se sube apenas se elige. Antes quedaba "pendiente" hasta pulsar
  // un botón aparte, y como "Guardar cambios" del formulario redirige a esta
  // misma página, la foto elegida se perdía sin subirse y sin aviso.
  async function handlePhotoChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    event.target.value = '';
    setPhotoError(null);
    setPhotoUploading(true);
    try {
      const updated = await uploadDriverPhoto(params.id, file);
      setDriver(updated);
    } catch (err) {
      setPhotoError(
        err instanceof ApiError ? err.message : 'No se pudo subir la foto',
      );
    } finally {
      setPhotoUploading(false);
    }
  }

  async function handleRemovePhoto() {
    setPhotoError(null);
    setPhotoRemoving(true);
    try {
      const updated = await deleteDriverPhoto(params.id);
      setDriver(updated);
    } catch (err) {
      setPhotoError(
        err instanceof ApiError ? err.message : 'No se pudo eliminar la foto',
      );
    } finally {
      setPhotoRemoving(false);
    }
  }

  async function handleContractChange(event: ChangeEvent<HTMLInputElement>) {
    const files = event.target.files;
    if (!files || files.length === 0) return;
    const selected = Array.from(files);
    event.target.value = '';
    setContractError(null);
    setContractUploading(true);
    try {
      const updated = await uploadDriverContractPhotos(params.id, selected);
      setDriver(updated);
    } catch (err) {
      setContractError(
        err instanceof ApiError
          ? err.message
          : 'No se pudo subir el contrato',
      );
    } finally {
      setContractUploading(false);
    }
  }

  const activeAssignment = assignments.find((a) => !a.endDate) ?? null;
  const currentVehicle: PopulatedVehicleRef | null =
    activeAssignment && typeof activeAssignment.vehicleId === 'object'
      ? activeAssignment.vehicleId
      : null;
  const availableVehicles = vehicles.filter((v) => !v.currentDriverId);

  return (
    <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:px-10 lg:py-10">
      <BackLink href={`/conductores/${params.id}`}>Ficha del conductor</BackLink>
      <h1 className="mb-6 font-display text-[2rem] font-bold leading-none tracking-tight text-ink sm:text-[2.5rem]">
        Editar conductor
      </h1>
      {loading && <LoadingRows rows={4} />}
      {error && <ErrorText>{error}</ErrorText>}

      {driver && (
        <>
          <DriverForm
            initialValues={driver}
            submitLabel="Guardar cambios"
            // Al guardar, a la ficha del conductor: redirigir a esta misma
            // página no navegaba y no había forma de ver que se guardó.
            onSuccessRedirect={() => `/conductores/${params.id}`}
            onSubmit={(data) => updateDriver(params.id, data)}
          />

          <section className="mt-6 rounded-token-lg border border-line bg-surface p-5 shadow-token-sm">
            <div className="mb-4">
              <h2 className="font-display text-lg font-semibold text-ink">Foto del conductor</h2>
              <p className="mt-0.5 text-[13px] text-ink-muted">Se muestra en la lista y en la ficha.</p>
            </div>
            <PhotoGrid
              photos={driver.photo ? [driver.photo] : []}
              alt={driver.fullName}
              multiple={false}
              round
              addLabel={driver.photo ? 'Cambiar foto' : 'Subir foto'}
              onAdd={handlePhotoChange}
              onRemove={() => handleRemovePhoto()}
              removing={photoRemoving ? driver.photo : null}
              uploading={photoUploading}
              error={photoError}
            />
          </section>

          <section className="mt-6 rounded-token-lg border border-line bg-surface p-5 shadow-token-sm">
            <div className="mb-4">
              <h2 className="font-display text-lg font-semibold text-ink">Fotos del contrato</h2>
              <p className="mt-0.5 text-[13px] text-ink-muted">Contrato firmado, cédula y comprobante del depósito.</p>
            </div>
            <PhotoGrid
              photos={driver.contractPhotos}
              alt="Contrato"
              onAdd={handleContractChange}
              uploading={contractUploading}
              error={contractError}
            />
          </section>

          <section className="mt-6 rounded-token-lg border border-line bg-surface p-5 shadow-token-sm">
            <div className="mb-4">
              <h2 className="font-display text-lg font-semibold text-ink">Vehículo asignado</h2>
            </div>
            <div className="mb-4 flex items-center gap-3 rounded-token-md bg-surface-sunken p-3">
              {currentVehicle ? (
                <>
                  <Plate plate={currentVehicle.plate} />
                  <p className="min-w-0 flex-1 truncate font-medium text-ink">
                    {currentVehicle.brand} {currentVehicle.model}
                  </p>
                  <Button variant="secondary" size="sm" onClick={handleUnassignVehicle} disabled={assigning} icon={<Unlink aria-hidden className="h-4 w-4" />}>
                    {assigning ? 'Quitando…' : 'Quitar'}
                  </Button>
                </>
              ) : (
                <p className="text-sm text-ink-muted">Este conductor no tiene vehículo asignado.</p>
              )}
            </div>
            {availableVehicles.length > 0 ? (
              <div className="flex flex-col gap-2 sm:flex-row">
                <label htmlFor="assign-vehicle" className="sr-only">Vehículo para asignar</label>
                <select
                  id="assign-vehicle"
                  value={selectedVehicleId}
                  onChange={(e) => setSelectedVehicleId(e.target.value)}
                  className="input sm:max-w-xs"
                >
                  <option value="">Seleccione un vehículo…</option>
                  {availableVehicles.map((vehicle) => (
                    <option key={vehicle._id} value={vehicle._id}>
                      {vehicle.brand} {vehicle.model} ({vehicle.plate})
                    </option>
                  ))}
                </select>
                <Button onClick={handleAssignVehicle} disabled={!selectedVehicleId || assigning}>
                  {assigning ? 'Asignando…' : currentVehicle ? 'Reasignar' : 'Asignar'}
                </Button>
              </div>
            ) : (
              <p className="text-sm text-ink-muted">
                No hay vehículos libres.{' '}
                <Link href="/vehiculos/nuevo" className="font-medium text-plate hover:underline">
                  Registrar un vehículo
                </Link>
              </p>
            )}
            {assignError && <div className="mt-2"><ErrorText>{assignError}</ErrorText></div>}
          </section>

          <section className="mt-6 rounded-token-lg border border-line bg-surface p-5 shadow-token-sm">
            <div className="mb-4">
              <h2 className="font-display text-lg font-semibold text-ink">Historial de vehículos</h2>
            </div>
            {assignmentsLoading && <LoadingRows rows={2} />}
            {!assignmentsLoading && assignments.length === 0 && (
              <p className="text-sm text-ink-muted">Este conductor no tiene asignaciones registradas.</p>
            )}
            {!assignmentsLoading && assignments.length > 0 && (
              <ul className="divide-y divide-line rounded-token-lg border border-line">
                {assignments.map((assignment) => {
                  const vehicle =
                    typeof assignment.vehicleId === 'string'
                      ? null
                      : (assignment.vehicleId as PopulatedVehicleRef);
                  return (
                    <li key={assignment._id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3 text-sm">
                      <span className="flex min-w-0 items-center gap-3 text-ink">
                        {vehicle ? (
                          <>
                            <Plate plate={vehicle.plate} size="sm" />
                            <span className="truncate">{vehicle.brand} {vehicle.model}</span>
                          </>
                        ) : (
                          <span className="text-ink-muted">Vehículo eliminado</span>
                        )}
                      </span>
                      <span className="text-[13px] text-ink-muted tabular">
                        {formatDate(assignment.startDate)} —{' '}
                        {assignment.endDate ? formatDate(assignment.endDate) : <span className="font-medium text-paid">actual</span>}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <div className="mt-6">
            <PaymentSection driverId={params.id} weeklyAmount={driver.weeklyAmount} />
          </div>
        </>
      )}
    </main>
  );
}

export default function EditDriverPage() {
  return (
    <AuthGuard>
      <EditDriverContent />
    </AuthGuard>
  );
}
