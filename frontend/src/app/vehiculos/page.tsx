'use client';

import { Box, CarFront, Gauge, ImageIcon, Pencil, Plus, Trash2, UserRound } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { AuthGuard } from '@/components/AuthGuard';
import { CarPreview } from '@/components/car3d/CarPreview';
import { useDialog } from '@/components/ui/Dialog';
import { Badge, type Tone } from '@/components/ui/Badge';
import { ButtonLink } from '@/components/ui/Button';
import { PageHeader } from '@/components/ui/PageHeader';
import { Plate } from '@/components/ui/Plate';
import { EmptyState, ErrorText, Skeleton } from '@/components/ui/States';
import { ApiError } from '@/lib/api';
import { formatKm } from '@/lib/format';
import { getDrivers } from '@/lib/drivers';
import { deleteVehicle, getVehicles } from '@/lib/vehicles';
import { VEHICLE_STATUS_LABELS, type Vehicle } from '@/types/vehicle';

function VehiclesPageContent() {
  const { confirm, notify } = useDialog();
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  // La lista de vehículos trae solo el id del conductor asignado: los
  // nombres salen de la lista de conductores.
  const [driverNames, setDriverNames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let ignore = false;

    Promise.all([getVehicles(), getDrivers()])
      .then(([data, drivers]) => {
        if (ignore) return;
        setVehicles(data);
        setDriverNames(Object.fromEntries(drivers.map((d) => [d._id, d.fullName])));
      })
      .catch((err) => {
        if (!ignore) {
          setError(
            err instanceof ApiError ? err.message : 'No se pudo cargar la flota',
          );
        }
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });

    return () => {
      ignore = true;
    };
  }, []);

  async function handleDelete(id: string) {
    const vehicle = vehicles.find((v) => v._id === id);
    const ok = await confirm({
      title: vehicle ? `¿Eliminar el ${vehicle.brand} ${vehicle.model} (${vehicle.plate})?` : '¿Eliminar este vehículo?',
      description: 'Se borran sus datos y fotos. Esta acción no se puede deshacer.',
      confirmLabel: 'Eliminar vehículo',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await deleteVehicle(id);
      setVehicles((prev) => prev.filter((v) => v._id !== id));
    } catch (err) {
      await notify({
        title: 'No se pudo eliminar el vehículo',
        description: err instanceof ApiError ? err.message : 'Revise la conexión e inténtelo de nuevo.',
        tone: 'error',
      });
    }
  }

  const active = vehicles.filter((v) => v.status === 'activo').length;

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-10 lg:py-10">
      <PageHeader
        title="Flota"
        description={!loading && vehicles.length > 0 ? `${vehicles.length} vehículos · ${active} activos` : undefined}
        actions={
          <ButtonLink href="/vehiculos/nuevo" icon={<Plus aria-hidden className="h-4 w-4" />}>
            Nuevo vehículo
          </ButtonLink>
        }
      />

      {loading && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" role="status">
          <span className="sr-only">Cargando…</span>
          {Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-72" />)}
        </div>
      )}
      {error && <ErrorText>{error}</ErrorText>}

      {!loading && !error && vehicles.length === 0 && (
        <EmptyState
          icon={<CarFront aria-hidden className="h-7 w-7" />}
          title="Todavía no hay vehículos registrados"
          description="Agregue el primer carro de la flota para asignarlo a un conductor y llevar sus mantenimientos."
          action={<ButtonLink href="/vehiculos/nuevo">Nuevo vehículo</ButtonLink>}
        />
      )}

      {!loading && vehicles.length > 0 && (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {vehicles.map((vehicle) => (
            <li key={vehicle._id}>
              <VehicleCard vehicle={vehicle} driverNames={driverNames} onDelete={handleDelete} />
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

const STATUS_TONES: Record<Vehicle['status'], Tone> = {
  activo: 'paid',
  en_mantenimiento: 'service',
  inactivo: 'neutral',
  vendido: 'neutral',
};

function VehicleCard({ vehicle, driverNames, onDelete }: { vehicle: Vehicle; driverNames: Record<string, string>; onDelete: (id: string) => void }) {
  const name = `${vehicle.brand} ${vehicle.model}`;
  const ref = vehicle.currentDriverId;
  const driverName = !ref ? null : typeof ref === 'string' ? (driverNames[ref] ?? null) : ref.fullName;
  const photo = vehicle.photos[0];
  // La portada es la ilustración 3D (misma para toda la flota, se compara
  // de un vistazo); si hay foto, queda a un toque.
  const [showPhoto, setShowPhoto] = useState(false);
  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-token-lg border border-line bg-surface shadow-token-sm transition-shadow hover:shadow-token-md">
      <div className="relative aspect-[16/9]">
        {photo && showPhoto ? (
          <Image src={photo} alt={name} fill sizes="(min-width: 1280px) 33vw, (min-width: 640px) 50vw, 100vw" className="object-cover" />
        ) : (
          <CarPreview brand={vehicle.brand} model={vehicle.model} color={vehicle.color} className="h-full w-full" />
        )}
        <span className="absolute left-3 top-3 z-10">
          <Badge tone={STATUS_TONES[vehicle.status]}>{VEHICLE_STATUS_LABELS[vehicle.status]}</Badge>
        </span>
        {photo && (
          <button
            type="button"
            onClick={() => setShowPhoto((v) => !v)}
            className="absolute right-2.5 top-2.5 z-10 inline-flex h-8 w-8 items-center justify-center rounded-full border border-line bg-surface/90 text-ink-secondary shadow-token-sm backdrop-blur hover:text-ink"
            aria-label={showPhoto ? 'Ver ilustración 3D' : 'Ver foto'}
            title={showPhoto ? 'Ver ilustración 3D' : 'Ver foto'}
          >
            {showPhoto ? <Box aria-hidden className="h-4 w-4" /> : <ImageIcon aria-hidden className="h-4 w-4" />}
          </button>
        )}
      </div>
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="truncate font-display text-xl font-semibold leading-tight text-ink">
              <Link href={`/vehiculos/${vehicle._id}/editar`} className="hover:underline">
                {name}
              </Link>
            </h2>
            <p className="text-[13px] text-ink-muted">
              {vehicle.year} · {vehicle.color}
            </p>
          </div>
          <Plate plate={vehicle.plate} />
        </div>
        <dl className="mt-4 mb-4 grid grid-cols-2 gap-3 text-sm">
          <div className="flex items-center gap-2 text-ink-secondary">
            <Gauge aria-hidden className="h-4 w-4 text-ink-muted" />
            <dt className="sr-only">Kilometraje</dt>
            <dd className="tabular">{formatKm(vehicle.currentMileage)}</dd>
          </div>
          <div className="flex min-w-0 items-center gap-2 text-ink-secondary">
            <UserRound aria-hidden className="h-4 w-4 shrink-0 text-ink-muted" />
            <dt className="sr-only">Conductor</dt>
            <dd className={driverName ? 'truncate' : 'truncate text-ink-muted'}>{driverName ? driverName.split(' ').slice(0, 2).join(' ') : 'Sin conductor'}</dd>
          </div>
        </dl>
        <div className="mt-auto flex items-center justify-end gap-1 border-t border-line pt-3">
          <Link
            href={`/vehiculos/${vehicle._id}/editar`}
            className="inline-flex h-8 items-center gap-1.5 rounded-token-md px-2.5 text-[13px] font-medium text-ink-secondary hover:bg-surface-hover hover:text-ink"
          >
            <Pencil aria-hidden className="h-3.5 w-3.5" />
            Editar
          </Link>
          <button
            type="button"
            onClick={() => onDelete(vehicle._id)}
            aria-label={`Eliminar ${name}`}
            className="inline-flex h-8 items-center gap-1.5 rounded-token-md px-2.5 text-[13px] font-medium text-ink-secondary hover:bg-overdue-subtle hover:text-overdue"
          >
            <Trash2 aria-hidden className="h-3.5 w-3.5" />
            Eliminar
          </button>
        </div>
      </div>
    </article>
  );
}

export default function VehiclesPage() {
  return (
    <AuthGuard>
      <VehiclesPageContent />
    </AuthGuard>
  );
}
