import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';

export type DriverDocument = HydratedDocument<Driver>;

export enum DriverStatus {
  ACTIVO = 'activo',
  INACTIVO = 'inactivo',
  SUSPENDIDO = 'suspendido',
}

@Schema({ timestamps: true })
export class Driver {
  @Prop({
    type: SchemaTypes.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  })
  ownerId: Types.ObjectId;

  @Prop({ required: true, trim: true })
  fullName: string;

  @Prop({ required: true, trim: true })
  idNumber: string;

  @Prop({ required: true, trim: true })
  phone: string;

  @Prop({ trim: true })
  email?: string;

  @Prop({ trim: true })
  address?: string;

  @Prop({ type: String, default: null })
  photo: string | null;

  @Prop({ type: [String], default: [] })
  contractPhotos: string[];

  @Prop({ required: true })
  contractStartDate: Date;

  @Prop({ required: true, min: 0 })
  weeklyAmount: number;

  @Prop({ required: true, min: 0, max: 6 })
  weekStartDay: number;

  /**
   * Historial de cambios del día de pago, del más viejo al más nuevo. Las
   * semanas anteriores a cada cambio se siguen armando con el día de antes
   * para que sus pagos no queden huérfanos (ver ledger.util). Lo administra
   * el backend al cambiar `weekStartDay`; no se edita desde la API.
   */
  @Prop({
    type: [
      {
        _id: false,
        previousWeekStartDay: { type: Number, required: true, min: 0, max: 6 },
        effectiveFrom: { type: Date, required: true },
      },
    ],
    default: [],
  })
  paymentDayChanges: { previousWeekStartDay: number; effectiveFrom: Date }[];

  @Prop({ min: 0 })
  deposit?: number;

  /**
   * Si es true, la primera semana de contrato (la que contiene
   * contractStartDate) se considera cubierta por el depósito: no se espera
   * pago de renta esa semana, y no debe marcarse como atrasada.
   */
  @Prop({ type: Boolean, default: false })
  depositCoversFirstWeek: boolean;

  @Prop({
    type: String,
    enum: DriverStatus,
    default: DriverStatus.ACTIVO,
  })
  status: DriverStatus;
}

export const DriverSchema = SchemaFactory.createForClass(Driver);

// La cédula/identificación es única dentro de los conductores de cada
// usuario, no a nivel global: dos cuentas distintas pueden registrar al
// mismo conductor.
DriverSchema.index({ ownerId: 1, idNumber: 1 }, { unique: true });
