'use client';

import { BackLink } from '@/components/ui/BackLink';
import { AuthGuard } from '@/components/AuthGuard';
import { VehicleForm } from '@/components/VehicleForm';
import { createVehicle } from '@/lib/vehicles';

function NewVehicleContent() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:px-10 lg:py-10">
      <BackLink href={'/vehiculos'}>Flota</BackLink>
      <h1 className="mb-6 font-display text-[2rem] font-bold leading-none tracking-tight text-ink sm:text-[2.5rem]">
        Nuevo vehículo
      </h1>
      <VehicleForm onSubmit={createVehicle} submitLabel="Crear vehículo" />
    </main>
  );
}

export default function NewVehiclePage() {
  return (
    <AuthGuard>
      <NewVehicleContent />
    </AuthGuard>
  );
}
