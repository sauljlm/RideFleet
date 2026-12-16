'use client';

import { ArrowLeft, Pencil, Phone } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { AuthGuard } from '@/components/AuthGuard';
import { DriverStatusBadge } from '@/components/DriverStatusBadge';
import { PaymentSection } from '@/components/PaymentSection';
import { Avatar } from '@/components/ui/Avatar';
import { Badge, type Tone } from '@/components/ui/Badge';
import { ButtonLink } from '@/components/ui/Button';
import { InfoItem } from '@/components/ui/Card';
import { Plate } from '@/components/ui/Plate';
import { ErrorText, LoadingRows } from '@/components/ui/States';
import { ApiError } from '@/lib/api';
import { getAssignmentsByDriver } from '@/lib/assignments';
import { getDriver } from '@/lib/drivers';
import { formatShortDate, upcomingPaymentDay } from '@/lib/payment-day';
import { getPaymentsStatus } from '@/lib/payments';
import type { Assignment, PopulatedVehicleRef } from '@/types/assignment';
import {
  DRIVER_STATUS_LABELS,
  WEEKDAY_LABELS,
  type Driver,
} from '@/types/driver';
import type { DriverPaymentStatus } from '@/types/payment';

function formatDate(value: string): string {
  return new Date(value).toLocaleDateString('es-CR', { timeZone: 'UTC' });
}

function formatCRC(value: number): string {
  return `₡${value.toLocaleString('es-CR')}`;
}

function paymentDayLabel(weekStartDay: number): string {
  return WEEKDAY_LABELS[weekStartDay];
}

/** "Martes · desde el 22 dic. (hasta entonces, domingo)" si el cambio aún no rige. */
function paymentDayText(driver: Driver): string {
  const upcoming = upcomingPaymentDay(driver);
  if (!upcoming) return paymentDayLabel(driver.weekStartDay);
  const since = formatShortDate(upcoming.effectiveFrom);
  const before = paymentDayLabel(upcoming.previousWeekStartDay).toLowerCase();
  return `${paymentDayLabel(upcoming.weekStartDay)} · desde el ${since} (hasta entonces, ${before})`;
}

const CONTRACT_TONES: Record<Driver['status'], Tone> = { activo: 'paid', inactivo: 'neutral', suspendido: 'overdue' };

function StatusBadge({ status }: { status: Driver['status'] }) {
  return <Badge tone={CONTRACT_TONES[status]}>Contrato {DRIVER_STATUS_LABELS[status].toLowerCase()}</Badge>;
}

function DriverDetailContent() {
  const params = useParams<{ id: string }>();
  const [driver, setDriver] = useState<Driver | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [assignmentsLoading, setAssignmentsLoading] = useState(true);

  const [paymentStatus, setPaymentStatus] = useState<DriverPaymentStatus | null>(
    null,
  );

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

    getPaymentsStatus()
      .then((data) => {
        if (!ignore) {
          setPaymentStatus(data.find((s) => s.driverId === params.id) ?? null);
        }
      })
      .catch(() => {
        // El estado de pago es informativo; si falla, simplemente se omite.
      });

    return () => {
      ignore = true;
    };
  }, [params.id]);

  const activeAssignment = assignments.find((a) => !a.endDate) ?? null;
  const currentVehicle: PopulatedVehicleRef | null =
    activeAssignment && typeof activeAssignment.vehicleId === 'object'
      ? activeAssignment.vehicleId
      : null;

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-10 lg:py-10">
      <Link href="/conductores" className="mb-5 inline-flex items-center gap-1.5 text-sm font-medium text-ink-secondary hover:text-ink">
        <ArrowLeft aria-hidden className="h-4 w-4" />
        Conductores
      </Link>

      {loading && <LoadingRows rows={4} />}
      {error && <ErrorText>{error}</ErrorText>}

      {driver && (
        <>
          <header className="mb-8 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              {driver.photo ? (
                <Image src={driver.photo} alt={driver.fullName} width={88} height={88} className="h-[88px] w-[88px] rounded-full object-cover ring-4 ring-surface" />
              ) : (
                <Avatar name={driver.fullName} size={88} className="text-[28px]" />
              )}
              <div className="min-w-0">
                <h1 className="font-display text-[2rem] font-bold leading-none tracking-tight text-ink sm:text-[2.5rem]">{driver.fullName}</h1>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {paymentStatus && <DriverStatusBadge status={paymentStatus.status} />}
                  <StatusBadge status={driver.status} />
                </div>
              </div>
            </div>
            <div className="flex gap-2">
              <a href={`tel:${driver.phone.replace(/[^\d+]/g, '')}`} className="inline-flex h-10 items-center gap-2 rounded-token-md border border-line bg-surface px-4 text-sm font-medium text-ink shadow-token-sm hover:bg-surface-hover">
                <Phone aria-hidden className="h-4 w-4" />
                Llamar
              </a>
              <ButtonLink href={`/conductores/${params.id}/editar`} icon={<Pencil aria-hidden className="h-4 w-4" />}>
                Editar
              </ButtonLink>
            </div>
          </header>

          <div className="space-y-6">
            <div className="grid gap-6 md:grid-cols-2">
              <Panel title="Datos personales">
                <dl className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
                  <InfoItem label="Cédula">{driver.idNumber}</InfoItem>
                  <InfoItem label="Teléfono">{driver.phone}</InfoItem>
                  <InfoItem label="Correo">{driver.email || '—'}</InfoItem>
                  <InfoItem label="Dirección">{driver.address || '—'}</InfoItem>
                </dl>
              </Panel>

              <Panel title="Datos de contrato">
                <dl className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
                  <InfoItem label="Fecha de inicio"><span className="tabular">{formatDate(driver.contractStartDate)}</span></InfoItem>
                  <InfoItem label="Monto semanal"><span className="font-display text-lg font-semibold tabular">{formatCRC(driver.weeklyAmount)}</span></InfoItem>
                  <InfoItem label="Día de pago">{paymentDayText(driver)}</InfoItem>
                  <InfoItem label="Depósito"><span className="tabular">{driver.deposit ? formatCRC(driver.deposit) : '—'}</span></InfoItem>
                  <InfoItem label="¿Depósito cubre primera semana?">{driver.depositCoversFirstWeek ? 'Sí' : 'No'}</InfoItem>
                </dl>
              </Panel>
            </div>

            <Panel title="Estado de pago actual">
              {paymentStatus ? (
                <dl className="grid grid-cols-2 gap-x-6 gap-y-5 lg:grid-cols-4">
                  <BigStat
                    label="Deuda vencida"
                    tone={paymentStatus.overdueAmount > 0 ? 'text-overdue' : 'text-ink'}
                    value={formatCRC(paymentStatus.inGracePeriod ? 0 : paymentStatus.overdueAmount)}
                    note={
                      paymentStatus.inGracePeriod
                        ? 'Período de gracia'
                        : paymentStatus.status === 'atraso'
                          ? `${paymentStatus.weeksBehind} ${paymentStatus.weeksBehind === 1 ? 'semana' : 'semanas'} de atraso`
                          : paymentStatus.status === 'pendiente'
                            ? 'Pendiente de cobro'
                            : 'Al día'
                    }
                  />
                  <BigStat
                    label={paymentStatus.currentBalance < 0 ? 'Saldo a favor' : 'Saldo total'}
                    tone={paymentStatus.currentBalance < 0 ? 'text-paid' : 'text-ink'}
                    value={formatCRC(Math.abs(paymentStatus.currentBalance))}
                  />
                  <BigStat
                    label="Último pago"
                    value={paymentStatus.lastPayment ? formatDate(paymentStatus.lastPayment.paymentDate) : '—'}
                  />
                  {paymentStatus.forgivenTotal > 0 && (
                    <BigStat label="Condonado" value={formatCRC(paymentStatus.forgivenTotal)} note="En semanas negociadas" />
                  )}
                </dl>
              ) : (
                <p className="text-sm text-ink-muted">No hay seguimiento de pagos para este conductor.</p>
              )}
            </Panel>

            <Panel title="Vehículo asignado">
              {currentVehicle ? (
                <div className="mb-4 flex flex-wrap items-center gap-4 rounded-token-md bg-surface-sunken p-4">
                  <Plate plate={currentVehicle.plate} />
                  <div>
                    <p className="font-display text-lg font-semibold text-ink">{currentVehicle.brand} {currentVehicle.model}</p>
                    <p className="text-[13px] text-ink-muted">Asignación actual</p>
                  </div>
                </div>
              ) : (
                <p className="mb-4 text-sm text-ink-muted">Este conductor no tiene vehículo asignado.</p>
              )}
              {assignmentsLoading && <LoadingRows rows={1} label="Cargando historial…" />}
              {!assignmentsLoading && assignments.length > 0 && (
                <>
                  <h3 className="mb-2 text-[12px] font-medium uppercase tracking-wide text-ink-muted">Historial</h3>
                  <ul className="divide-y divide-line overflow-hidden rounded-token-md border border-line">
                    {assignments.map((assignment) => {
                      const vehicle = typeof assignment.vehicleId === 'string' ? null : (assignment.vehicleId as PopulatedVehicleRef);
                      return (
                        <li key={assignment._id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                          <span className="flex items-center gap-3 text-ink">
                            {vehicle ? (
                              <>
                                <Plate plate={vehicle.plate} size="sm" />
                                {vehicle.brand} {vehicle.model}
                              </>
                            ) : (
                              <span className="text-ink-muted">Vehículo eliminado</span>
                            )}
                          </span>
                          <span className="text-ink-muted tabular">
                            {formatDate(assignment.startDate)} — {assignment.endDate ? formatDate(assignment.endDate) : <span className="font-medium text-paid">actual</span>}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </>
              )}
            </Panel>

            {driver.contractPhotos.length > 0 && (
              <Panel title="Fotos del contrato">
                <div className="flex flex-wrap gap-3">
                  {driver.contractPhotos.map((url) => (
                    <a key={url} href={url} target="_blank" rel="noopener noreferrer" className="overflow-hidden rounded-token-md border border-line">
                      <Image src={url} alt="Contrato" width={112} height={112} className="h-28 w-28 object-cover transition-transform hover:scale-105" />
                    </a>
                  ))}
                </div>
              </Panel>
            )}

            <PaymentSection driverId={params.id} weeklyAmount={driver.weeklyAmount} />
          </div>
        </>
      )}
    </main>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-token-lg border border-line bg-surface p-5 shadow-token-sm">
      <h2 className="mb-4 font-display text-lg font-semibold text-ink">{title}</h2>
      {children}
    </section>
  );
}

function BigStat({ label, value, note, tone = 'text-ink' }: { label: string; value: string; note?: string; tone?: string }) {
  return (
    <div>
      <dt className="text-[12px] font-medium uppercase tracking-wide text-ink-muted">{label}</dt>
      <dd className={`mt-1 font-display text-2xl font-bold leading-tight tabular ${tone}`}>{value}</dd>
      {note && <dd className="mt-0.5 text-[13px] text-ink-muted">{note}</dd>}
    </div>
  );
}

export default function DriverDetailPage() {
  return (
    <AuthGuard>
      <DriverDetailContent />
    </AuthGuard>
  );
}
