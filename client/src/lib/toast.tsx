import { AnimatePresence, motion } from 'motion/react';
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router';

interface Toast {
  id: number;
  text: string;
  tone: 'info' | 'error';
  to?: string;
}
type Show = (text: string, options?: { tone?: Toast['tone']; to?: string }) => void;
const ToastContext = createContext<Show>(() => {});
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);

  const show = useCallback<Show>((text, { tone = 'info', to } = {}) => {
    const id = nextId.current++;
    setToasts((list) => [...list.slice(-2), { id, text, tone, to }]);
    setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), tone === 'error' ? 7000 : 4500);
  }, []);

  return (
    <ToastContext value={show}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-20 z-50 flex flex-col items-center gap-2 sm:top-5 sm:right-5 sm:bottom-auto sm:left-auto sm:items-end">
        <AnimatePresence>
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              layout
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className={`pointer-events-auto max-w-sm rounded-lg px-4 py-3 text-base shadow-lg ${toast.tone === 'error' ? 'bg-urgent-soft text-urgent' : 'bg-ink text-page'}`}
            >
              {toast.text}
              {toast.to && <Link to={toast.to} className="ml-3 font-semibold underline underline-offset-4">Open</Link>}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext>
  );
}
