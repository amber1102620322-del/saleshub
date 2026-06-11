import { History } from 'lucide-react'

export interface DetailChangeRecordMetaItem {
  label: string
  value: string
  full?: boolean
}

export interface DetailChangeRecordItem {
  id: string
  title: string
  time: string
  content: string
  source: 'system' | 'manual'
  meta?: DetailChangeRecordMetaItem[]
}

interface DetailChangeRecordsProps {
  records: DetailChangeRecordItem[]
  embedded?: boolean
  emptyText?: string
}

export function DetailChangeRecords({
  records,
  embedded = false,
  emptyText = '暂无变更记录',
}: DetailChangeRecordsProps) {
  const body = (
    <>
      <div className="detail-section-title">
        <History size={18} />
        <span>变更记录</span>
      </div>
      {records.length > 0 ? (
        <div className="timeline-list">
          {records.map((item) => (
            <article key={item.id} className="timeline-item">
              <div className="timeline-marker">
                <span className={`timeline-marker-dot is-${item.source}`} />
              </div>
              <div className="timeline-card">
                <div className="timeline-content-box">
                  <div className="timeline-content-copy">{item.content}</div>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="table-empty">
          <strong>{emptyText}</strong>
        </div>
      )}
    </>
  )

  if (embedded) {
    return body
  }

  return (
    <div className="detail-report-card">
      {body}
    </div>
  )
}
