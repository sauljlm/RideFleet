'use client';

import { ArrowDownRight, ArrowRight, ArrowUpRight, CalendarRange, CarFront, CheckCircle2, Users, Wrench } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { FormEvent, useEffect, useState, type ReactNode } from 'react';
import { CarPreview } from '@/components/car3d/CarPreview';
import { AuthGuard } from '@/components/AuthGuard';
import { Badge, type Tone } from '@/components/ui/Badge';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Section } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { Plate } from '@/components/ui/Plate';
import { EmptyState, ErrorText, LoadingRows, Skeleton } from '@/components/ui/States';
import { MobileList, TBody, THead, Table, Td, Th, Tr } from '@/components/ui/Table';
import { cn } from '@/components/ui/cn';
import { ApiError } from '@/lib/api';
import {
  getDashboardSummary,
  getMaintenanceAlerts,
  getProfitability,
  getUpcomingPayments,
} from '@/lib/dashboard';
import { getPaymentsStatus } from '@/lib/payments';
import {
  MAINTENANCE_ALERT_LABELS,
  type DashboardSummary,
  type MaintenanceAlert,
  type VehicleProfitability,
} from '@/types/dashboard';
import { formatShortDate } from '@/lib/payment-day';
import { WEEKDAY_LABELS } from '@/types/driver';
import type { DriverPaymentStatus, DriverStatusLabel } from '@/types/payment';

const DRIVER_STATUS_ORDER: Record<DriverStatusLabel, number> = {
  atraso: 0,
  pendiente: 1,
  'al-dia': 2,
};

const DRIVER_STATUS_LABELS: Record<DriverStatusLabel, string> = {
  'al-dia': 'Al día',
  pendiente: 'Pendiente',
  atraso: 'Atraso',
};

const DRIVER_STATUS_TONES: Record<DriverStatusLabel, Tone> = {
  'al-dia': 'paid',
  pendiente: 'pending',
  atraso: 'overdue',
};

// El estado lo calcula el backend a partir del ledger del conductor. Antes se
// derivaba aquí, con una segunda definición de "atrasado" que dependía de
// `pendingBalance` -el saldo del último pago registrado-, así que una semana
// sin registrar no producía atraso alguno.

function paymentDayLabel(dueDateIso: string): string {
  return WEEKDAY_LABELS[new Date(dueDateIso).getUTCDay()];
}

function formatDate(value: string): string {
  return new Date(value).toLocaleDateString('es-CR', { timeZone: 'UTC' });
}

function formatCRC(value: number): string {
  // Signo menos tipográfico delante del símbolo: "−₡465 000", no "₡-465 000".
  return `${value < 0 ? '−' : ''}₡${Math.abs(value).toLocaleString('es-CR')}`;
}

/**
 * Día calendario de hoy en Costa Rica, como medianoche UTC. Es la misma
 * normalización que usa el backend (getTodayUTC), y es lo único con lo que se
 * pueden comparar las fechas "date-only" que envía la API sin desfasarse: la
 * medianoche UTC del 8 de septiembre es, en hora local de Costa Rica, la
 * tarde del 7.
 */
function todayInCostaRica(): Date {
  const [year, month, day] = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Costa_Rica',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
    .format(new Date())
    .split('-')
    .map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

function formatDueLabel(value: string): string {
  const due = new Date(value);
  const dueDay = Date.UTC(
    due.getUTCFullYear(),
    due.getUTCMonth(),
    due.getUTCDate(),
  );
  const diffDays = Math.round(
    (dueDay - todayInCostaRica().getTime()) / 86400000,
  );
  // Dentro de la semana el día dice más que la fecha: "Vence el Jueves" se
  // entiende sin hacer cuentas. Más lejos, el nombre del día sería ambiguo.
  const weekday = WEEKDAY_LABELS[due.getUTCDay()];
  if (diffDays === 0) return 'Vence hoy';
  if (diffDays === 1) return 'Vence mañana';
  if (diffDays === -1) return 'Venció ayer';
  if (diffDays > 1 && diffDays < 7) return `Vence el ${weekday}`;
  if (diffDays < -1 && diffDays > -7) return `Venció el ${weekday}`;
  return diffDays < 0 ? `Venció el ${formatDate(value)}` : `Vence el ${formatDate(value)}`;
}

// Fecha local (no UTC): con toISOString, en la tarde-noche de México ya
// marcaría el día siguiente.
function toDateInputValue(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function today(): string {
  return toDateInputValue(new Date());
}

function currentMonthRange(): { start: string; end: string } {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  return { start: toDateInputValue(start), end: toDateInputValue(end) };
}

const PROFITABILITY_RANGE_STORAGE_KEY = 'ridefleet:profitability-range';

// Solo se recuerda "Desde": "Hasta" arranca siempre en hoy al entrar o
// recargar la página.
function loadStoredProfitabilityStart(): string {
  const fallback = currentMonthRange().start;
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(PROFITABILITY_RANGE_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    if (typeof parsed?.start === 'string') return parsed.start;
  } catch {
    // localStorage corrupto o inaccesible: usar el rango por defecto
  }
  return fallback;
}

function storeProfitabilityStart(start: string): void {
  window.localStorage.setItem(
    PROFITABILITY_RANGE_STORAGE_KEY,
    JSON.stringify({ start }),
  );
}

function DashboardContent() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [summaryError, setSummaryError] = useState<string | null>(null);

  const [alerts, setAlerts] = useState<MaintenanceAlert[]>([]);
  const [alertsLoading, setAlertsLoading] = useState(true);
  const [alertsError, setAlertsError] = useState<string | null>(null);

  const [driverStatuses, setDriverStatuses] = useState<DriverPaymentStatus[]>(
    [],
  );
  const [driverStatusesLoading, setDriverStatusesLoading] = useState(true);
  const [driverStatusesError, setDriverStatusesError] = useState<
    string | null
  >(null);

  const [upcomingPayments, setUpcomingPayments] = useState<DriverPaymentStatus[]>([]);
  const [upcomingPaymentsLoading, setUpcomingPaymentsLoading] = useState(true);
  const [upcomingPaymentsError, setUpcomingPaymentsError] = useState<
    string | null
  >(null);

  const [startDate, setStartDate] = useState(loadStoredProfitabilityStart);
  const [endDate, setEndDate] = useState(today);
  const [profitability, setProfitability] = useState<VehicleProfitability[]>([]);
  const [profitabilityLoading, setProfitabilityLoading] = useState(true);
  const [profitabilityError, setProfitabilityError] = useState<string | null>(
    null,
  );

  useEffect(() => {
    let ignore = false;
    getDashboardSummary()
      .then((data) => {
        if (!ignore) setSummary(data);
      })
      .catch((err) => {
        if (!ignore) {
          setSummaryError(
            err instanceof ApiError
              ? err.message
              : 'No se pudieron cargar los totales',
          );
        }
      });
    return () => {
      ignore = true;
    };
  }, []);

  useEffect(() => {
    let ignore = false;
    getMaintenanceAlerts()
      .then((data) => {
        if (!ignore) setAlerts(data);
      })
      .catch((err) => {
        if (!ignore) {
          setAlertsError(
            err instanceof ApiError
              ? err.message
              : 'No se pudieron cargar las alertas de mantenimiento',
          );
        }
      })
      .finally(() => {
        if (!ignore) setAlertsLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, []);

  useEffect(() => {
    let ignore = false;
    getPaymentsStatus()
      .then((data) => {
        if (!ignore) setDriverStatuses(data);
      })
      .catch((err) => {
        if (!ignore) {
          setDriverStatusesError(
            err instanceof ApiError
              ? err.message
              : 'No se pudo cargar la lista de conductores',
          );
        }
      })
      .finally(() => {
        if (!ignore) setDriverStatusesLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, []);

  useEffect(() => {
    let ignore = false;
    getUpcomingPayments()
      .then((data) => {
        if (!ignore) setUpcomingPayments(data);
      })
      .catch((err) => {
        if (!ignore) {
          setUpcomingPaymentsError(
            err instanceof ApiError
              ? err.message
              : 'No se pudieron cargar los pagos próximos',
          );
        }
      })
      .finally(() => {
        if (!ignore) setUpcomingPaymentsLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, []);

  useEffect(() => {
    let ignore = false;

    getProfitability(startDate, endDate)
      .then((data) => {
        if (!ignore) setProfitability(data);
      })
      .catch((err) => {
        if (!ignore) {
          setProfitabilityError(
            err instanceof ApiError
              ? err.message
              : 'No se pudo cargar la rentabilidad',
          );
        }
      })
      .finally(() => {
        if (!ignore) setProfitabilityLoading(false);
      });

    return () => {
      ignore = true;
    };
  }, []);

  function handleProfitabilitySubmit(event: FormEvent) {
    event.preventDefault();
    setProfitabilityLoading(true);
    setProfitabilityError(null);
    storeProfitabilityStart(startDate);
    getProfitability(startDate, endDate)
      .then(setProfitability)
      .catch((err) => {
        setProfitabilityError(
          err instanceof ApiError
            ? err.message
            : 'No se pudo cargar la rentabilidad',
        );
      })
      .finally(() => setProfitabilityLoading(false));
  }

  const sortedDriverStatuses = [...driverStatuses].sort(
    (a, b) =>
      DRIVER_STATUS_ORDER[a.status] - DRIVER_STATUS_ORDER[b.status],
  );

  const overdueTotal = driverStatuses.reduce((total, s) => total + s.overdueAmount, 0);
  const driversBehind = driverStatuses.filter((s) => s.status === 'atraso').length;

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-10 lg:py-10">
      <PageHeader
        title="Dashboard"
        description={new Intl.DateTimeFormat('es-CR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'America/Costa_Rica' }).format(new Date())}
        actions={
          <ButtonLink href="/estadisticas" variant="secondary" icon={<ArrowRight aria-hidden className="h-4 w-4" />}>
            Ver estadísticas
          </ButtonLink>
        }
      />

      {summaryError && <div className="mb-4"><ErrorText>{summaryError}</ErrorText></div>}

      {/* Lo primero que decide el día: cuánto se debe hoy. */}
      <div className="mb-10 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-[1.35fr_1fr_1fr]">
        <div className="col-span-2 rounded-token-lg bg-asphalt p-5 text-white shadow-token-md lg:col-span-1">
          <p className="text-[12px] font-medium uppercase tracking-[0.12em] text-asphalt-muted">Deuda vencida hoy</p>
          {driverStatusesLoading ? (
            <Skeleton className="mt-3 h-10 w-40 bg-asphalt-raised" />
          ) : (
            <p className="mt-2 font-display text-[2.75rem] font-bold leading-none tabular">
              {formatCRC(overdueTotal)}
            </p>
          )}
          <p className="mt-3 flex items-center gap-2 text-sm text-asphalt-ink">
            {driversBehind > 0 ? (
              <>
                <span className="inline-block h-2 w-2 rounded-full bg-overdue" aria-hidden />
                {driversBehind} {driversBehind === 1 ? 'conductor atrasado' : 'conductores atrasados'}
              </>
            ) : (
              <>
                <CheckCircle2 aria-hidden className="h-4 w-4 text-paid" />
                Todos los conductores al día
              </>
            )}
          </p>
        </div>
        <KpiCard label="Ingresos de la semana" value={summary ? formatCRC(summary.weekRevenue) : undefined} context="Semana de lunes a domingo" />
        <KpiCard
          label="Ingresos del mes"
          value={summary ? formatCRC(summary.monthRevenue) : undefined}
          context={new Intl.DateTimeFormat('es-CR', { month: 'long', year: 'numeric', timeZone: 'America/Costa_Rica' }).format(new Date())}
        />
      </div>

      <div className="space-y-10">
        <Section title="Cobros pendientes" description="Atrasados y por vencer en las próximas 48 horas">
          {upcomingPaymentsLoading && <LoadingRows rows={2} />}
          {upcomingPaymentsError && <ErrorText>{upcomingPaymentsError}</ErrorText>}
          {!upcomingPaymentsLoading && !upcomingPaymentsError && upcomingPayments.length === 0 && (
            <EmptyState
              icon={<CheckCircle2 aria-hidden className="h-7 w-7 text-paid" />}
              title="Nada por cobrar ahora"
              description="Ningún conductor está atrasado ni tiene un pago por vencer en las próximas 48 horas."
            />
          )}
          {upcomingPayments.length > 0 && (
            <>
              <Table className="hidden md:block">
                <THead>
                  <Th>Conductor</Th>
                  <Th>Vencimiento</Th>
                  <Th align="right">Monto a pagar</Th>
                </THead>
                <TBody>
                  {upcomingPayments.map((status) => (
                    <Tr key={status.driverId}>
                      <Td>
                        <DriverCell status={status} edit />
                      </Td>
                      <Td>
                        <DueBadge status={status} />
                      </Td>
                      <Td align="right" className="font-display text-lg font-semibold tabular">
                        {formatCRC(status.status === 'atraso' ? status.overdueAmount : status.dueSoonAmount)}
                      </Td>
                    </Tr>
                  ))}
                </TBody>
              </Table>
              <MobileList className="md:hidden">
                {upcomingPayments.map((status) => (
                  <MediaCard key={status.driverId} href={`/conductores/${status.driverId}/editar`} media={<DriverMedia name={status.fullName} photo={status.photo} />}>
                    <DriverName id={status.driverId} name={status.fullName} edit />
                    <p className="mt-1 font-display text-2xl font-semibold leading-none tabular">
                      {formatCRC(status.status === 'atraso' ? status.overdueAmount : status.dueSoonAmount)}
                    </p>
                    <div className="mt-2.5">
                      <DueBadge status={status} />
                    </div>
                  </MediaCard>
                ))}
              </MobileList>
            </>
          )}
        </Section>

        <Section title="Conductores" description="Ordenados por urgencia: atrasados primero">
          {driverStatusesLoading && <LoadingRows rows={4} />}
          {driverStatusesError && <ErrorText>{driverStatusesError}</ErrorText>}
          {!driverStatusesLoading && !driverStatusesError && sortedDriverStatuses.length === 0 && (
            <EmptyState
              icon={<Users aria-hidden className="h-7 w-7" />}
              title="Todavía no hay conductores activos"
              action={<ButtonLink href="/conductores/nuevo">Agregar conductor</ButtonLink>}
            />
          )}
          {sortedDriverStatuses.length > 0 && (
            <>
              <Table className="hidden md:block">
                <THead>
                  <Th>Conductor</Th>
                  <Th>Día de pago</Th>
                  <Th>Último pago</Th>
                  <Th>Estado</Th>
                  <Th align="right">Deuda</Th>
                </THead>
                <TBody>
                  {sortedDriverStatuses.map((status) => (
                    <Tr key={status.driverId}>
                      <Td>
                        <DriverCell status={status} />
                      </Td>
                      <Td>
                        <PaymentDay status={status} />
                      </Td>
                      <Td className="text-ink-secondary tabular">
                        {status.lastPayment ? formatDate(status.lastPayment.paymentDate) : '—'}
                      </Td>
                      <Td>
                        <Badge tone={DRIVER_STATUS_TONES[status.status]}>{DRIVER_STATUS_LABELS[status.status]}</Badge>
                      </Td>
                      <Td align="right">
                        <Debt status={status} />
                      </Td>
                    </Tr>
                  ))}
                </TBody>
              </Table>
              <MobileList className="md:hidden">
                {sortedDriverStatuses.map((status) => (
                  <MediaCard key={status.driverId} href={`/conductores/${status.driverId}`} media={<DriverMedia name={status.fullName} photo={status.photo} />}>
                    <div className="flex items-start justify-between gap-2">
                      <DriverName id={status.driverId} name={status.fullName} />
                      <Badge tone={DRIVER_STATUS_TONES[status.status]}>{DRIVER_STATUS_LABELS[status.status]}</Badge>
                    </div>
                    <p className="mt-0.5 text-[12px] text-ink-muted tabular">
                      Último pago {status.lastPayment ? formatDate(status.lastPayment.paymentDate) : '—'}
                    </p>
                    <dl className="mt-2.5 grid grid-cols-2 gap-3 text-sm">
                      <MiniStat label="Día de pago"><PaymentDay status={status} /></MiniStat>
                      <MiniStat label="Deuda"><Debt status={status} /></MiniStat>
                    </dl>
                  </MediaCard>
                ))}
              </MobileList>
            </>
          )}
        </Section>

        <Section title="Mantenimiento próximo o vencido" description="Según los kilómetros recorridos desde el último preventivo">
          {alertsLoading && <LoadingRows rows={1} />}
          {alertsError && <ErrorText>{alertsError}</ErrorText>}
          {!alertsLoading && !alertsError && alerts.length === 0 && (
            <EmptyState
              icon={<Wrench aria-hidden className="h-7 w-7 text-paid" />}
              title="Sin mantenimientos pendientes"
              description="Ningún vehículo tiene mantenimiento próximo o vencido."
            />
          )}
          {alerts.length > 0 && (
            <>
              <Table className="hidden md:block">
                <THead>
                  <Th>Vehículo</Th>
                  <Th align="right">Kilometraje actual</Th>
                  <Th>Último preventivo</Th>
                  <Th align="right">Km desde el último</Th>
                  <Th>Estado</Th>
                </THead>
                <TBody>
                  {alerts.map((alert) => (
                    <Tr key={alert.vehicleId}>
                      <Td>
                        <VehicleCell id={alert.vehicleId} brand={alert.brand} model={alert.model} plate={alert.plate} color={alert.color} />
                      </Td>
                      <Td align="right" className="tabular">{alert.currentMileage.toLocaleString('es-CR')} km</Td>
                      <Td className="text-ink-secondary tabular">
                        {alert.lastPreventiveMileage.toLocaleString('es-CR')} km · {formatDate(alert.lastPreventiveDate)}
                      </Td>
                      <Td align="right" className="font-medium tabular">{alert.kmSinceLastPreventive.toLocaleString('es-CR')} km</Td>
                      <Td>
                        <Badge tone={alert.status === 'vencido' ? 'overdue' : 'partial'}>{MAINTENANCE_ALERT_LABELS[alert.status]}</Badge>
                      </Td>
                    </Tr>
                  ))}
                </TBody>
              </Table>
              <MobileList className="md:hidden">
                {alerts.map((alert) => (
                  <MediaCard key={alert.vehicleId} href={`/vehiculos/${alert.vehicleId}/editar`} wide media={<CarPreview brand={alert.brand} model={alert.model} color={alert.color} variant="tile" className="h-full w-full" />}>
                    <div className="flex items-start justify-between gap-2">
                      <VehicleName id={alert.vehicleId} brand={alert.brand} model={alert.model} plate={alert.plate} />
                      <Badge tone={alert.status === 'vencido' ? 'overdue' : 'partial'}>{MAINTENANCE_ALERT_LABELS[alert.status]}</Badge>
                    </div>
                    <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
                      <MiniStat label="Desde el preventivo">
                        <span className="font-medium tabular">{alert.kmSinceLastPreventive.toLocaleString('es-CR')} km</span>
                      </MiniStat>
                      <MiniStat label="Kilometraje">
                        <span className="tabular">{alert.currentMileage.toLocaleString('es-CR')} km</span>
                      </MiniStat>
                    </dl>
                  </MediaCard>
                ))}
              </MobileList>
            </>
          )}
        </Section>

        <Section title="Rentabilidad por vehículo" description="Ingresos cobrados menos costos de mantenimiento en el periodo">
          {/* Celular: dos columnas iguales que se reparten el ancho de la
              tarjeta, y el botón en su propia fila. Un ancho fijo por campo se
              salía de la tarjeta: el selector de fecha nativo de iOS tiene un
              ancho mínimo propio mayor que el campo. Escritorio: en línea. */}
          <form
            onSubmit={handleProfitabilitySubmit}
            className="grid grid-cols-2 gap-3 rounded-token-lg border border-line bg-surface p-3 shadow-token-sm sm:flex sm:items-end"
          >
            <CalendarRange aria-hidden className="mb-2.5 hidden h-5 w-5 shrink-0 text-ink-muted sm:block" />
            <label className="block min-w-0 text-[12px] font-medium uppercase tracking-wide text-ink-muted sm:w-40">
              Desde
              <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="input date-input mt-1 px-2 normal-case tracking-normal" />
            </label>
            <label className="block min-w-0 text-[12px] font-medium uppercase tracking-wide text-ink-muted sm:w-40">
              Hasta
              <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="input date-input mt-1 px-2 normal-case tracking-normal" />
            </label>
            <Button type="submit" className="col-span-2 sm:w-auto">Consultar</Button>
          </form>

          {profitabilityLoading && <LoadingRows rows={3} />}
          {profitabilityError && <ErrorText>{profitabilityError}</ErrorText>}
          {!profitabilityLoading && !profitabilityError && profitability.length === 0 && (
            <EmptyState
              icon={<CarFront aria-hidden className="h-7 w-7" />}
              title="No hay vehículos registrados"
              action={<ButtonLink href="/vehiculos/nuevo">Agregar vehículo</ButtonLink>}
            />
          )}
          {profitability.length > 0 && (
            <>
              <Table className="hidden md:block">
                <THead>
                  <Th>Vehículo</Th>
                  <Th align="right">Rentabilidad</Th>
                  <Th align="right">Ingresos</Th>
                  <Th align="right">Mantenimiento</Th>
                </THead>
                <TBody>
                  {profitability.map((row) => (
                    <Tr key={row.vehicleId}>
                      <Td>
                        <VehicleCell id={row.vehicleId} brand={row.brand} model={row.model} plate={row.plate} color={row.color} />
                      </Td>
                      <Td align="right"><Profit value={row.profit} /></Td>
                      <Td align="right" className="tabular">{formatCRC(row.totalRevenue)}</Td>
                      <Td align="right" className="text-ink-secondary tabular">{formatCRC(row.totalMaintenanceCost)}</Td>
                    </Tr>
                  ))}
                </TBody>
              </Table>
              <MobileList className="md:hidden">
                {profitability.map((row) => (
                  <MediaCard key={row.vehicleId} href={`/vehiculos/${row.vehicleId}/editar`} wide media={<CarPreview brand={row.brand} model={row.model} color={row.color} variant="tile" className="h-full w-full" />}>
                    <VehicleName id={row.vehicleId} brand={row.brand} model={row.model} plate={row.plate} />
                    <div className="mt-2">
                      <Profit value={row.profit} />
                    </div>
                    <dl className="mt-2 grid grid-cols-2 gap-3 text-sm">
                      <MiniStat label="Ingresos"><span className="tabular">{formatCRC(row.totalRevenue)}</span></MiniStat>
                      <MiniStat label="Mantenim."><span className="tabular">{formatCRC(row.totalMaintenanceCost)}</span></MiniStat>
                    </dl>
                  </MediaCard>
                ))}
              </MobileList>
            </>
          )}
        </Section>
      </div>
    </main>
  );
}

function KpiCard({ label, value, context }: { label: string; value: string | undefined; context?: string }) {
  return (
    <div className="rounded-token-lg border border-line bg-surface p-5 shadow-token-sm">
      <p className="text-[12px] font-medium uppercase tracking-[0.12em] text-ink-muted">{label}</p>
      {value === undefined ? (
        <Skeleton className="mt-3 h-8 w-28" />
      ) : (
        <p className="mt-2 font-display text-[1.75rem] font-bold leading-none tabular sm:text-[2rem]">{value}</p>
      )}
      {context && <p className="mt-3 text-[13px] capitalize-first text-ink-muted">{context}</p>}
    </div>
  );
}

function MiniStat({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-medium uppercase tracking-wide text-ink-muted">{label}</dt>
      <dd className="mt-0.5 text-ink">{children}</dd>
    </div>
  );
}

/*
 * La foto del conductor y el carro ocupan todo el alto de la fila (tabla) o
 * de la tarjeta (celular), pegados al borde izquierdo como una portada; el
 * contenido va al lado. La imagen repite el enlace del nombre, pero fuera
 * del orden de tabulación y oculta a lectores: el nombre ya es el enlace.
 */
const ROW_MEDIA = 'h-[72px]';

function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('');
}

function DriverMedia({ name, photo, className }: { name: string; photo: string | null; className?: string }) {
  return (
    <span className={cn('relative flex h-full w-full items-center justify-center overflow-hidden bg-asphalt', className)}>
      {photo ? (
        <Image src={photo} alt="" fill sizes="96px" className="object-cover" />
      ) : (
        <span className="font-display text-2xl font-semibold tracking-wide text-asphalt-ink">{initialsOf(name)}</span>
      )}
    </span>
  );
}

function DriverName({ id, name, edit = false }: { id: string; name: string; edit?: boolean }) {
  return (
    <Link href={edit ? `/conductores/${id}/editar` : `/conductores/${id}`} className="block min-w-0 truncate font-medium text-ink hover:text-plate">
      {name}
    </Link>
  );
}

function VehicleName({ id, brand, model, plate }: { id: string; brand: string; model: string; plate: string }) {
  return (
    <div className="min-w-0">
      <Link href={`/vehiculos/${id}/editar`} className="block truncate font-medium text-ink hover:text-plate">
        {brand} {model}
      </Link>
      <Plate plate={plate} size="sm" className="mt-1" />
    </div>
  );
}

/** Celda de tabla con la imagen a todo el alto de la fila, sin el relleno de la celda. */
function MediaRow({ href, media, mediaClass, children }: { href: string; media: ReactNode; mediaClass: string; children: ReactNode }) {
  return (
    <div className="-my-3 -ml-4 flex items-center gap-4">
      <Link href={href} tabIndex={-1} aria-hidden className={cn('block shrink-0 overflow-hidden', ROW_MEDIA, mediaClass)}>
        {media}
      </Link>
      <div className="min-w-0 py-2">{children}</div>
    </div>
  );
}

function DriverCell({ status, edit = false }: { status: DriverPaymentStatus; edit?: boolean }) {
  const href = edit ? `/conductores/${status.driverId}/editar` : `/conductores/${status.driverId}`;
  return (
    <MediaRow href={href} mediaClass="w-[72px]" media={<DriverMedia name={status.fullName} photo={status.photo} />}>
      <DriverName id={status.driverId} name={status.fullName} edit={edit} />
      <p className="text-[13px] text-ink-muted tabular">{formatCRC(status.weeklyAmount)} por semana</p>
    </MediaRow>
  );
}

function VehicleCell({ id, brand, model, plate, color }: { id: string; brand: string; model: string; plate: string; color: string }) {
  return (
    <MediaRow
      href={`/vehiculos/${id}/editar`}
      mediaClass="w-[116px]"
      media={<CarPreview brand={brand} model={model} color={color} variant="thumb" className="h-full w-full" />}
    >
      <VehicleName id={id} brand={brand} model={model} plate={plate} />
    </MediaRow>
  );
}

/** Tarjeta del celular: portada a todo el alto a la izquierda, contenido a la derecha. */
function MediaCard({ href, media, wide = false, children }: { href: string; media: ReactNode; wide?: boolean; children: ReactNode }) {
  return (
    <li className="flex min-h-[112px] overflow-hidden rounded-token-lg border border-line bg-surface shadow-token-sm">
      <Link href={href} tabIndex={-1} aria-hidden className={cn('relative block shrink-0 self-stretch', wide ? 'w-[116px]' : 'w-[96px]')}>
        {media}
      </Link>
      <div className="min-w-0 flex-1 p-3.5">{children}</div>
    </li>
  );
}

function DueBadge({ status }: { status: DriverPaymentStatus }) {
  if (status.status === 'atraso') {
    return (
      <Badge tone="overdue">
        Atrasado {status.weeksBehind} {status.weeksBehind === 1 ? 'semana' : 'semanas'}
      </Badge>
    );
  }
  return <Badge tone="pending">{formatDueLabel(status.nextDueDate)}</Badge>;
}

function PaymentDay({ status }: { status: DriverPaymentStatus }) {
  return (
    <span>
      {paymentDayLabel(status.nextDueDate)}
      {status.upcomingPaymentDay && status.nextDueDate < status.upcomingPaymentDay.effectiveFrom && (
        <span className="block text-xs text-ink-muted">
          {WEEKDAY_LABELS[status.upcomingPaymentDay.weekStartDay]} desde el {formatShortDate(status.upcomingPaymentDay.effectiveFrom)}
        </span>
      )}
    </span>
  );
}

function Debt({ status }: { status: DriverPaymentStatus }) {
  if (status.overdueAmount > 0) {
    return (
      <span className="font-semibold text-overdue tabular">
        {formatCRC(status.overdueAmount)}
        <span className="block text-xs font-normal text-ink-muted">
          {status.weeksBehind} {status.weeksBehind === 1 ? 'semana' : 'semanas'}
        </span>
      </span>
    );
  }
  if (status.currentBalance < 0) {
    return <span className="font-medium text-paid tabular">{formatCRC(-status.currentBalance)} a favor</span>;
  }
  return <span className="text-ink-muted">—</span>;
}

function Profit({ value }: { value: number }) {
  const positive = value >= 0;
  const Icon = positive ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={`inline-flex items-center gap-1 font-display text-lg font-semibold tabular ${positive ? 'text-paid' : 'text-overdue'}`}>
      <Icon aria-hidden className="h-4 w-4" />
      {formatCRC(value)}
    </span>
  );
}

export default function DashboardPage() {
  return (
    <AuthGuard>
      <DashboardContent />
    </AuthGuard>
  );
}
