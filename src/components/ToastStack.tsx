import React from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useSkillSwap } from '../context/SkillSwapContext';

export const ToastStack: React.FC = () => {
  const { toasts, dismissToast } = useSkillSwap();

  return (
    <div
      className="fixed bottom-5 right-5 lg:right-8 z-50 flex flex-col gap-2.5 w-[min(390px,calc(100vw-2.5rem))]"
      role="region"
      aria-label="Notifications"
      aria-live="polite"
    >
      <AnimatePresence>
        {toasts.map((toast) => {
          const isSuccess = toast.kind === 'success';
          const isError = toast.kind === 'error';
          return (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 14, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.97 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className={`flex items-start gap-3 rounded-2xl p-4 shadow-xl transition-colors ${
                isSuccess
                  ? 'bg-white dark:bg-[#151D17] ring-1 ring-[#91E51C]/50 dark:ring-[#B7FF35]/30 text-[var(--text-primary)]'
                  : isError
                    ? 'bg-white dark:bg-[#211317] ring-1 ring-rose-500/40 text-[var(--text-primary)]'
                    : 'bg-white dark:bg-[#171B26] ring-1 ring-[var(--border-subtle)] text-[var(--text-primary)]'
              }`}
            >
              <div className="mt-0.5 shrink-0">
                {isSuccess ? (
                  <CheckCircle2 className="h-4 w-4 text-[#477A00] dark:text-[#B7FF35]" />
                ) : isError ? (
                  <AlertCircle className="h-4 w-4 text-rose-500 dark:text-rose-400" />
                ) : (
                  <Info className="h-4 w-4 text-[var(--text-secondary)]" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-display text-sm font-bold leading-snug">{toast.title}</p>
                {toast.detail && (
                  <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {toast.detail}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                className="shrink-0 rounded-lg p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                aria-label="Dismiss notification"
              >
                <X className="h-4 w-4" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
};
