import { ChevronLeft, ChevronRight } from 'lucide-react'

type PageListItem = number | 'ellipsis'

interface ListTableFooterProps {
  pageSize: number
  onPageSizeChange: (pageSize: number) => void
  currentPage: number
  totalPages: number
  onPageChange: (page: number) => void
  pageJumpValue: string
  onPageJumpValueChange: (value: string) => void
  onPageJump: (page: number) => void
  pageSizeOptions?: number[]
}

const defaultPageSizeOptions = [10, 20, 50, 100]

export function ListTableFooter({
  pageSize,
  onPageSizeChange,
  currentPage,
  totalPages,
  onPageChange,
  pageJumpValue,
  onPageJumpValueChange,
  onPageJump,
  pageSizeOptions = defaultPageSizeOptions,
}: ListTableFooterProps) {
  const safePage = Math.min(currentPage, totalPages)

  return (
    <div className="table-footer">
      <div className="page-size-picker">
        <span>每页显示</span>
        <select value={pageSize} onChange={(event) => onPageSizeChange(Number(event.target.value))}>
          {pageSizeOptions.map((option) => (
            <option key={option} value={option}>{option}</option>
          ))}
        </select>
        <span>条</span>
      </div>

      <div className="pagination-bar">
        <button
          type="button"
          className="page-btn"
          disabled={safePage <= 1}
          onClick={() => onPageChange(Math.max(1, safePage - 1))}
          aria-label="上一页"
          title="上一页"
        >
          <ChevronLeft size={16} />
        </button>

        {buildPageList(totalPages, safePage).map((item, index) => item === 'ellipsis' ? (
          <span key={`ellipsis-${index}`} className="page-ellipsis">...</span>
        ) : (
          <button
            key={item}
            type="button"
            className={`page-btn ${item === safePage ? 'active' : ''}`}
            onClick={() => onPageChange(item)}
          >
            {item}
          </button>
        ))}

        <button
          type="button"
          className="page-btn"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(Math.min(totalPages, safePage + 1))}
          aria-label="下一页"
          title="下一页"
        >
          <ChevronRight size={16} />
        </button>

        <label className="page-jump">
          <span>跳至</span>
          <input
            type="number"
            min={1}
            max={totalPages}
            value={pageJumpValue}
            onChange={(event) => onPageJumpValueChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                onPageJump(Number(pageJumpValue))
              }
            }}
          />
        </label>

        <button type="button" className="secondary-btn mini-btn" onClick={() => onPageJump(Number(pageJumpValue))}>GO</button>
      </div>
    </div>
  )
}

function buildPageList(totalPages: number, currentPage: number): PageListItem[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1)
  }

  if (currentPage <= 4) {
    return [1, 2, 3, 4, 5, 'ellipsis', totalPages]
  }

  if (currentPage >= totalPages - 3) {
    return [1, 'ellipsis', totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages]
  }

  return [1, 'ellipsis', currentPage - 1, currentPage, currentPage + 1, 'ellipsis', totalPages]
}
