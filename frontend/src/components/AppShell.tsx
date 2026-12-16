'use client';

import { BarChart3, CarFront, KeyRound, LayoutDashboard, LogOut, MoreHorizontal, Users } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { clearToken } from '@/lib/auth';
import { cn } from './ui/cn';
import { DialogProvider } from './ui/Dialog';

const NAV_ITEMS = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/vehiculos', label: 'Vehículos', icon: CarFront },
  { href: '/conductores', label: 'Conductores', icon: Users },
  { href: '/estadisticas', label: 'Estadísticas', icon: BarChart3 },
];

function Logo({ className }: { className?: string }) {
  return (
    <Link href="/dashboard" className={cn('flex items-center gap-2.5', className)}>
      <span className="flex h-8 w-8 items-center justify-center rounded-token-md bg-plate text-white">
        <CarFront aria-hidden className="h-[18px] w-[18px]" />
      </span>
      <span className="font-display text-[22px] font-bold leading-none tracking-tight">RideFleet</span>
    </Link>
  );
}

/**
 * Estructura de todas las pantallas privadas. Escritorio: menú lateral fijo
 * (asfalto). Celular: barra superior con la cuenta y pestañas abajo, al
 * alcance del pulgar — el dueño usa la app sobre todo desde el teléfono.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [accountOpen, setAccountOpen] = useState(false);
  const accountRef = useRef<HTMLDivElement>(null);

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  function logout() {
    setAccountOpen(false);
    clearToken();
    router.replace('/login');
  }

  useEffect(() => {
    if (!accountOpen) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !accountRef.current?.contains(e.target as Node)) setAccountOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [accountOpen]);

  return (
    <DialogProvider>
    <div className="min-h-screen bg-canvas">
      {/* Escritorio: menú lateral */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[248px] flex-col bg-asphalt text-asphalt-ink lg:flex">
        <div className="px-5 pt-6 pb-8">
          <Logo className="text-white" />
        </div>
        <nav aria-label="Principal" className="flex-1 space-y-1 px-3">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active = isActive(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'relative flex items-center gap-3 rounded-token-md px-3 py-2.5 text-sm font-medium transition-colors',
                  active ? 'bg-asphalt-raised text-white' : 'text-asphalt-muted hover:bg-asphalt-raised/60 hover:text-white',
                )}
              >
                {active && <span aria-hidden className="absolute inset-y-2 left-0 w-[3px] rounded-full bg-plate" />}
                <Icon aria-hidden className="h-[18px] w-[18px]" />
                {label}
              </Link>
            );
          })}
        </nav>
        <div className="space-y-1 border-t border-asphalt-line px-3 py-4">
          <Link
            href="/cambiar-contrasena"
            className="flex items-center gap-3 rounded-token-md px-3 py-2 text-sm text-asphalt-muted transition-colors hover:bg-asphalt-raised/60 hover:text-white"
          >
            <KeyRound aria-hidden className="h-[18px] w-[18px]" />
            Cambiar contraseña
          </Link>
          <button
            type="button"
            onClick={logout}
            className="flex w-full items-center gap-3 rounded-token-md px-3 py-2 text-sm text-asphalt-muted transition-colors hover:bg-asphalt-raised/60 hover:text-white"
          >
            <LogOut aria-hidden className="h-[18px] w-[18px]" />
            Cerrar sesión
          </button>
        </div>
      </aside>

      {/* Celular y tablet: barra superior */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-surface/90 px-4 backdrop-blur lg:hidden">
        <Logo className="text-ink" />
        <div ref={accountRef} className="relative">
          <button
            type="button"
            onClick={() => setAccountOpen((v) => !v)}
            aria-label="Cuenta"
            aria-expanded={accountOpen}
            className="flex h-9 w-9 items-center justify-center rounded-token-md text-ink-secondary hover:bg-surface-hover"
          >
            <MoreHorizontal aria-hidden className="h-5 w-5" />
          </button>
          {accountOpen && (
            <div className="absolute right-0 mt-2 w-56 overflow-hidden rounded-token-lg border border-line bg-surface py-1 shadow-token-lg">
              <Link href="/cambiar-contrasena" onClick={() => setAccountOpen(false)} className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-ink hover:bg-surface-hover">
                <KeyRound aria-hidden className="h-4 w-4 text-ink-muted" />
                Cambiar contraseña
              </Link>
              <button type="button" onClick={logout} className="flex w-full items-center gap-2.5 px-4 py-2.5 text-sm text-ink hover:bg-surface-hover">
                <LogOut aria-hidden className="h-4 w-4 text-ink-muted" />
                Cerrar sesión
              </button>
            </div>
          )}
        </div>
      </header>

      <div className="pb-24 lg:pb-0 lg:pl-[248px]">{children}</div>

      {/* Celular y tablet: pestañas inferiores */}
      <nav
        aria-label="Principal"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
      >
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const active = isActive(href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? 'page' : undefined}
              className={cn('flex flex-col items-center gap-1 pt-2.5 pb-2 text-[11px] font-medium', active ? 'text-plate' : 'text-ink-muted')}
            >
              <Icon aria-hidden className="h-5 w-5" strokeWidth={active ? 2.25 : 1.75} />
              {label}
            </Link>
          );
        })}
      </nav>
    </div>
    </DialogProvider>
  );
}
