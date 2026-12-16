'use client';

import { FormEvent, useState } from 'react';
import { Check, CheckCircle2, Circle, KeyRound } from 'lucide-react';
import { AuthGuard } from '@/components/AuthGuard';
import { Button } from '@/components/ui/Button';
import { ErrorText } from '@/components/ui/States';
import { ApiError } from '@/lib/api';
import { changePassword } from '@/lib/auth';

function ChangePasswordContent() {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSuccess(false);

    if (newPassword !== confirmPassword) {
      setError('La confirmación no coincide con la contraseña nueva');
      return;
    }

    setLoading(true);
    try {
      await changePassword(currentPassword, newPassword);
      setSuccess(true);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'No se pudo cambiar la contraseña',
      );
    } finally {
      setLoading(false);
    }
  }

  // Reglas a la vista mientras se escribe, en vez de enterarse al enviar.
  const rules = [
    { ok: newPassword.length >= 8, label: 'Al menos 8 caracteres' },
    { ok: newPassword.length > 0 && newPassword !== currentPassword, label: 'Distinta de la actual' },
    { ok: confirmPassword.length > 0 && confirmPassword === newPassword, label: 'Las dos contraseñas nuevas coinciden' },
  ];

  return (
    <main className="mx-auto max-w-xl px-4 py-8 sm:px-6 lg:px-10 lg:py-10">
      <div className="mb-6 flex items-center gap-4">
        <span aria-hidden className="flex h-12 w-12 shrink-0 items-center justify-center rounded-token-lg bg-asphalt text-white">
          <KeyRound className="h-6 w-6" />
        </span>
        <div>
          <h1 className="font-display text-[2rem] font-bold leading-none tracking-tight text-ink sm:text-[2.5rem]">
            Cambiar contraseña
          </h1>
          <p className="mt-1 text-sm text-ink-muted">La nueva contraseña se usa desde el próximo ingreso.</p>
        </div>
      </div>
      <form onSubmit={handleSubmit} className="space-y-4 rounded-token-lg border border-line bg-surface p-5 shadow-token-sm sm:p-6">
        <div>
          <label
            htmlFor="currentPassword"
            className="mb-1 block text-sm font-medium text-ink-secondary"
          >
            Contraseña actual
          </label>
          <input
            id="currentPassword"
            type={showPasswords ? 'text' : 'password'}
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className="input"
          />
        </div>
        <div>
          <label
            htmlFor="newPassword"
            className="mb-1 block text-sm font-medium text-ink-secondary"
          >
            Contraseña nueva
          </label>
          <input
            id="newPassword"
            type={showPasswords ? 'text' : 'password'}
            required
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="input"
          />
        </div>
        <div>
          <label
            htmlFor="confirmPassword"
            className="mb-1 block text-sm font-medium text-ink-secondary"
          >
            Confirmar contraseña nueva
          </label>
          <input
            id="confirmPassword"
            type={showPasswords ? 'text' : 'password'}
            required
            minLength={8}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="input"
          />
        </div>
        <label className="flex items-center gap-2 text-sm text-ink-secondary">
          <input
            type="checkbox"
            checked={showPasswords}
            onChange={(e) => setShowPasswords(e.target.checked)}
            className="h-4 w-4 rounded border-line-strong"
          />
          Mostrar contraseñas
        </label>

        <ul className="space-y-1.5 rounded-token-md bg-surface-sunken px-3 py-2.5 text-[13px]" aria-label="Requisitos">
          {rules.map((rule) => (
            <li key={rule.label} className={`flex items-center gap-2 ${rule.ok ? 'text-paid' : 'text-ink-muted'}`}>
              {rule.ok ? <Check aria-hidden className="h-3.5 w-3.5" /> : <Circle aria-hidden className="h-3.5 w-3.5" />}
              {rule.label}
              <span className="sr-only">{rule.ok ? '(cumplido)' : '(pendiente)'}</span>
            </li>
          ))}
        </ul>

        {error && <ErrorText>{error}</ErrorText>}
        {success && (
          <p role="status" className="flex items-center gap-2 rounded-token-md bg-paid-subtle px-3 py-2.5 text-sm font-medium text-paid">
            <CheckCircle2 aria-hidden className="h-4 w-4" />
            Contraseña actualizada.
          </p>
        )}

        <Button type="submit" disabled={loading} className="w-full">
          {loading ? 'Guardando…' : 'Cambiar contraseña'}
        </Button>
      </form>
    </main>
  );
}

export default function ChangePasswordPage() {
  return (
    <AuthGuard>
      <ChangePasswordContent />
    </AuthGuard>
  );
}
