import { useEffect } from 'react'
import { AlertCircle, CheckCircle2, TriangleAlert, X } from 'lucide-react'
import { useAppStore } from '@/store/useAppStore'
import type { ToastItem } from '@/types/app'

function ToastCard({ item }: { item: ToastItem }) {
  const dismissToast = useAppStore((state) => state.dismissToast)

  useEffect(() => {
    const timer = window.setTimeout(() => dismissToast(item.id), item.duration)
    return () => window.clearTimeout(timer)
  }, [dismissToast, item.duration, item.id])

  return (
    <div
      className={`toast toast-${item.type}`}
      role={item.type === 'error' ? 'alert' : 'status'}
      aria-live={item.type === 'error' ? 'assertive' : 'polite'}
    >
      <div className="toast-main">
        {item.type === 'success' && <CheckCircle2 size={18} />}
        {item.type === 'error' && <AlertCircle size={18} />}
        {item.type === 'warning' && <TriangleAlert size={18} />}
        <span>{item.message}</span>
      </div>
      <button type="button" className="toast-close" onClick={() => dismissToast(item.id)} aria-label="关闭提示">
        <X size={16} />
      </button>
    </div>
  )
}

export function ToastViewport() {
  const toasts = useAppStore((state) => state.toasts)

  return (
    <div className="toast-viewport" aria-live="polite" aria-atomic="true">
      {toasts.map((item) => <ToastCard key={item.id} item={item} />)}
    </div>
  )
}
