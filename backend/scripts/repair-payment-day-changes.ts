import 'dotenv/config';
import mongoose from 'mongoose';
import { Driver, DriverSchema } from '../src/drivers/schemas/driver.schema';
import {
  buildLedger,
  LedgerDriver,
  LedgerPayment,
  PaymentDayChange,
} from '../src/payments/ledger.util';
import { Payment, PaymentSchema } from '../src/payments/schemas/payment.schema';
import { getTodayUTC, getWeekRange } from '../src/payments/week-range.util';

/**
 * Repara a los conductores a los que se les cambió el día de pago antes de
 * que existiera `paymentDayChanges`. Ese cambio rearmaba todo el calendario
 * con el día nuevo, así que sus pagos (guardados con el `weekStart` del día
 * viejo) quedaban sin semana y todas las semanas salían "sin pagar".
 *
 * No toca ningún pago. Deduce el historial de días a partir de en qué día
 * de la semana cae el `weekStart` de cada pago, y le agrega al conductor los
 * cambios de día con la misma regla que se usa ahora al cambiarlo: la
 * semana nueva arranca el primer día nuevo después de la última semana
 * pagada con el día viejo.
 *
 * Por defecto solo reporta. Pasar --apply para escribir.
 *
 *   npm run repair:payment-day            # informe, no escribe nada
 *   npm run repair:payment-day -- --apply # aplica los cambios
 */

const DAYS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const iso = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * ONE_DAY_MS);

/** Primer `day` en `date` o después. */
function firstOnOrAfter(date: Date, day: number): Date {
  return getWeekRange(addDays(date, 6), day).weekStart;
}

function inferChanges(
  currentDay: number,
  weekStarts: Date[],
): PaymentDayChange[] {
  // Tramos consecutivos de pagos que caen en el mismo día de la semana.
  const segments: { day: number; first: Date; last: Date }[] = [];
  for (const weekStart of weekStarts) {
    const day = weekStart.getUTCDay();
    const segment = segments[segments.length - 1];
    if (segment && segment.day === day) segment.last = weekStart;
    else segments.push({ day, first: weekStart, last: weekStart });
  }

  const changes: PaymentDayChange[] = [];
  segments.forEach((segment, index) => {
    const nextSegment = segments[index + 1];
    const nextDay = nextSegment ? nextSegment.day : currentDay;
    if (nextDay === segment.day) return;
    let effectiveFrom = firstOnOrAfter(addDays(segment.last, 7), nextDay);
    if (nextSegment && nextSegment.first.getTime() < effectiveFrom.getTime()) {
      effectiveFrom = nextSegment.first;
    }
    changes.push({ previousWeekStartDay: segment.day, effectiveFrom });
  });
  return changes;
}

async function main() {
  const { MONGODB_URI } = process.env;
  if (!MONGODB_URI) {
    throw new Error('Falta la variable de entorno MONGODB_URI');
  }

  const apply = process.argv.includes('--apply');
  await mongoose.connect(MONGODB_URI);
  console.log(
    `Base: ${mongoose.connection.name} · modo: ${apply ? 'APLICAR' : 'solo informe'}\n`,
  );

  const DriverModel = mongoose.model(Driver.name, DriverSchema);
  const PaymentModel = mongoose.model(Payment.name, PaymentSchema);
  const today = getTodayUTC();

  let affected = 0;
  const drivers = await DriverModel.find().exec();
  for (const driver of drivers) {
    if ((driver.paymentDayChanges ?? []).length > 0) continue;

    const payments = await PaymentModel.find({ driverId: driver._id })
      .sort({ weekStart: 1 })
      .exec();
    const changes = inferChanges(
      driver.weekStartDay,
      payments.map((p) => p.weekStart),
    );
    if (changes.length === 0) continue;
    affected += 1;

    const ledgerPayments: LedgerPayment[] = payments.map((p) => ({
      id: p._id.toString(),
      weekStart: p.weekStart,
      amountPaid: p.amountPaid,
      settled: p.settled,
      weeklyAmount: p.weeklyAmount ?? p.amountDue - p.previousBalance,
    }));
    const base: LedgerDriver = {
      contractStartDate: driver.contractStartDate,
      weekStartDay: driver.weekStartDay,
      weeklyAmount: driver.weeklyAmount,
      depositCoversFirstWeek: driver.depositCoversFirstWeek,
    };
    const before = buildLedger(base, ledgerPayments, today);
    const after = buildLedger(
      { ...base, paymentDayChanges: changes },
      ledgerPayments,
      today,
    );
    const matched = after.weeks.filter((w) => w.paymentId !== null).length;

    console.log(`${driver.fullName} (${driver._id.toString()})`);
    for (const change of changes) {
      console.log(
        `  antes pagaba los ${DAYS[change.previousWeekStartDay]}; ` +
          `cambio vigente desde ${iso(change.effectiveFrom)}`,
      );
    }
    console.log(
      `  pagos ubicados en su semana: ${matched}/${payments.length}` +
        ` · semanas atrasadas: ${before.weeksBehind} → ${after.weeksBehind}`,
    );
    if (matched < payments.length) {
      console.log('  ⚠ quedan pagos sin semana: revisar a mano');
    }

    if (apply) {
      driver.paymentDayChanges = changes;
      await driver.save();
      console.log('  ✓ guardado');
    }
    console.log();
  }

  console.log(
    affected === 0
      ? 'Ningún conductor tiene pagos con un día de pago distinto al actual.'
      : `${affected} conductor(es) afectado(s).` +
          (apply ? '' : ' Correr con --apply para guardar.'),
  );
  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error(err);
  await mongoose.disconnect();
  process.exit(1);
});
