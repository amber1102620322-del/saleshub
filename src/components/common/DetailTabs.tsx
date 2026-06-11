import type { ReactNode } from 'react'

export type DetailTabItem<T extends string> = {
  key: T
  label: ReactNode
  hidden?: boolean
  disabled?: boolean
}

interface DetailTabsProps<T extends string> {
  value: T
  onChange: (key: T) => void
  tabs: Array<DetailTabItem<T>>
}

export function DetailTabs<T extends string>({ value, onChange, tabs }: DetailTabsProps<T>) {
  return (
    <div className="detail-tabs">
      {tabs.filter((tab) => !tab.hidden).map((tab) => (
        <button
          key={tab.key}
          type="button"
          className={`detail-tab ${value === tab.key ? 'is-active' : ''}`}
          onClick={() => onChange(tab.key)}
          disabled={tab.disabled}
        >
          {tab.label}
        </button>
      ))}
    </div>
  )
}
