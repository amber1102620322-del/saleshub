import type { ReactNode } from 'react'
import { X } from 'lucide-react'

interface DialogProps {
  open: boolean
  title: string
  onClose: () => void
  footer: ReactNode
  children: ReactNode
  panelClassName?: string
  bodyClassName?: string
  overlayClassName?: string
}

export function Dialog({
  open,
  title,
  onClose,
  footer,
  children,
  panelClassName = '',
  bodyClassName = '',
  overlayClassName = '',
}: DialogProps) {
  if (!open) {
    return null
  }

  const titleId = `dialog-title-${title.replace(/\s+/g, '-').toLowerCase()}`

  return (
    <div className={`dialog-overlay ${overlayClassName}`.trim()} onClick={(event) => {
      if (event.target === event.currentTarget) {
        onClose()
      }
    }}>
      <div className={`dialog-panel ${panelClassName}`.trim()} role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <div className="dialog-header">
          <h3 id={titleId} className="dialog-title">{title}</h3>
          <button type="button" className="icon-btn ghost-btn dialog-close-btn" onClick={onClose} aria-label="关闭弹窗">
            <X size={18} />
          </button>
        </div>
        <div className={`dialog-body ${bodyClassName}`.trim()}>{children}</div>
        <div className="dialog-footer">{footer}</div>
      </div>
    </div>
  )
}
