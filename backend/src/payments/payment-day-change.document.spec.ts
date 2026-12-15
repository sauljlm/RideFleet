import { model, Types } from 'mongoose';
import { Driver, DriverSchema } from '../drivers/schemas/driver.schema';
import { planPaymentDayChange } from './ledger.util';

/**
 * Regresión: DriversService.update le pasa a planPaymentDayChange el
 * documento de Mongoose que devuelve findOne, no un objeto plano. Las
 * pruebas de ledger.util usan objetos planos, así que no veían que copiar el
 * documento con `{ ...driver }` pierde sus campos (viven en `_doc`): la fecha
 * de inicio del contrato quedaba `undefined`, `effectiveFrom` salía como
 * fecha inválida y Mongoose lo rechazaba con un CastError ("El identificador
 * proporcionado no es válido" en la interfaz).
 */
describe('planPaymentDayChange con un documento de Mongoose', () => {
  const DriverModel = model(Driver.name + 'PlanSpec', DriverSchema);

  const driverDoc = (overrides: Record<string, unknown> = {}) =>
    new DriverModel({
      ownerId: new Types.ObjectId(),
      fullName: 'Ana Prueba',
      idNumber: '1-1111-1111',
      phone: '8888-8888',
      contractStartDate: new Date('2026-10-05T00:00:00Z'), // lunes
      weeklyAmount: 100000,
      weekStartDay: 1, // lunes
      ...overrides,
    });

  const today = new Date('2026-12-15T00:00:00Z'); // martes

  it('devuelve un cambio con una fecha efectiva válida', () => {
    const changes = planPaymentDayChange(
      driverDoc(),
      5,
      new Date('2026-12-14T00:00:00Z'),
      today,
    );

    expect(changes).toHaveLength(1);
    const [change] = changes;
    expect(change.previousWeekStartDay).toBe(1);
    expect(change.effectiveFrom).toBeInstanceOf(Date);
    expect(Number.isNaN(change.effectiveFrom.getTime())).toBe(false);
    // Primera semana con el día nuevo: el viernes después de la semana pagada.
    expect(change.effectiveFrom.toISOString()).toBe('2026-12-25T00:00:00.000Z');
    expect(change.effectiveFrom.getUTCDay()).toBe(5);
  });

  it('el resultado se puede guardar en el documento sin CastError', () => {
    const doc = driverDoc();
    doc.paymentDayChanges = planPaymentDayChange(doc, 5, null, today);
    doc.weekStartDay = 5;
    expect(doc.validateSync()).toBeUndefined();
  });

  it('respeta los cambios previos guardados en el documento', () => {
    const doc = driverDoc({
      weekStartDay: 3,
      paymentDayChanges: [
        {
          previousWeekStartDay: 1,
          effectiveFrom: new Date('2026-11-04T00:00:00Z'),
        },
      ],
    });
    const changes = planPaymentDayChange(
      doc,
      5,
      new Date('2026-12-09T00:00:00Z'),
      today,
    );

    expect(changes).toHaveLength(2);
    expect(changes[0].previousWeekStartDay).toBe(1);
    expect(changes[1].previousWeekStartDay).toBe(3);
    expect(Number.isNaN(changes[1].effectiveFrom.getTime())).toBe(false);
  });
});
