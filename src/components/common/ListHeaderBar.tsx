import { useEffect, useRef, useState, type ReactNode } from 'react'
import { MoreVertical, RefreshCw, Search } from 'lucide-react'

type HeaderActionVariant = 'primary' | 'secondary'

export type ListHeaderBarAction = {
  key: string
  label: string
  icon?: ReactNode
  onClick: () => void
  variant?: HeaderActionVariant
  disabled?: boolean
  hidden?: boolean
}

export type ListHeaderBarMenuAction = {
  key: string
  label: string
  icon?: ReactNode
  onClick: () => void
  disabled?: boolean
  hidden?: boolean
}

interface ListHeaderBarProps {
  title: string
  count: number
  titleAddon?: ReactNode
  keyword: string
  onKeywordChange: (value: string) => void
  searchPlaceholder?: string
  onReset: () => void
  actions?: ListHeaderBarAction[]
  menuActions?: ListHeaderBarMenuAction[]
  extraFilters?: ReactNode
}

export function ListHeaderBar({
  title,
  count,
  titleAddon,
  keyword,
  onKeywordChange,
  searchPlaceholder = '关键词搜索',
  onReset,
  actions = [],
  menuActions = [],
  extraFilters,
}: ListHeaderBarProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!menuOpen) {
      return undefined
    }

    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null
      if (!target) {
        return
      }

      const root = menuRef.current
      if (!root?.contains(target)) {
        setMenuOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [menuOpen])

  const visibleActions = actions.filter((item) => !item.hidden)
  const visibleMenuActions = menuActions.filter((item) => !item.hidden)

  return (
    <section className="table-card list-header-card">
      <div className="table-card-header public-lead-table-header">
        <div className="title-row public-lead-title-row">
          <div className="public-lead-title-main">
            <div className="public-lead-title-heading">
              <h2>{title}</h2>
              {titleAddon}
            </div>
            <span className="count-tag">共 {count} 条</span>
          </div>

          <div className="toolbar-actions toolbar-actions-right public-lead-header-actions">
            {visibleActions.map((action) => {
              const variant = action.variant ?? 'primary'
              const className = variant === 'primary' ? 'primary-btn toolbar-solid-btn' : 'secondary-btn'
              return (
                <button
                  key={action.key}
                  type="button"
                  className={className}
                  onClick={action.onClick}
                  disabled={action.disabled}
                >
                  {action.icon}
                  <span>{action.label}</span>
                </button>
              )
            })}

            {visibleMenuActions.length > 0 && (
              <div ref={menuRef} className="public-lead-menu">
                <button
                  type="button"
                  className="icon-btn"
                  aria-label="更多操作"
                  title="更多操作"
                  onClick={() => setMenuOpen((prev) => !prev)}
                >
                  <MoreVertical size={16} />
                </button>

                {menuOpen && (
                  <div className="public-lead-menu-panel">
                    {visibleMenuActions.map((item) => (
                      <button
                        key={item.key}
                        type="button"
                        className="dropdown-link"
                        onClick={() => {
                          setMenuOpen(false)
                          item.onClick()
                        }}
                        disabled={item.disabled}
                      >
                        {item.icon}
                        <span>{item.label}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="toolbar-filters public-lead-filters-inline">
          <label className="search-box product-filter-field search-box-field">
            <span>关键词搜索</span>
            <div className="search-box-input-wrap">
              <Search size={16} />
              <input
                value={keyword}
                onChange={(event) => onKeywordChange(event.target.value)}
                placeholder={searchPlaceholder}
              />
            </div>
          </label>

          {extraFilters}

          <button
            type="button"
            className="icon-btn"
            onClick={() => {
              setMenuOpen(false)
              onReset()
            }}
            aria-label="一键重置"
            title="一键重置"
          >
            <RefreshCw size={16} />
          </button>
        </div>
      </div>
    </section>
  )
}
