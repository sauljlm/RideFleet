'use client';

import { AlertTriangle, Info } from 'lucide-react';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { buttonClass } from './Button';
import { cn } from './cn';

/*
 * Reemplazo de window.confirm / window.alert con el diseño de la app.
 * Usa <dialog> nativo con showModal(): el navegador ya da foco atrapado,
 * cierre con Escape, fondo inerte y el rol correcto para lectores de
 * pantalla, así que no hace falta reimplementarlo. Se usa como promesa:
 *   if (!(await confirm({ title: '¿Eliminar…?', confirmLabel: 'Eliminar' }))) return;
 */

type ConfirmOptions = {
  title: string;
  description?: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: 'danger' | 'default';
};
type NoticeOptions = { title: string; description?: ReactNode; tone?: 'error' | 'info' };

type Request =
  | { kind: 'confirm'; options: ConfirmOptions; resolve: (ok: boolean) => void }
  | { kind: 'notice'; options: NoticeOptions; resolve: () => void };

type DialogApi = {
  confirm: (options: ConfirmOptions) => Promise<boolean>;
  notify: (options: NoticeOptions) => Promise<void>;
};

const DialogContext = createContext<DialogApi | null>(null);

export function DialogProvider({ children }: { children: ReactNode }) {
  const [request, setRequest] = useState<Request | null>(null);
  const ref = useRef<HTMLDialogElement>(null);

  const confirm = useCallback(
    (options: ConfirmOptions) => new Promise<boolean>((resolve) => setRequest({ kind: 'confirm', options, resolve })),
    [],
  );
  const notify = useCallback(
    (options: NoticeOptions) => new Promise<void>((resolve) => setRequest({ kind: 'notice', options, resolve })),
    [],
  );

  useEffect(() => {
    const dialog = ref.current;
    if (request && dialog && !dialog.open) dialog.showModal();
  }, [request]);

  function finish(ok: boolean) {
    if (!request) return;
    ref.current?.close();
    if (request.kind === 'confirm') request.resolve(ok);
    else request.resolve();
    setRequest(null);
  }

  const danger = request?.kind === 'confirm' ? request.options.tone === 'danger' : request?.options.tone === 'error';
  const Icon = danger ? AlertTriangle : Info;

  return (
    <DialogContext.Provider value={{ confirm, notify }}>
      {children}
      <dialog
        ref={ref}
        aria-labelledby="app-dialog-title"
        aria-describedby={request?.options.description ? 'app-dialog-description' : undefined}
        // Escape cierra el diálogo nativo: equivale a cancelar.
        onCancel={(e) => {
          e.preventDefault();
          finish(false);
        }}
        // Clic en el fondo (fuera del panel) también cancela.
        onClick={(e) => {
          if (e.target === ref.current) finish(false);
        }}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-token-lg border border-line bg-surface p-0 text-ink shadow-token-lg backdrop:bg-asphalt/50 backdrop:backdrop-blur-[2px]"
      >
        {request && (
          <div className="p-6">
            <div className="flex gap-4">
              <span
                aria-hidden
                className={cn(
                  'flex h-10 w-10 shrink-0 items-center justify-center rounded-full',
                  danger ? 'bg-overdue-subtle text-overdue' : 'bg-plate-subtle text-plate',
                )}
              >
                <Icon className="h-5 w-5" />
              </span>
              <div className="min-w-0 pt-1">
                <h2 id="app-dialog-title" className="font-display text-xl font-semibold leading-tight">
                  {request.options.title}
                </h2>
                {request.options.description && (
                  <div id="app-dialog-description" className="mt-2 text-sm text-ink-secondary">
                    {request.options.description}
                  </div>
                )}
              </div>
            </div>
            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              {request.kind === 'confirm' ? (
                <>
                  <button type="button" onClick={() => finish(false)} className={buttonClass('secondary')} autoFocus>
                    {request.options.cancelLabel ?? 'Cancelar'}
                  </button>
                  <button
                    type="button"
                    onClick={() => finish(true)}
                    className={cn(
                      'inline-flex h-10 items-center justify-center rounded-token-md px-4 text-sm font-medium text-white shadow-token-sm transition-colors',
                      danger ? 'bg-overdue hover:bg-overdue/90' : 'bg-asphalt hover:bg-asphalt-raised',
                    )}
                  >
                    {request.options.confirmLabel}
                  </button>
                </>
              ) : (
                <button type="button" onClick={() => finish(true)} className={buttonClass('primary')} autoFocus>
                  Entendido
                </button>
              )}
            </div>
          </div>
        )}
      </dialog>
    </DialogContext.Provider>
  );
}

export function useDialog(): DialogApi {
  const api = useContext(DialogContext);
  if (!api) throw new Error('useDialog debe usarse dentro de DialogProvider');
  return api;
}
