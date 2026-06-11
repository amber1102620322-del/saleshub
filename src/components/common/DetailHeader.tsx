import { Fragment, type ReactNode } from 'react'

interface DetailHeaderProps {
  leading?: ReactNode
  title: ReactNode
  metaItems?: ReactNode[]
  actions?: ReactNode
}

export function DetailHeader({ leading, title, metaItems = [], actions }: DetailHeaderProps) {
  return (
    <section className="detail-summary-card">
      <div className="detail-summary-main">
        <div className="detail-summary-copy">
          <div className="detail-summary-title-row">
            {leading}
            <h1>{title}</h1>
          </div>

          {metaItems.length > 0 && (
            <div className="detail-summary-meta">
              {metaItems.map((item, index) => (
                <Fragment key={index}>
                  {index > 0 && <span className="detail-divider-dot" />}
                  {item}
                </Fragment>
              ))}
            </div>
          )}
        </div>
      </div>

      {actions && <div className="detail-summary-actions">{actions}</div>}
    </section>
  )
}
