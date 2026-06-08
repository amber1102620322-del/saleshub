import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Building2, QrCode, RefreshCw, ShieldCheck, ShieldX } from 'lucide-react'
import { OPPORTUNITY_MY_ROUTE } from '@/constants/routes'
import { useAppStore } from '@/store/useAppStore'

type LoginException = 'none' | 'expired' | 'not_in_org' | 'no_permission' | 'disabled'
type LoginPhase = 'idle' | 'checking_org' | 'matching_permission' | 'redirecting'

const QR_EXPIRE_SECONDS = 60

const exceptionCopy: Record<Exclude<LoginException, 'none'>, string> = {
  expired: '二维码已失效，请点击刷新二维码后重新扫码。',
  not_in_org: '当前账号未加入企业钉钉，请联系管理员加入企业后重试。',
  no_permission: '当前账号权限未开通，请联系超级管理员开通访问权限。',
  disabled: '当前账号已被禁用，请联系管理员处理后再登录。',
}

export default function LoginPage() {
  const navigate = useNavigate()
  const isLoggedIn = useAppStore((state) => state.isLoggedIn)
  const login = useAppStore((state) => state.login)
  const pushToast = useAppStore((state) => state.pushToast)
  const [countdown, setCountdown] = useState(QR_EXPIRE_SECONDS)
  const [qrVersion, setQrVersion] = useState(1)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [exception, setException] = useState<LoginException>('none')
  const [phase, setPhase] = useState<LoginPhase>('idle')

  useEffect(() => {
    document.title = '登录 - AI营销管理平台'
  }, [])

  useEffect(() => {
    if (isLoggedIn) {
      navigate(OPPORTUNITY_MY_ROUTE, { replace: true })
    }
  }, [isLoggedIn, navigate])

  const qrPattern = useMemo(() => buildQrPattern(qrVersion), [qrVersion])

  const refreshQrCode = useCallback((silent = false) => {
    setIsRefreshing(true)
    setCountdown(QR_EXPIRE_SECONDS)
    setException('none')
    window.setTimeout(() => {
      setQrVersion((value) => value + 1)
      setIsRefreshing(false)
      if (!silent) {
        pushToast('success', '二维码已刷新，请重新扫码。')
      }
    }, 420)
  }, [pushToast])

  useEffect(() => {
    if (phase !== 'idle' || exception === 'expired') {
      return undefined
    }

    const timer = window.setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          refreshQrCode(true)
          return QR_EXPIRE_SECONDS
        }

        return prev - 1
      })
    }, 1000)

    return () => window.clearInterval(timer)
  }, [exception, phase, refreshQrCode])

  const handleScanSuccess = () => {
    if (phase !== 'idle') return
    if (exception !== 'none') {
      pushToast('warning', '请先处理当前异常状态，再尝试扫码。')
      return
    }

    setPhase('checking_org')
    window.setTimeout(() => {
      setPhase('matching_permission')
    }, 800)

    window.setTimeout(() => {
      setPhase('redirecting')
    }, 1600)

    window.setTimeout(() => {
      login('陈顾问', '销售顾问')
      pushToast('success', '扫码成功，已完成企业身份校验。')
      navigate(OPPORTUNITY_MY_ROUTE, { replace: true })
    }, 2300)
  }

  const triggerException = (nextException: Exclude<LoginException, 'none'>) => {
    setPhase('idle')
    setException(nextException)
  }

  const loginStatusText = getLoginStatusText(phase)
  const exceptionText = exception !== 'none' ? exceptionCopy[exception] : ''

  const handleRefreshFromMask = () => {
    refreshQrCode()
  }

  return (
    <div className="login-page">
      <div className="login-decoration login-decoration-left" />
      <div className="login-decoration login-decoration-right" />

      <div className="login-shell login-shell-qr">
        <div className="login-brand-bar">
          <div className="brand-logo brand-logo-large brand-logo-square">AI</div>
          <div className="login-brand-copy">
            <div className="login-brand-title">AI营销管理平台</div>
            <div className="login-brand-subtitle">智能营销线索协同工作台</div>
          </div>
        </div>

        <section className="login-card login-qr-card">
          <div className="login-card-header">
            <div className="login-card-label">扫码登录</div>
            <h2>欢迎进入 AI 营销管理平台</h2>
            <p>请使用企业钉钉 APP 扫码登录，自动同步企业组织架构</p>
          </div>

          <div className="login-qr-panel">
            <button
              type="button"
              className="login-qr-frame"
              onClick={exception === 'expired' ? handleRefreshFromMask : handleScanSuccess}
            >
              <div className={`login-qr-grid ${isRefreshing ? 'is-refreshing' : ''}`}>
                {qrPattern.map((filled, index) => (
                  <span key={`${qrVersion}-${index}`} className={`login-qr-cell ${filled ? 'is-filled' : ''}`} />
                ))}
              </div>

              {exception === 'expired' && (
                <div className="login-qr-overlay">
                  <div className="login-qr-overlay-title">刷新二维码</div>
                  <div className="login-qr-overlay-text">二维码会话已超时，可点击立即刷新</div>
                  <span className="secondary-btn mini-btn">点击刷新</span>
                </div>
              )}
            </button>

            <div className="login-qr-meta">
              <div className="login-qr-countdown">
                <RefreshCw size={14} className={isRefreshing ? 'rotating' : ''} />
                <span>{isRefreshing ? '二维码刷新中...' : `${countdown}s 后自动刷新二维码`}</span>
              </div>
              <div className="login-qr-tip">
                <QrCode size={14} />
                <span>扫码成功后将自动校验企业身份并进入商机管理</span>
              </div>
            </div>
          </div>

          <div className={`login-status-card ${phase !== 'idle' ? 'is-processing' : ''}`}>
            <div className="login-status-icon">
              {phase === 'idle' ? <Building2 size={16} /> : <ShieldCheck size={16} />}
            </div>
            <div>
              <div className="login-status-title">{phase === 'idle' ? '等待扫码' : loginStatusText}</div>
              <div className="login-status-desc">
                {phase === 'idle'
                  ? '扫描二维码后将自动同步企业组织架构并匹配系统权限。'
                  : '系统正在校验钉钉企业身份并匹配当前账号权限，请稍候。'}
              </div>
            </div>
          </div>

          {exception !== 'none' && exception !== 'expired' && (
            <div className="login-error-banner">
              <ShieldX size={16} />
              <span>{exceptionText}</span>
            </div>
          )}

          <div className="login-demo-toolbar">
            <span className="login-demo-label">演示状态</span>
            <button type="button" className="login-demo-btn" onClick={() => setException('none')}>恢复正常</button>
            <button type="button" className="login-demo-btn" onClick={() => triggerException('expired')}>二维码超时</button>
            <button type="button" className="login-demo-btn" onClick={() => triggerException('not_in_org')}>未加入企业</button>
            <button type="button" className="login-demo-btn" onClick={() => triggerException('no_permission')}>权限未开通</button>
            <button type="button" className="login-demo-btn" onClick={() => triggerException('disabled')}>账号禁用</button>
            <button type="button" className="login-demo-btn primary" onClick={handleRefreshFromMask}>立即刷新</button>
          </div>
        </section>
      </div>
    </div>
  )
}

function getLoginStatusText(phase: LoginPhase) {
  return {
    idle: '等待扫码',
    checking_org: '正在校验钉钉企业身份',
    matching_permission: '正在匹配系统内权限',
    redirecting: '校验完成，正在进入系统',
  }[phase]
}

function buildQrPattern(version: number) {
  const size = 21
  const matrix = Array.from({ length: size * size }, () => false)

  const setCell = (row: number, col: number, filled: boolean) => {
    if (row < 0 || row >= size || col < 0 || col >= size) return
    matrix[row * size + col] = filled
  }

  const paintFinder = (rowStart: number, colStart: number) => {
    for (let row = 0; row < 7; row += 1) {
      for (let col = 0; col < 7; col += 1) {
        const isBorder = row === 0 || row === 6 || col === 0 || col === 6
        const isCore = row >= 2 && row <= 4 && col >= 2 && col <= 4
        setCell(rowStart + row, colStart + col, isBorder || isCore)
      }
    }
  }

  paintFinder(0, 0)
  paintFinder(0, size - 7)
  paintFinder(size - 7, 0)

  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) {
      const protectedZone = (
        (row < 8 && col < 8)
        || (row < 8 && col >= size - 8)
        || (row >= size - 8 && col < 8)
      )

      if (protectedZone) continue

      const seed = row * size + col + version * 17
      const filled = ((seed * 13) ^ (row * 7) ^ (col * 11)) % 5 < 2
      setCell(row, col, filled)
    }
  }

  return matrix
}
