import { useEffect, useMemo, useState } from 'react'
import { Database, LoaderCircle, Sparkles, Target } from 'lucide-react'
import { Dialog } from '@/components/common/Dialog'
import { useAppStore } from '@/store/useAppStore'
import type {
  TargetedLeadFetchParams,
  TargetedLeadFetchResultItem,
  TargetedLeadFetchResultStatus,
} from '@/types/app'
import { buildMockTargetedLeadFetchResults } from '@/utils/mock'

const industryOptions = ['零售商超', '餐饮连锁', '服饰鞋帽', '医药健康', '3C数码', '智能制造']
const companySizeOptions = ['50-99人', '100-199人', '200-499人', '500人以上']
const regionOptions = ['华东', '华南', '华北', '华中', '西南']
const channelOptions = ['企业信息平台', '招投标平台', '展会名录', '官网留资', '投流平台']

type DisplayTargetedLeadResult = TargetedLeadFetchResultItem & {
  displayStatus: TargetedLeadFetchResultStatus
}

function getIdentityKey(item: Pick<TargetedLeadFetchResultItem, 'phone' | 'company'>) {
  const phone = item.phone.trim()
  if (phone) {
    return `phone:${phone}`
  }

  const company = item.company.trim().toLowerCase()
  return company ? `company:${company}` : ''
}

function parseDemandTags(input: string) {
  return input
    .split(/[、,，\s\n]+/)
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 6)
}

function getStatusLabel(status: TargetedLeadFetchResultStatus) {
  return {
    ready: '可入库',
    duplicate: '系统已存在',
    imported: '已入库',
  }[status]
}

function buildPromptParams(prompt: string): TargetedLeadFetchParams {
  return {
    industry: industryOptions.find((item) => prompt.includes(item)) || '',
    companySize: companySizeOptions.find((item) => prompt.includes(item)) || '',
    region: regionOptions.find((item) => prompt.includes(item)) || '',
    demandTags: parseDemandTags(prompt),
    channels: channelOptions.filter((item) => prompt.includes(item)),
  }
}

export function TargetedLeadFetchDialog({
  entryButtonClassName = 'secondary-btn',
}: {
  entryButtonClassName?: string
} = {}) {
  const leads = useAppStore((state) => state.leads)
  const importTargetedLeadsToPublic = useAppStore((state) => state.importTargetedLeadsToPublic)
  const pushToast = useAppStore((state) => state.pushToast)

  const [open, setOpen] = useState(false)
  const [promptInput, setPromptInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [rawCount, setRawCount] = useState(0)
  const [cleanedCount, setCleanedCount] = useState(0)
  const [results, setResults] = useState<TargetedLeadFetchResultItem[]>([])
  const [importedIds, setImportedIds] = useState<string[]>([])
  const [selectedResultIds, setSelectedResultIds] = useState<string[]>([])

  const existingKeys = useMemo(() => {
    return new Set(
      leads.map((item) => getIdentityKey({ phone: item.phone, company: item.company })).filter(Boolean),
    )
  }, [leads])

  const displayResults = useMemo<DisplayTargetedLeadResult[]>(() => {
    return results.map((item) => {
      if (importedIds.includes(item.id)) {
        return { ...item, displayStatus: 'imported' }
      }

      if (item.status === 'duplicate' || existingKeys.has(getIdentityKey(item))) {
        return { ...item, displayStatus: 'duplicate' }
      }

      return { ...item, displayStatus: 'ready' }
    })
  }, [existingKeys, importedIds, results])

  const readyResults = useMemo(
    () => displayResults.filter((item) => item.displayStatus === 'ready'),
    [displayResults],
  )
  const selectedReadyResults = useMemo(
    () => readyResults.filter((item) => selectedResultIds.includes(item.id)),
    [readyResults, selectedResultIds],
  )
  const allReadySelected = readyResults.length > 0 && selectedReadyResults.length === readyResults.length
  const promptTemplates = useMemo(() => ([
    {
      key: 'direct',
      title: '定向搜索',
      desc: '适合常规渠道定向获取线索',
      content: `# 目标客户画像\n描述你想要的客户的画像，比如行业优先零售商超、餐饮连锁，规模优先100-499人，地域优先华东/华南，需求标签关注门店提效、私域增长。\n\n# 目标渠道\n你想要搜索的渠道，比如企业信息平台、官网留资、招投标平台。\n\n# 限制\n描述搜寻的线索的限制条件，比如限制国企排除在搜索范围内。`,
    },
    {
      key: 'associate',
      title: '联想搜索',
      desc: '根据你的关键词联想搜索线索信息',
      content: `# 联想搜索\n描述你想要的关键词，全网泛式搜索关键词相关企业。`,
    },
  ]), [])

  const openDialog = () => {
    setImportedIds([])
    setSelectedResultIds([])
    setRawCount(0)
    setCleanedCount(0)
    setResults([])
    setLoading(false)
    setOpen(true)
  }

  const closeDialog = () => {
    setLoading(false)
    setOpen(false)
  }

  const handleFetch = () => {
    if (!promptInput.trim()) {
      pushToast('warning', '请先输入提示词，或点击下方模板插入推荐内容。')
      return
    }

    setLoading(true)
    setResults([])
    setImportedIds([])
    setSelectedResultIds([])
    setRawCount(0)
    setCleanedCount(0)

    const params = buildPromptParams(promptInput)

    window.setTimeout(() => {
      const bundle = buildMockTargetedLeadFetchResults(params, leads)
      setRawCount(bundle.rawCount)
      setCleanedCount(bundle.cleanedCount)
      setResults(bundle.results)
      setLoading(false)

      pushToast('success', '系统已完成定向搜寻与清洗，潜在线索列表已返回。')
    }, 1000)
  }

  const handleImport = () => {
    if (selectedReadyResults.length === 0) {
      pushToast('warning', readyResults.length === 0 ? '当前没有可入库的潜在线索。' : '请先勾选需要入库公海的线索。')
      return
    }

    const importPayload = selectedReadyResults.map((item) => ({ ...item, status: 'ready' as const }))
    const { importedCount, skippedCount } = importTargetedLeadsToPublic(importPayload)
    if (importedCount === 0) {
      pushToast('warning', skippedCount > 0 ? '结果线索已存在于系统，未新增入库。' : '当前没有可入库的线索。')
      return
    }

    setImportedIds((prev) => [...new Set([...prev, ...selectedReadyResults.map((item) => item.id)])])
    setSelectedResultIds((prev) => prev.filter((id) => !selectedReadyResults.some((item) => item.id === id)))
    pushToast(
      'success',
      skippedCount > 0
        ? `已入库 ${importedCount} 条潜在线索，跳过 ${skippedCount} 条重复数据。`
        : `已成功入库 ${importedCount} 条潜在线索到公海。`,
    )
  }

  useEffect(() => {
    setSelectedResultIds((prev) => prev.filter((id) => displayResults.some((item) => item.id === id && item.displayStatus === 'ready')))
  }, [displayResults])

  const toggleResultSelection = (resultId: string) => {
    setSelectedResultIds((prev) => prev.includes(resultId)
      ? prev.filter((id) => id !== resultId)
      : [...prev, resultId])
  }

  const handleToggleSelectAll = () => {
    setSelectedResultIds(allReadySelected ? [] : readyResults.map((item) => item.id))
  }

  return (
    <>
      <button type="button" className={`${entryButtonClassName} targeted-fetch-entry`.trim()} onClick={openDialog}>
        <Target size={16} />
        <span>线索定向获取</span>
      </button>

      <Dialog
        open={open}
        title="线索定向获取"
        onClose={closeDialog}
        panelClassName="targeted-fetch-dialog-panel"
        bodyClassName="targeted-fetch-dialog-body"
        footer={(
          <>
            <button type="button" className="secondary-btn" onClick={closeDialog}>取消</button>
            {results.length > 0 ? (
              <>
                <button type="button" className="secondary-btn" onClick={handleFetch} disabled={loading}>重新获取</button>
                <button type="button" className="primary-btn" onClick={handleImport} disabled={selectedReadyResults.length === 0}>
                  入库公海{selectedReadyResults.length > 0 ? ` (${selectedReadyResults.length})` : ''}
                </button>
              </>
            ) : (
              <button type="button" className="primary-btn" onClick={handleFetch} disabled={loading}>
                {loading ? '获取中...' : '立即获取'}
              </button>
            )}
          </>
        )}
      >
        <div className="targeted-fetch-shell">
          <div className="targeted-fetch-form">
            <section className="targeted-fetch-card targeted-fetch-prompt-card">
              <div className="targeted-fetch-card-title">
                <Sparkles size={16} />
                <span>提示词输入</span>
              </div>
              <textarea
                className="targeted-fetch-prompt-editor"
                value={promptInput}
                onChange={(event) => setPromptInput(event.target.value)}
                placeholder="输入 / 自动编写提示词，点击下方模板可一键插入推荐提示词。"
                rows={7}
              />
              <div className="targeted-fetch-template-list">
                {promptTemplates.map((template) => (
                  <button key={template.key} type="button" className="targeted-fetch-template" onClick={() => setPromptInput(template.content)}>
                    <strong>{template.title}</strong>
                    <span>{template.desc}</span>
                  </button>
                ))}
              </div>
            </section>
          </div>

          <section className="targeted-fetch-card targeted-fetch-result-card">
            <div className="targeted-fetch-result-header">
              <div className="targeted-fetch-card-title">
                <Database size={16} />
                <span>获取结果</span>
              </div>
              {(rawCount > 0 || cleanedCount > 0 || readyResults.length > 0) && (
                <div className="targeted-fetch-result-stats">
                  <span>原始命中 {rawCount} 条</span>
                  <span>去重清洗后 {cleanedCount} 条</span>
                  <span>可入库 {readyResults.length} 条</span>
                  <span>已勾选 {selectedReadyResults.length} 条</span>
                </div>
              )}
            </div>

            {loading && (
              <div className="targeted-fetch-loading">
                <LoaderCircle size={18} className="rotating" />
                <strong>系统正在定向搜寻潜在线索...</strong>
                <p>正在进行画像匹配、渠道抓取与去重清洗，请稍候查看结果。</p>
              </div>
            )}

            {!loading && results.length === 0 && (
              <div className="targeted-fetch-empty">
                <strong>尚未生成潜在线索结果</strong>
                <p>填写关键词或插入模板后点击“立即获取”，系统将返回可一键入库公海的潜在线索列表。</p>
              </div>
            )}

            {!loading && results.length > 0 && (
              <div className="targeted-fetch-result-list">
                {readyResults.length > 0 && (
                  <label className="targeted-fetch-select-all">
                    <input type="checkbox" checked={allReadySelected} onChange={handleToggleSelectAll} />
                    <span>全选可入库线索</span>
                  </label>
                )}
                {displayResults.map((item) => (
                  <article key={item.id} className="targeted-fetch-result-item">
                    <div className="targeted-fetch-result-top">
                      <div className="targeted-fetch-result-headline">
                        <label className={`targeted-fetch-checkbox ${item.displayStatus !== 'ready' ? 'is-disabled' : ''}`}>
                          <input
                            type="checkbox"
                            checked={selectedResultIds.includes(item.id)}
                            disabled={item.displayStatus !== 'ready'}
                            onChange={() => toggleResultSelection(item.id)}
                          />
                        </label>
                        <div>
                          <strong>{item.company}</strong>
                          <span>{item.name} · {item.phone}</span>
                        </div>
                      </div>
                      <span className={`targeted-fetch-status status-${item.displayStatus}`}>{getStatusLabel(item.displayStatus)}</span>
                    </div>
                    <div className="targeted-fetch-result-meta">
                      <span>{item.industry}</span>
                      <span>{item.companySize}</span>
                      <span>{item.region}</span>
                      <span>{item.sourceChannel}</span>
                      <span>匹配度 {item.score}%</span>
                    </div>
                    <div className="targeted-fetch-chip-row">
                      {item.demandTags.map((tag) => (
                        <span key={`${item.id}-${tag}`} className="targeted-fetch-chip">{tag}</span>
                      ))}
                    </div>
                    <p>{item.summary}</p>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      </Dialog>
    </>
  )
}
