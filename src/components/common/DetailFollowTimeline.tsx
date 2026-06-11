import type { ReactNode } from 'react'
import { Upload } from 'lucide-react'
import type { FollowRecord, FollowRecordRawEntry, FollowRecordSpeakerRole } from '@/types/app'
import { formatServerTimestamp, SERVER_NOW } from '@/utils/date'

export type DetailFollowViewMode = 'summary' | 'raw'
export type DetailFollowRawRole = FollowRecordSpeakerRole | 'manual' | null | undefined

interface DetailFollowTimelineProps<TRecord extends FollowRecord = FollowRecord> {
  title?: string
  records: TRecord[]
  fallbackUpdatedAt?: string
  viewMode: DetailFollowViewMode
  onViewModeChange: (mode: DetailFollowViewMode) => void
  expandedRecordIds: string[]
  onToggleRecordExpand: (recordId: string) => void
  action?: ReactNode
  headerFilters?: ReactNode
  emptyTitle?: string
  emptyDescription?: string
  renderRecordPrefix?: (record: TRecord) => ReactNode
  renderRecordHeaderRight?: (record: TRecord) => ReactNode
  renderRecordBodyTop?: (record: TRecord) => ReactNode
  resolveRawEntryRole?: (record: TRecord, entry: FollowRecordRawEntry) => DetailFollowRawRole
}

export function DetailFollowTimeline<TRecord extends FollowRecord = FollowRecord>({
  title = '跟进动态',
  records,
  fallbackUpdatedAt = '',
  viewMode,
  onViewModeChange,
  expandedRecordIds,
  onToggleRecordExpand,
  action,
  headerFilters,
  emptyTitle = '暂无跟进记录',
  emptyDescription = '当前还没有同步或人工写入的跟进动态。',
  renderRecordPrefix,
  renderRecordHeaderRight,
  renderRecordBodyTop,
  resolveRawEntryRole,
}: DetailFollowTimelineProps<TRecord>) {
  const latestUpdatedAt = getLatestTimelineUpdatedAt(records, fallbackUpdatedAt)

  return (
    <section className="detail-timeline-card">
      <div className="detail-timeline-header">
        <div className="detail-section-title">
          <span>{title}</span>
          {latestUpdatedAt && (
            <span className="detail-section-meta-text">
              {`更新时间 ${formatServerTimestamp(latestUpdatedAt, SERVER_NOW)}`}
            </span>
          )}
        </div>
        <div className="detail-timeline-actions">
          <span className="count-tag">共 {records.length} 条</span>
          <div className="detail-view-switch">
            <button type="button" className={viewMode === 'summary' ? 'is-active' : ''} onClick={() => onViewModeChange('summary')}>AI 总结</button>
            <button type="button" className={viewMode === 'raw' ? 'is-active' : ''} onClick={() => onViewModeChange('raw')}>原始记录</button>
          </div>
          {action}
        </div>
      </div>

      {headerFilters}

      <div className="timeline-list">
        {records.length === 0 && (
          <div className="timeline-empty-panel">
            <strong>{emptyTitle}</strong>
            <p>{emptyDescription}</p>
          </div>
        )}
        {records.map((record) => {
          const expanded = expandedRecordIds.includes(record.id) || viewMode === 'raw'
          const rawEntries = expanded ? record.rawEntries : record.rawEntries.slice(0, 4)
          return (
            <article key={record.id} className="timeline-item">
              <div className="timeline-marker">
                <span className={`timeline-marker-dot is-${record.source}`} />
              </div>
              <div className="timeline-card">
                <div className="timeline-card-header">
                  <div className="timeline-title-wrap">
                    {renderRecordPrefix?.(record)}
                    <span className={`timeline-source-tag is-${record.source}`}>{record.source === 'system' ? '系统' : '人工'}</span>
                    <span className="timeline-title">{record.title}</span>
                  </div>
                  <div className="timeline-header-right">
                    {renderRecordHeaderRight?.(record)}
                  </div>
                </div>

                {viewMode === 'summary' && (
                  <div className="timeline-summary-box">
                    <span className="timeline-summary-label">AI 总结</span>
                    <span className="timeline-summary-copy">{record.summary || '暂无 AI 摘要'}</span>
                  </div>
                )}

                <div className="timeline-content-box">
                  {renderRecordBodyTop?.(record)}

                  {record.attachments.length > 0 && (
                    <div className="timeline-attachment-row">
                      {record.attachments.map((attachment) => (
                        <span key={attachment.id} className="timeline-attachment-chip">
                          <Upload size={12} />
                          {attachment.name}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="timeline-raw-list">
                    {rawEntries.length === 0 && <div className="timeline-empty-state">暂无原始聊天记录</div>}
                    {rawEntries.map((entry) => {
                      const role = resolveRawEntryRole ? resolveRawEntryRole(record, entry) : getDefaultRawRole(record, entry)
                      return (
                        <div key={entry.id} className="timeline-raw-entry">
                          <div className="timeline-raw-line">
                            {role && <span className={`timeline-raw-tag is-${role}`}>{getRawRoleText(role)}</span>}
                            <span className="timeline-raw-time">【{formatServerTimestamp(entry.time, SERVER_NOW)}】</span>
                            <span className="timeline-raw-speaker">{entry.speaker}：</span>
                            <div className="timeline-raw-content">{entry.content}</div>
                          </div>
                        </div>
                      )
                    })}
                  </div>

                  {record.rawEntries.length > 4 && viewMode !== 'raw' && (
                    <button type="button" className="timeline-expand-btn" onClick={() => onToggleRecordExpand(record.id)}>
                      {expanded ? '收起原始记录' : `展开全部 ${record.rawEntries.length} 条原始记录`}
                    </button>
                  )}
                </div>
              </div>
            </article>
          )
        })}
      </div>
    </section>
  )
}

function getLatestTimelineUpdatedAt(records: FollowRecord[], fallbackUpdatedAt: string) {
  const latestSystemSyncRecord = records
    .filter((record) => record.source === 'system' && record.type === 'text_sync' && record.rawEntries.length > 0)
    .slice()
    .sort((left, right) => new Date(right.eventTime).getTime() - new Date(left.eventTime).getTime())[0]

  return latestSystemSyncRecord?.eventTime || fallbackUpdatedAt
}

function getDefaultRawRole(record: FollowRecord, entry: FollowRecordRawEntry): DetailFollowRawRole {
  if (record.source === 'manual') {
    return 'manual'
  }
  return entry.speakerRole ?? null
}

function getRawRoleText(role: Exclude<DetailFollowRawRole, null | undefined>) {
  if (role === 'manual') {
    return '人工'
  }
  return role === 'internal' ? '祥承' : '客户'
}
