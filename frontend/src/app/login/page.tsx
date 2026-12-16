'use client';

import { AuthLayout } from '@/components/AuthLayout';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useEffect, useState } from 'react';
import { ApiError, apiPost } from '@/lib/api';
import { getToken, saveToken } from '@/lib/auth';

interface LoginResponse {
  accessToken: string;
  user: { id: string; username: string };
}

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (getToken()) {
      router.replace('/dashboard');
    }
  }, [router]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const data = await apiPost<LoginResponse>('/auth/login', {
        username,
        password,
      });
      saveToken(data.accessToken);
      router.replace('/dashboard');
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'No se pudo iniciar sesión',
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout>
      <div>
        <h1 className="mb-6 font-display text-[2.25rem] font-bold leading-none tracking-tight text-ink">
          Ingresar
        </h1>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="username"
              className="mb-1 block text-sm font-medium text-ink-secondary"
            >
              Usuario
            </label>
            <input
              id="username"
              type="text"
              required
              autoFocus
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="input"
            />
          </div>
          <div>
            <label
              htmlFor="password"
              className="mb-1 block text-sm font-medium text-ink-secondary"
            >
              Contraseña
            </label>
            <div className="flex gap-2">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input min-w-0"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="shrink-0 rounded-token-md border border-line-strong px-3 py-2 text-sm font-medium text-ink-secondary hover:bg-surface-hover"
              >
                {showPassword ? 'Ocultar' : 'Mostrar'}
              </button>
            </div>
          </div>
          {error && <p className="text-sm text-overdue">{error}</p>}
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-token-md bg-asphalt px-4 py-2 text-sm font-medium text-white hover:bg-asphalt-raised disabled:opacity-50"
          >
            {loading ? 'Ingresando…' : 'Ingresar'}
          </button>
        </form>
        <div className="mt-4 flex flex-col items-center gap-2 text-sm text-ink-secondary">
          <Link
            href="/recuperar-contrasena"
            className="font-medium text-ink hover:underline"
          >
            ¿Olvidaste tu contraseña?
          </Link>
          <p>
            ¿No tienes cuenta?{' '}
            <Link
              href="/registro"
              className="font-medium text-ink hover:underline"
            >
              Regístrate
            </Link>
          </p>
        </div>
      </div>
    </AuthLayout>
  );
}
