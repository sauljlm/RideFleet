'use client';

import { Pencil, Plus, Trash2 } from 'lucide-react';
import { Badge, type Tone } from './ui/Badge';
import { Button } from './ui/Button';
import { useDialog } from './ui/Dialog';
import { EmptyState, ErrorText, LoadingRows } from './ui/States';
import { MobileItem, MobileList, TBody, THead, Table, Td as UiTd, Th as UiTh, Tr } from './ui/Table';
import { FormEvent, useEffect, useState } from 'react';
import { ApiError } from '@/lib/api';
import {
  createPayment,
  deletePayment,
  getPaymentsByDriver,
  getPendingWeeks,
  updatePayment,
} from '@/lib/payments';
import type {
  CreatePaymentInput,
  Payment,
  PaymentMethod,
  PendingWeek,
} from '@/types/payment';
import { PAYMENT_METHOD_LABELS } from '@/types/payment';

const METHOD_OPTIONS: PaymentMethod[] = ['efectivo', 'transferencia'];

function formatDate(value: string): string {
  return new Date(value).toLocaleDateString('es-CR', { timeZone: 'UTC' });
}

function formatCRC(value: number): string {
  return `₡${value.toLocaleString('es-CR')}`;
}

function paymentStatusLabel(payment: Payment): string {
  // Se distingue la semana negociada de la pagada completa: el ingreso real
  // fue menor y conviene que se vea en el historial.
  if (payment.forgivenAmount > 0) {
    return `Saldada · ${formatCRC(payment.forgivenAmount)} condonados`;
  }
  // El saldo negativo es crédito a favor: aparece cuando el conductor paga de
  // más para ponerse al día y el excedente cubre las semanas siguientes.
  if (payment.remainingBalance < 0) return 'Pagado, con saldo a favor';
  if (payment.remainingBalance === 0) return 'Pagado completo';
  if (payment.amountPaid > 0) return 'Pago parcial';
  return 'No pagado';
}

function paymentStatusTone(payment: Payment): Tone {
  if (payment.forgivenAmount > 0) return 'neutral';
  if (payment.remainingBalance <= 0) return 'paid';
  if (payment.amountPaid > 0) return 'partial';
  return 'overdue';
}

function weekLabel(week: PendingWeek): string {
  const rango = `${formatDate(week.weekStart)} – ${formatDate(week.weekEnd)}`;
  if (week.isOverdue) return `${rango} · vencida el ${formatDate(week.dueDate)}`;
  if (week.isCurrent) return `${rango} · en curso, vence ${formatDate(week.dueDate)}`;
  return `${rango} · vence ${formatDate(week.dueDate)}`;
}

interface PaymentEditorProps {
  driverId: string;
  weeklyAmount: number;
  pendingWeeks: PendingWeek[];
  initialValues?: Payment;
  onSaved: () => void;
  onClose: () => void;
}

function PaymentEditor({
  driverId,
  weeklyAmount,
  pendingWeeks,
  initialValues,
  onSaved,
  onClose,
}: PaymentEditorProps) {
  // Al editar, la semana propia del pago no está entre las pendientes (ya
  // tiene registro), así que se agrega para poder dejarla o cambiarla.
  const weekOptions: PendingWeek[] = initialValues
    ? [
        {
          weekStart: initialValues.weekStart,
          weekEnd: initialValues.weekEnd,
          dueDate: initialValues.weekEnd,
          weeklyAmount: initialValues.weeklyAmount ?? weeklyAmount,
          previousBalance: initialValues.previousBalance,
          amountDue: initialValues.amountDue,
          isOverdue: false,
          isCurrent: false,
        },
        ...pendingWeeks,
      ]
    : pendingWeeks;

  const [weekStart, setWeekStart] = useState(
    initialValues?.weekStart ?? weekOptions[0]?.weekStart ?? '',
  );
  const selectedWeek =
    weekOptions.find((w) => w.weekStart === weekStart) ?? weekOptions[0];

  const [paymentDate, setPaymentDate] = useState(
    initialValues?.paymentDate.slice(0, 10) ??
      new Date().toISOString().slice(0, 10),
  );
  const [amountPaid, setAmountPaid] = useState(
    initialValues?.amountPaid?.toString() ?? '',
  );
  const [method, setMethod] = useState<PaymentMethod>(
    initialValues?.method ?? 'efectivo',
  );
  const [settled, setSettled] = useState(initialValues?.settled ?? false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const amountDue = selectedWeek?.amountDue ?? weeklyAmount;
  const paidNum = Number(amountPaid) || 0;
  const remainingPreview = amountDue - paidNum;
  const forgivenPreview = settled ? Math.max(0, remainingPreview) : 0;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSaving(true);
    try {
      if (initialValues) {
        await updatePayment(initialValues._id, {
          paymentDate,
          weekStart,
          amountPaid: paidNum,
          method,
          settled,
        });
      } else {
        const input: CreatePaymentInput = {
          driverId,
          paymentDate,
          weekStart,
          amountPaid: paidNum,
          method,
          settled,
        };
        await createPayment(input);
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'No se pudo guardar el pago',
      );
    } finally {
      setSaving(false);
    }
  }

  if (weekOptions.length === 0) {
    return (
      <div className="rounded-token-lg border border-line-strong bg-surface-sunken p-4">
        <p className="text-sm text-ink-secondary">
          No hay semanas pendientes de registrar para este conductor.
        </p>
        <button
          type="button"
          onClick={onClose}
          className="mt-3 rounded-token-md border border-line-strong px-4 py-2 text-sm font-medium text-ink-secondary hover:bg-white"
        >
          Cerrar
        </button>
      </div>
    );
  }

  return (
    <div className="rounded-token-lg border border-line-strong bg-surface-sunken p-4">
      <form onSubmit={handleSubmit} className="space-y-3">
        <label className="block text-sm font-medium text-ink-secondary">
          Semana que se paga
          <select
            value={weekStart}
            onChange={(e) => setWeekStart(e.target.value)}
            className="input mt-1"
          >
            {weekOptions.map((week) => (
              <option key={week.weekStart} value={week.weekStart}>
                {weekLabel(week)}
              </option>
            ))}
          </select>
        </label>

        <p className="text-sm text-ink-secondary">
          Monto adeudado: <strong>{formatCRC(amountDue)}</strong> (
          {formatCRC(selectedWeek?.weeklyAmount ?? weeklyAmount)} semanal
          {(selectedWeek?.previousBalance ?? 0) > 0 &&
            ` + ${formatCRC(selectedWeek.previousBalance)} de saldo arrastrado`}
          {(selectedWeek?.previousBalance ?? 0) < 0 &&
            ` − ${formatCRC(-selectedWeek.previousBalance)} de saldo a favor`}
          )
        </p>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="block text-sm font-medium text-ink-secondary">
            Fecha en que se recibió
            <input
              type="date"
              required
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
              className="input mt-1"
            />
          </label>
          <label className="block text-sm font-medium text-ink-secondary">
            Método
            <select
              value={method}
              onChange={(e) => setMethod(e.target.value as PaymentMethod)}
              className="input mt-1"
            >
              {METHOD_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {PAYMENT_METHOD_LABELS[option]}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-medium text-ink-secondary">
            Monto pagado (CRC)
            <input
              type="number"
              min={0}
              required
              value={amountPaid}
              onChange={(e) => setAmountPaid(e.target.value)}
              className="input mt-1"
            />
          </label>
        </div>

        <label className="flex items-start gap-2 text-sm text-ink-secondary">
          <input
            type="checkbox"
            checked={settled}
            onChange={(e) => setSettled(e.target.checked)}
            className="mt-0.5"
          />
          <span>
            Pago completo
            <span className="block text-xs text-ink-muted">
              Da la semana por saldada aunque se haya cobrado menos de lo
              acordado. Para las semanas que negociás con el conductor: el
              faltante queda registrado como condonado y no se le arrastra.
            </span>
          </span>
        </label>

        <p className="text-sm text-ink-muted">
          {forgivenPreview > 0
            ? `Se condonan ${formatCRC(forgivenPreview)} y la semana queda saldada.`
            : remainingPreview > 0
              ? `Queda debiendo ${formatCRC(remainingPreview)}, que se arrastra a la semana siguiente.`
              : remainingPreview < 0
                ? `Queda ${formatCRC(-remainingPreview)} a favor, que cubre las semanas siguientes.`
                : 'Queda al día con esta semana.'}
        </p>

        {error && <p className="text-sm text-overdue">{error}</p>}

        <div className="flex flex-wrap gap-3">
          <button
            type="submit"
            disabled={saving}
            className="rounded-token-md bg-asphalt px-4 py-2 text-sm font-medium text-white hover:bg-asphalt-raised disabled:opacity-50"
          >
            {saving
              ? 'Guardando…'
              : initialValues
                ? 'Guardar cambios'
                : 'Registrar pago'}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-token-md border border-line-strong px-4 py-2 text-sm font-medium text-ink-secondary hover:bg-white"
          >
            Cancelar
          </button>
        </div>
      </form>
    </div>
  );
}

export function PaymentSection({
  driverId,
  weeklyAmount,
}: {
  driverId: string;
  weeklyAmount: number;
}) {
  const { confirm, notify } = useDialog();
  const [payments, setPayments] = useState<Payment[]>([]);
  const [pendingWeeks, setPendingWeeks] = useState<PendingWeek[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showNewForm, setShowNewForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let ignore = false;

    Promise.all([getPaymentsByDriver(driverId), getPendingWeeks(driverId)])
      .then(([historial, semanas]) => {
        if (!ignore) {
          setPayments(historial);
          setPendingWeeks(semanas);
        }
      })
      .catch((err) => {
        if (!ignore) {
          setError(
            err instanceof ApiError
              ? err.message
              : 'No se pudo cargar el historial de pagos',
          );
        }
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });

    return () => {
      ignore = true;
    };
  }, [driverId, refreshKey]);

  function refresh() {
    setRefreshKey((k) => k + 1);
  }

  async function handleDelete(id: string) {
    const payment = payments.find((x) => x._id === id);
    const ok = await confirm({
      title: '¿Eliminar este pago?',
      description: (
        <>
          {payment && (
            <p className="mb-2 font-medium text-ink tabular">
              Semana {formatDate(payment.weekStart)} – {formatDate(payment.weekEnd)} · {formatCRC(payment.amountPaid)}
            </p>
          )}
          <p>Los saldos de las semanas siguientes de este conductor se recalculan. Esta acción no se puede deshacer.</p>
        </>
      ),
      confirmLabel: 'Eliminar pago',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await deletePayment(id);
      if (editingId === id) setEditingId(null);
      refresh();
    } catch (err) {
      await notify({
        title: 'No se pudo eliminar el pago',
        description: err instanceof ApiError ? err.message : 'Revise la conexión e inténtelo de nuevo.',
        tone: 'error',
      });
    }
  }

  const iconBtn = 'inline-flex h-8 w-8 items-center justify-center rounded-token-md text-ink-secondary transition-colors hover:bg-surface-hover hover:text-ink';

  return (
    <section className="rounded-token-lg border border-line bg-surface p-5 shadow-token-sm">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="font-display text-lg font-semibold text-ink">Pagos</h2>
        {!showNewForm && (
          <Button size="sm" onClick={() => setShowNewForm(true)} icon={<Plus aria-hidden className="h-4 w-4" />}>
            Nuevo pago
          </Button>
        )}
      </div>

      {loading && <LoadingRows rows={3} />}
      {error && <ErrorText>{error}</ErrorText>}

      {showNewForm && (
        <div className="mb-4">
          <PaymentEditor
            driverId={driverId}
            weeklyAmount={weeklyAmount}
            pendingWeeks={pendingWeeks}
            onSaved={refresh}
            onClose={() => setShowNewForm(false)}
          />
        </div>
      )}

      {!loading && !error && payments.length === 0 && !showNewForm && (
        <EmptyState title="Todavía no hay pagos registrados" description="Registre el primer pago semanal de este conductor." />
      )}

      {payments.length > 0 && (
        <>
          <Table className="hidden lg:block">
            <THead>
              <UiTh>Semana</UiTh>
              <UiTh>Pagó el</UiTh>
              <UiTh align="right">Adeudado</UiTh>
              <UiTh align="right">Pagado</UiTh>
              <UiTh align="right">Saldo</UiTh>
              <UiTh>Método</UiTh>
              <UiTh>Estado</UiTh>
              <UiTh align="right"><span className="sr-only">Acciones</span></UiTh>
            </THead>
            <TBody>
              {payments.map((payment) =>
                editingId === payment._id ? (
                  <tr key={payment._id}>
                    <td colSpan={8} className="px-4 py-3">
                      <PaymentEditor
                        driverId={driverId}
                        weeklyAmount={weeklyAmount}
                        pendingWeeks={pendingWeeks}
                        initialValues={payment}
                        onSaved={refresh}
                        onClose={() => setEditingId(null)}
                      />
                    </td>
                  </tr>
                ) : (
                  <Tr key={payment._id}>
                    <UiTd className="whitespace-nowrap tabular">{formatDate(payment.weekStart)} – {formatDate(payment.weekEnd)}</UiTd>
                    <UiTd className="whitespace-nowrap text-ink-secondary tabular">{formatDate(payment.paymentDate)}</UiTd>
                    <UiTd align="right" className="tabular">{formatCRC(payment.amountDue)}</UiTd>
                    <UiTd align="right" className="font-medium tabular">{formatCRC(payment.amountPaid)}</UiTd>
                    <UiTd align="right" className={`tabular ${payment.remainingBalance > 0 ? 'text-overdue' : payment.remainingBalance < 0 ? 'text-paid' : 'text-ink-muted'}`}>
                      {formatCRC(payment.remainingBalance)}
                    </UiTd>
                    <UiTd className="text-ink-secondary">{PAYMENT_METHOD_LABELS[payment.method]}</UiTd>
                    <UiTd><Badge tone={paymentStatusTone(payment)}>{paymentStatusLabel(payment)}</Badge></UiTd>
                    <UiTd align="right">
                      <div className="flex justify-end gap-0.5">
                        <button type="button" onClick={() => setEditingId(payment._id)} className={iconBtn} aria-label="Editar pago" title="Editar">
                          <Pencil aria-hidden className="h-4 w-4" />
                        </button>
                        <button type="button" onClick={() => handleDelete(payment._id)} className={`${iconBtn} hover:bg-overdue-subtle hover:text-overdue`} aria-label="Eliminar pago" title="Eliminar">
                          <Trash2 aria-hidden className="h-4 w-4" />
                        </button>
                      </div>
                    </UiTd>
                  </Tr>
                ),
              )}
            </TBody>
          </Table>

          <MobileList className="lg:hidden">
            {payments.map((payment) =>
              editingId === payment._id ? (
                <MobileItem key={payment._id}>
                  <PaymentEditor
                    driverId={driverId}
                    weeklyAmount={weeklyAmount}
                    pendingWeeks={pendingWeeks}
                    initialValues={payment}
                    onSaved={refresh}
                    onClose={() => setEditingId(null)}
                  />
                </MobileItem>
              ) : (
                <MobileItem key={payment._id}>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[13px] text-ink-muted tabular">Semana {formatDate(payment.weekStart)} – {formatDate(payment.weekEnd)}</p>
                      <p className="mt-0.5 font-display text-xl font-semibold tabular">{formatCRC(payment.amountPaid)}</p>
                    </div>
                    <Badge tone={paymentStatusTone(payment)}>{paymentStatusLabel(payment)}</Badge>
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-3 border-t border-line pt-3 text-[13px] text-ink-secondary">
                    <span className="tabular">
                      {PAYMENT_METHOD_LABELS[payment.method]} · {formatDate(payment.paymentDate)}
                      {payment.remainingBalance !== 0 && (
                        <span className={payment.remainingBalance > 0 ? ' text-overdue' : ' text-paid'}> · saldo {formatCRC(payment.remainingBalance)}</span>
                      )}
                    </span>
                    <div className="flex gap-0.5">
                      <button type="button" onClick={() => setEditingId(payment._id)} className={iconBtn} aria-label="Editar pago">
                        <Pencil aria-hidden className="h-4 w-4" />
                      </button>
                      <button type="button" onClick={() => handleDelete(payment._id)} className={`${iconBtn} hover:bg-overdue-subtle hover:text-overdue`} aria-label="Eliminar pago">
                        <Trash2 aria-hidden className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </MobileItem>
              ),
            )}
          </MobileList>
        </>
      )}
    </section>
  );
}
