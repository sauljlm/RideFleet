'use client';

import { BackLink } from '@/components/ui/BackLink';
import { AuthGuard } from '@/components/AuthGuard';
import { DriverForm } from '@/components/DriverForm';
import { createDriver } from '@/lib/drivers';

function NewDriverContent() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:px-10 lg:py-10">
      <BackLink href={'/conductores'}>Conductores</BackLink>
      <h1 className="mb-2 font-display text-[2rem] font-bold leading-none tracking-tight text-ink sm:text-[2.5rem]">
        Nuevo conductor
      </h1>
      <p className="mb-6 text-sm text-ink-muted">
        Después de crear el conductor podrás subir su foto y las fotos del
        contrato.
      </p>
      <DriverForm
        onSubmit={createDriver}
        submitLabel="Crear conductor"
        onSuccessRedirect={(id) => `/conductores/${id}/editar`}
      />
    </main>
  );
}

export default function NewDriverPage() {
  return (
    <AuthGuard>
      <NewDriverContent />
    </AuthGuard>
  );
}
