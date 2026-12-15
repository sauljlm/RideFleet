'use client';

import Link from 'next/link';
import { FormEvent, useEffect, useState } from 'react';
import { AuthGuard } from '@/components/AuthGuard';
import { PhotoThumbnail } from '@/components/PhotoThumbnail';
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

const DRIVER_STATUS_COLORS: Record<DriverStatusLabel, string> = {
  'al-dia': 'bg-green-100 text-green-800',
  pendiente: 'bg-yellow-100 text-yellow-800',
  atraso: 'bg-red-100 text-red-800',
};

// El estado lo calcula el backend a partir del ledger del conductor. Antes se
// derivaba aquí, con una segunda definición de "atrasado" que dependía de
// `pendingBalance` -el saldo del último pago registrado-, así que una semana
// sin registrar no producía atraso alguno.

function firstName(fullName: string): string {
  return fullName.split(' ')[0];
}

function paymentDayLabel(dueDateIso: string): string {
  return WEEKDAY_LABELS[new Date(dueDateIso).getUTCDay()];
}

function formatDate(value: string): string {
  return new Date(value).toLocaleDateString('es-CR', { timeZone: 'UTC' });
}

function formatCRC(value: number): string {
  return `₡${value.toLocaleString('es-CR')}`;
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
  if (diffDays < 0) return `Venció el ${formatDate(value)}`;
  if (diffDays === 0) return 'Vence hoy';
  if (diffDays === 1) return 'Vence mañana';
  return `Vence el ${formatDate(value)}`;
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

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-gray-900">Dashboard</h1>
      </div>

      {summaryError && <p className="mb-4 text-sm text-red-600">{summaryError}</p>}

      <div className="mb-3 grid grid-cols-2 gap-3 sm:gap-4">
        <SummaryCard
          label="Ingresos de la semana"
          value={summary ? formatCRC(summary.weekRevenue) : undefined}
        />
        <SummaryCard
          label="Ingresos del mes"
          value={summary ? formatCRC(summary.monthRevenue) : undefined}
        />
      </div>

      <div className="mb-8">
        <Link
          href="/estadisticas"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-gray-700 hover:text-gray-900 hover:underline"
        >
          Ver estadísticas
          <span aria-hidden>→</span>
        </Link>
      </div>

      <section className="mb-8">
        <h2 className="mb-3 text-lg font-semibold text-gray-900">
          Cobros pendientes (atrasados y por vencer)
        </h2>
        {upcomingPaymentsLoading && (
          <p className="text-sm text-gray-500">Cargando…</p>
        )}
        {upcomingPaymentsError && (
          <p className="text-sm text-red-600">{upcomingPaymentsError}</p>
        )}
        {!upcomingPaymentsLoading &&
          !upcomingPaymentsError &&
          upcomingPayments.length === 0 && (
            <p className="text-sm text-gray-500">
              Ningún conductor está atrasado ni tiene un pago por vencer en las próximas 48 horas.
            </p>
          )}
        {upcomingPayments.length > 0 && (
          <div className="overflow-x-auto rounded-lg border border-gray-200">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <Th>Conductor</Th>
                  <Th>Vencimiento</Th>
                  <Th>Monto a pagar</Th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 bg-white">
                {upcomingPayments.map((status) => (
                  <tr key={status.driverId}>
                    <Td>
                      <Link
                        href={`/conductores/${status.driverId}/editar`}
                        className="flex items-center gap-3 font-medium text-gray-900 hover:underline"
                      >
                        <PhotoThumbnail
                          src={status.photo}
                          alt={status.fullName}
                          size={40}
                          rounded="full"
                        />
                        <span className="sm:hidden">
                          {firstName(status.fullName)}
                        </span>
                        <span className="hidden sm:inline">
                          {status.fullName}
                        </span>
                      </Link>
                    </Td>
                    <Td>
                      <span
                        className={`rounded-full px-2 py-1 text-xs font-medium ${
                          status.status === 'atraso'
                            ? 'bg-red-100 text-red-800'
                            : 'bg-yellow-100 text-yellow-800'
                        }`}
                      >
                        {status.status === 'atraso'
                          ? `Atrasado ${status.weeksBehind} ${
                              status.weeksBehind === 1 ? 'semana' : 'semanas'
                            }`
                          : formatDueLabel(status.nextDueDate)}
                      </span>
                    </Td>
                    <Td>
                      {formatCRC(
                        status.status === 'atraso'
                          ? status.overdueAmount
                          : status.dueSoonAmount,
                      )}
                    </Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="mb-8">
        <h2 className="mb-3 text-lg font-semibold text-gray-900">
          Conductores
        </h2>
        {driverStatusesLoading && (
          <p className="text-sm text-gray-500">Cargando…</p>
        )}
        {driverStatusesError && (
          <p className="text-sm text-red-600">{driverStatusesError}</p>
        )}
        {!driverStatusesLoading &&
          !driverStatusesError &&
          sortedDriverStatuses.length === 0 && (
            <p className="text-sm text-gray-500">
              Todavía no hay conductores activos registrados.
            </p>
          )}
        {sortedDriverStatuses.length > 0 && (
          <div className="overflow-x-auto rounded-lg border border-gray-200">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <Th>Conductor</Th>
                  <Th>Día de pago</Th>
                  <Th>Fecha de último pago</Th>
                  <Th>Estado</Th>
                  <Th>Deuda</Th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 bg-white">
                {sortedDriverStatuses.map((status) => {
                  return (
                    <tr key={status.driverId}>
                      <Td>
                        <Link
                          href={`/conductores/${status.driverId}`}
                          className="flex items-center gap-3 font-medium text-gray-900 hover:underline"
                        >
                          <PhotoThumbnail
                            src={status.photo}
                            alt={status.fullName}
                            size={40}
                            rounded="full"
                          />
                          <span className="sm:hidden">
                            {firstName(status.fullName)}
                          </span>
                          <span className="hidden sm:inline">
                            {status.fullName}
                          </span>
                        </Link>
                      </Td>
                      <Td>
                        {paymentDayLabel(status.nextDueDate)}
                        {status.upcomingPaymentDay &&
                          status.nextDueDate <
                            status.upcomingPaymentDay.effectiveFrom && (
                            <span className="block text-xs text-gray-500">
                              {
                                WEEKDAY_LABELS[
                                  status.upcomingPaymentDay.weekStartDay
                                ]
                              }{' '}
                              desde el{' '}
                              {formatShortDate(
                                status.upcomingPaymentDay.effectiveFrom,
                              )}
                            </span>
                          )}
                      </Td>
                      <Td>
                        {status.lastPayment
                          ? formatDate(status.lastPayment.paymentDate)
                          : '—'}
                      </Td>
                      <Td>
                        <span
                          className={`rounded-full px-2 py-1 text-xs font-medium ${DRIVER_STATUS_COLORS[status.status]}`}
                        >
                          {DRIVER_STATUS_LABELS[status.status]}
                        </span>
                      </Td>
                      <Td>
                        {status.overdueAmount > 0 ? (
                          <span className="font-medium text-red-700">
                            {formatCRC(status.overdueAmount)}
                            <span className="ml-1 text-xs font-normal text-gray-500">
                              ({status.weeksBehind}{' '}
                              {status.weeksBehind === 1 ? 'semana' : 'semanas'})
                            </span>
                          </span>
                        ) : status.currentBalance < 0 ? (
                          <span className="text-green-700">
                            {formatCRC(-status.currentBalance)} a favor
                          </span>
                        ) : (
                          '—'
                        )}
                      </Td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="mb-8">
        <h2 className="mb-3 text-lg font-semibold text-gray-900">
          Mantenimiento próximo o vencido
        </h2>
        {alertsLoading && <p className="text-sm text-gray-500">Cargando…</p>}
        {alertsError && <p className="text-sm text-red-600">{alertsError}</p>}
        {!alertsLoading && !alertsError && alerts.length === 0 && (
          <p className="text-sm text-gray-500">
            Ningún vehículo tiene mantenimiento próximo o vencido.
          </p>
        )}
        {alerts.length > 0 && (
          <div className="overflow-x-auto rounded-lg border border-gray-200">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <Th>Vehículo</Th>
                  <Th>Kilometraje actual</Th>
                  <Th>Último preventivo</Th>
                  <Th>Km desde el último</Th>
                  <Th>Estado</Th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 bg-white">
                {alerts.map((alert) => (
                  <tr key={alert.vehicleId}>
                    <Td>
                      <Link
                        href={`/vehiculos/${alert.vehicleId}/editar`}
                        className="flex items-center gap-3 font-medium text-gray-900 hover:underline"
                      >
                        <PhotoThumbnail
                          src={alert.photo}
                          alt={`${alert.brand} ${alert.model}`}
                          size={40}
                        />
                        <span className="sm:hidden">
                          {alert.model} ({alert.plate})
                        </span>
                        <span className="hidden sm:inline">
                          {alert.brand} {alert.model} ({alert.plate})
                        </span>
                      </Link>
                    </Td>
                    <Td>{alert.currentMileage.toLocaleString('es-CR')} km</Td>
                    <Td>
                      {alert.lastPreventiveMileage.toLocaleString('es-CR')} km ·{' '}
                      {formatDate(alert.lastPreventiveDate)}
                    </Td>
                    <Td>{alert.kmSinceLastPreventive.toLocaleString('es-CR')} km</Td>
                    <Td>
                      <span
                        className={`rounded-full px-2 py-1 text-xs font-medium ${
                          alert.status === 'vencido'
                            ? 'bg-red-100 text-red-800'
                            : 'bg-yellow-100 text-yellow-800'
                        }`}
                      >
                        {MAINTENANCE_ALERT_LABELS[alert.status]}
                      </span>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold text-gray-900">
          Rentabilidad por vehículo
        </h2>
        {/* Las fechas tienen ancho fijo y angosto para que "Desde" y "Hasta"
            quepan lado a lado incluso en móvil; ahí el botón baja a su
            propia fila, a todo el ancho. */}
        <form
          onSubmit={handleProfitabilitySubmit}
          className="mb-4 flex flex-wrap items-end gap-3"
        >
          <label className="block w-36 shrink-0 text-sm font-medium text-gray-700">
            Desde
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="input mt-1 min-w-0 px-2"
            />
          </label>
          <label className="block w-36 shrink-0 text-sm font-medium text-gray-700">
            Hasta
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="input mt-1 min-w-0 px-2"
            />
          </label>
          <button
            type="submit"
            className="w-full rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800 sm:w-auto"
          >
            Consultar
          </button>
        </form>

        {profitabilityLoading && <p className="text-sm text-gray-500">Cargando…</p>}
        {profitabilityError && (
          <p className="text-sm text-red-600">{profitabilityError}</p>
        )}
        {!profitabilityLoading && !profitabilityError && profitability.length === 0 && (
          <p className="text-sm text-gray-500">No hay vehículos registrados.</p>
        )}
        {profitability.length > 0 && (
          <div className="overflow-x-auto rounded-lg border border-gray-200">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <Th>Vehículo</Th>
                  <Th>Rentabilidad</Th>
                  <Th>Ingresos</Th>
                  <Th>Costos de mantenimiento</Th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 bg-white">
                {profitability.map((row) => (
                  <tr key={row.vehicleId}>
                    <Td>
                      <Link
                        href={`/vehiculos/${row.vehicleId}/editar`}
                        className="flex items-center gap-3 font-medium text-gray-900 hover:underline"
                      >
                        <PhotoThumbnail
                          src={row.photo}
                          alt={`${row.brand} ${row.model}`}
                          size={40}
                        />
                        <span className="sm:hidden">
                          {row.model} ({row.plate})
                        </span>
                        <span className="hidden sm:inline">
                          {row.brand} {row.model} ({row.plate})
                        </span>
                      </Link>
                    </Td>
                    <Td>
                      <span
                        className={
                          row.profit >= 0
                            ? 'font-medium text-green-700'
                            : 'font-medium text-red-600'
                        }
                      >
                        {formatCRC(row.profit)}
                      </span>
                    </Td>
                    <Td>{formatCRC(row.totalRevenue)}</Td>
                    <Td>{formatCRC(row.totalMaintenanceCost)}</Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}

function SummaryCard({
  label,
  value,
}: {
  label: string;
  value: string | number | undefined;
}) {
  return (
    <div className="rounded-lg border border-gray-200 bg-white p-3 sm:p-4">
      <p className="text-xs text-gray-500 sm:text-sm">{label}</p>
      <p className="mt-1 text-lg font-semibold text-gray-900 sm:text-2xl">
        {value === undefined ? '—' : value}
      </p>
    </div>
  );
}

function Th({ children }: { children: React.ReactNode }) {
  return (
    <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
      {children}
    </th>
  );
}

function Td({ children }: { children: React.ReactNode }) {
  return (
    <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-900">
      {children}
    </td>
  );
}

export default function DashboardPage() {
  return (
    <AuthGuard>
      <DashboardContent />
    </AuthGuard>
  );
}
