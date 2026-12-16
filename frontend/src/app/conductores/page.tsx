'use client';

import { Eye, Pencil, Plus, Trash2, Users } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { AuthGuard } from '@/components/AuthGuard';
import { useDialog } from '@/components/ui/Dialog';
import { DriverStatusBadge } from '@/components/DriverStatusBadge';
import { Avatar } from '@/components/ui/Avatar';
import { ButtonLink } from '@/components/ui/Button';
import { PageHeader } from '@/components/ui/PageHeader';
import { Plate } from '@/components/ui/Plate';
import { EmptyState, ErrorText, LoadingRows } from '@/components/ui/States';
import { MobileList, TBody, THead, Table, Td, Th, Tr } from '@/components/ui/Table';
import { ApiError } from '@/lib/api';
import { formatDate, weekdayPlural } from '@/lib/format';
import { deleteDriver, getDrivers } from '@/lib/drivers';
import { getPaymentsStatus } from '@/lib/payments';
import { getVehicles } from '@/lib/vehicles';
import { WEEKDAY_LABELS, type Driver } from '@/types/driver';
import type { DriverPaymentStatus } from '@/types/payment';

function paymentDayLabel(weekStartDay: number): string {
  return WEEKDAY_LABELS[weekStartDay];
}

function DriversPageContent() {
  const { confirm, notify } = useDialog();
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [paymentStatus, setPaymentStatus] = useState<
    Record<string, DriverPaymentStatus>
  >({});
  const [plateByDriver, setPlateByDriver] = useState<Record<string, string>>(
    {},
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let ignore = false;

    Promise.all([getDrivers(), getPaymentsStatus(), getVehicles()])
      .then(([driversData, statusData, vehiclesData]) => {
        if (ignore) return;
        setDrivers(driversData);

        const map: Record<string, DriverPaymentStatus> = {};
        statusData.forEach((s) => {
          map[s.driverId] = s;
        });
        setPaymentStatus(map);

        const plates: Record<string, string> = {};
        vehiclesData.forEach((vehicle) => {
          if (!vehicle.currentDriverId) return;
          const driverId =
            typeof vehicle.currentDriverId === 'string'
              ? vehicle.currentDriverId
              : vehicle.currentDriverId._id;
          plates[driverId] = vehicle.plate;
        });
        setPlateByDriver(plates);
      })
      .catch((err) => {
        if (!ignore) {
          setError(
            err instanceof ApiError
              ? err.message
              : 'No se pudo cargar la lista de conductores',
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
    const name = drivers.find((d) => d._id === id)?.fullName ?? 'este conductor';
    const ok = await confirm({
      title: `¿Eliminar a ${name}?`,
      description: 'Se borran sus datos y su ficha. Esta acción no se puede deshacer.',
      confirmLabel: 'Eliminar conductor',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await deleteDriver(id);
      setDrivers((prev) => prev.filter((d) => d._id !== id));
    } catch (err) {
      await notify({
        title: 'No se pudo eliminar el conductor',
        description: err instanceof ApiError ? err.message : 'Revise la conexión e inténtelo de nuevo.',
        tone: 'error',
      });
    }
  }

  const activeCount = drivers.filter((d) => d.status === 'activo').length;

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-10 lg:py-10">
      <PageHeader
        title="Conductores"
        description={!loading && drivers.length > 0 ? `${drivers.length} registrados · ${activeCount} activos` : undefined}
        actions={
          <ButtonLink href="/conductores/nuevo" icon={<Plus aria-hidden className="h-4 w-4" />}>
            Nuevo conductor
          </ButtonLink>
        }
      />

      {loading && <LoadingRows rows={4} />}
      {error && <ErrorText>{error}</ErrorText>}

      {!loading && !error && drivers.length === 0 && (
        <EmptyState
          icon={<Users aria-hidden className="h-7 w-7" />}
          title="Todavía no hay conductores registrados"
          description="Registre al primer conductor para asignarle un vehículo y llevar sus pagos semanales."
          action={<ButtonLink href="/conductores/nuevo">Nuevo conductor</ButtonLink>}
        />
      )}

      {!loading && drivers.length > 0 && (
        <>
          <Table className="hidden md:block">
            <THead>
              <Th>Conductor</Th>
              <Th>Día de pago</Th>
              <Th>Último pago</Th>
              <Th>Vehículo</Th>
              <Th align="right">Acciones</Th>
            </THead>
            <TBody>
              {drivers.map((driver) => {
                const status = paymentStatus[driver._id];
                const plate = plateByDriver[driver._id];
                return (
                  <Tr key={driver._id}>
                    <Td>
                      {/* Círculo de 56 px con 6 px de aire arriba y abajo, igual que el dashboard. */}
                      <Link href={`/conductores/${driver._id}`} className="group -my-1.5 flex items-center gap-4">
                        <Avatar name={driver.fullName} photo={driver.photo} size={56} />
                        <span>
                          <span className="block font-medium text-ink group-hover:text-plate">{driver.fullName}</span>
                          {status ? (
                            <span className="mt-1 inline-block"><DriverStatusBadge status={status.status} /></span>
                          ) : (
                            <span className="text-xs capitalize text-ink-muted">{driver.status}</span>
                          )}
                        </span>
                      </Link>
                    </Td>
                    <Td>{paymentDayLabel(driver.weekStartDay)}</Td>
                    <Td className="text-ink-secondary tabular">{status?.lastPayment ? formatDate(status.lastPayment.paymentDate) : '—'}</Td>
                    <Td>{plate ? <Plate plate={plate} size="sm" /> : <span className="text-ink-muted">Sin vehículo</span>}</Td>
                    <Td align="right">
                      <RowActions id={driver._id} name={driver.fullName} onDelete={handleDelete} />
                    </Td>
                  </Tr>
                );
              })}
            </TBody>
          </Table>

          <MobileList className="md:hidden">
            {drivers.map((driver) => {
              const status = paymentStatus[driver._id];
              const plate = plateByDriver[driver._id];
              return (
                // Círculo grande a la izquierda con un margen pequeño y el contenido al
                // lado, igual que las tarjetas del dashboard.
                <li key={driver._id} className="flex items-center gap-3.5 rounded-token-lg border border-line bg-surface p-2.5 pr-3 shadow-token-sm">
                  <Link href={`/conductores/${driver._id}`} tabIndex={-1} aria-hidden className="shrink-0">
                    <Avatar name={driver.fullName} photo={driver.photo} size={80} />
                  </Link>
                  <div className="min-w-0 flex-1 py-1">
                    <div className="flex items-start justify-between gap-2">
                      <Link href={`/conductores/${driver._id}`} className="block min-w-0 truncate font-medium text-ink hover:text-plate">
                        {driver.fullName}
                      </Link>
                      {status && <DriverStatusBadge status={status.status} />}
                    </div>
                    <p className="mt-0.5 text-[12px] text-ink-muted tabular">
                      Paga los {weekdayPlural(paymentDayLabel(driver.weekStartDay))} · {status?.lastPayment ? `pagó ${formatDate(status.lastPayment.paymentDate)}` : 'sin pagos'}
                    </p>
                    <div className="mt-2 flex items-center justify-between gap-2 border-t border-line pt-2">
                      {plate ? <Plate plate={plate} size="sm" /> : <span className="text-[13px] text-ink-muted">Sin vehículo</span>}
                      <RowActions id={driver._id} name={driver.fullName} onDelete={handleDelete} compact />
                    </div>
                  </div>
                </li>
              );
            })}
          </MobileList>
        </>
      )}
    </main>
  );
}

function RowActions({ id, name, onDelete, compact = false }: { id: string; name: string; onDelete: (id: string) => void; compact?: boolean }) {
  const btn = 'inline-flex h-8 w-8 items-center justify-center rounded-token-md text-ink-secondary transition-colors hover:bg-surface-hover hover:text-ink';
  return (
    <div className="flex items-center justify-end gap-0.5">
      {!compact && (
        <Link href={`/conductores/${id}`} className={btn} aria-label={`Ver a ${name}`} title="Ver">
          <Eye aria-hidden className="h-4 w-4" />
        </Link>
      )}
      <Link href={`/conductores/${id}/editar`} className={btn} aria-label={`Editar a ${name}`} title="Editar">
        <Pencil aria-hidden className="h-4 w-4" />
      </Link>
      <button type="button" onClick={() => onDelete(id)} className={`${btn} hover:bg-overdue-subtle hover:text-overdue`} aria-label={`Eliminar a ${name}`} title="Eliminar">
        <Trash2 aria-hidden className="h-4 w-4" />
      </button>
    </div>
  );
}

export default function DriversPage() {
  return (
    <AuthGuard>
      <DriversPageContent />
    </AuthGuard>
  );
}
