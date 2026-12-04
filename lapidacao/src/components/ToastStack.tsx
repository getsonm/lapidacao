import {AnimatePresence, motion} from 'motion/react';
import {CheckCircle2, Lock, X} from 'lucide-react';

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant?: 'default' | 'lock' | 'success';
  actionLabel?: string;
  onAction?: () => void;
}

interface ToastStackProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export function ToastStack({toasts, onDismiss}: ToastStackProps) {
  return (
    <div
      aria-live="polite"
      aria-label="Notificações da plataforma"
      className="pointer-events-none fixed bottom-5 right-5 z-50 flex w-full max-w-sm flex-col gap-2.5 px-4 sm:px-0"
    >
      <AnimatePresence initial={false}>
        {toasts.map((toast, idx) => {
          const isFront = idx === toasts.length - 1;
          return (
            <motion.div
              key={toast.id}
              layout
              initial={{opacity: 0, y: 18, scale: 0.96}}
              animate={{
                opacity: 1,
                y: 0,
                scale: isFront ? 1 : 0.98,
              }}
              exit={{opacity: 0, y: 10, scale: 0.96}}
              transition={{
                duration: 0.22,
                ease: [0.23, 1, 0.32, 1],
              }}
              drag="x"
              dragConstraints={{left: 0, right: 120}}
              dragElastic={0.18}
              onDragEnd={(_e, info) => {
                if (info.offset.x > 65 || info.velocity.x > 300) {
                  onDismiss(toast.id);
                }
              }}
              className="pointer-events-auto flex items-start gap-3 rounded-xl border border-[#E7E1D8] bg-[#FFFFFF]/95 p-4 shadow-lg backdrop-blur-sm"
            >
              <div className="mt-0.5 shrink-0">
                {toast.variant === 'lock' ? (
                  <Lock className="h-4 w-4 text-[#9A742E]" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 text-[#6B1D2F]" aria-hidden="true" />
                )}
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-[#18181B]">{toast.title}</p>
                {toast.description && (
                  <p className="mt-0.5 text-xs text-[#52525B]">{toast.description}</p>
                )}
                {toast.actionLabel && toast.onAction && (
                  <button
                    type="button"
                    onClick={() => {
                      toast.onAction?.();
                      onDismiss(toast.id);
                    }}
                    className="tactile-btn mt-2 inline-flex text-xs font-semibold text-[#6B1D2F] hover:underline cursor-pointer"
                  >
                    {toast.actionLabel}
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => onDismiss(toast.id)}
                aria-label="Fechar aviso"
                className="tactile-btn shrink-0 rounded-md p-1 text-[#71717A] hover:bg-[#F3EFE9] hover:text-[#18181B] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
