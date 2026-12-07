// 관리자 화면 공용 조각. 스타일은 디자인(보리 관리자.html) 인라인 스타일 그대로.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'

export const S = {
  card: { background: 'var(--panel)', border: '1px solid var(--card-bd)', borderRadius: 'var(--radius)', boxShadow: 'var(--shadow)' },
  th: { textAlign: 'left', padding: '12px 16px', fontSize: 'var(--th-size)', fontWeight: 'var(--th-fw)', color: 'var(--th-fg)', borderBottom: '1px solid var(--divider)' },
  td: { padding: '12px 16px', borderBottom: '1px solid var(--divider)' },
  tdH: { padding: '11px 16px', borderBottom: '1px solid var(--divider)' },
  mono: { fontFamily: "'JetBrains Mono',monospace" },
  input: { height: 36, padding: '0 10px', border: '1px solid var(--input-bd)', borderRadius: 'var(--ctl-r)', background: 'var(--input-bg)' },
  select: { height: 36, padding: '0 8px', border: '1px solid var(--input-bd)', borderRadius: 'var(--ctl-r)', background: 'var(--input-bg)' },
  label: { display: 'flex', flexDirection: 'column', gap: 6 },
  btnPrimary: { height: 34, padding: '0 18px', borderRadius: 'var(--btn-r)', border: 0, background: 'var(--accent)', color: 'var(--on-accent)', fontWeight: 'var(--btn-fw)', cursor: 'pointer' },
  btnSecondary: { height: 34, padding: '0 16px', borderRadius: 'var(--btn-r)', border: 'var(--btn-bw) solid var(--btn-bd)', background: 'transparent', color: 'var(--btn-fg)', fontWeight: 'var(--btn-fw)', cursor: 'pointer' },
  btnLink: { height: 30, padding: '0 12px', border: 0, borderRadius: 'var(--ctl-r)', background: 'transparent', color: 'var(--accent)', fontWeight: 600, cursor: 'pointer' },
}

// style-hover 대체
export const HoverCss = () => (
  <style>{`.ba-hov:hover{background:var(--hover)!important}.ba-chip:hover{border-color:var(--accent)!important}.ba-btn:disabled{opacity:.55;cursor:default!important}[data-borya] select:disabled{opacity:.6;cursor:not-allowed}.ba-photo:focus-within{outline:2px solid var(--accent);outline-offset:2px}[data-borya] :focus-visible{outline:2px solid var(--accent);outline-offset:2px}`}</style>
)

export function PageHead({ title, desc, action }) {
  return (
    <div style={{ display: 'flex', gap: 16, alignItems: 'flex-end', flexWrap: 'wrap' }}>
      <div style={{ flex: 1, minWidth: 240 }}>
        <h1 style={{ margin: 0, fontSize: 24, fontWeight: 'var(--h-fw)' }}>{title}</h1>
        {desc && <p style={{ margin: '4px 0 0', color: 'var(--muted)' }}>{desc}</p>}
      </div>
      {action}
    </div>
  )
}

export function Table({ minWidth, head, children }) {
  return (
    <div style={{ ...S.card, overflowX: 'auto' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', minWidth }}>
        <thead><tr>{head.map((h, i) => <th key={i} style={{ ...S.th, ...(h.style || {}) }}>{h.label}</th>)}</tr></thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  )
}

export function Empty({ children, pad = 32 }) {
  return <div style={{ padding: pad, textAlign: 'center', color: 'var(--muted)' }}>{children}</div>
}

// dirty: 입력이 바뀐 상태면 닫기 전에 버릴지 묻는다. Esc로 닫고, Enter로 제출한다(textarea 제외).
export function Drawer({ title, submit, onSubmit, onClose, busy, dirty, children }) {
  const ui = useUi()
  const body = useRef(null)
  const tryClose = useCallback(async () => {
    if (busy) return
    if (dirty && !(await ui.confirm({ title: '작성 중인 내용 버리기', body: '저장하지 않은 입력이 사라집니다. 닫을까요?', ok: '버리고 닫기' }))) return
    onClose()
  }, [busy, dirty, ui, onClose])
  useEffect(() => {
    body.current?.querySelector('input,textarea,select')?.focus()
  }, [])
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape' && !document.querySelector('[data-confirm]')) tryClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [tryClose])
  const submitForm = (e) => { e.preventDefault(); if (!busy) onSubmit() }
  return (
    <>
      <div onClick={tryClose} style={{ position: 'fixed', inset: '52px 0 0 0', background: 'rgba(0,0,0,.25)', zIndex: 24 }} />
      <form role="dialog" aria-modal="true" aria-label={title} onSubmit={submitForm} noValidate style={{ position: 'fixed', top: 52, right: 0, bottom: 0, width: 'min(460px,100%)', background: 'var(--panel)', borderLeft: '1px solid var(--border)', boxShadow: '-8px 0 24px rgba(0,0,0,.12)', zIndex: 25, display: 'flex', flexDirection: 'column', margin: 0 }}>
        <div style={{ padding: '20px 24px', borderBottom: '1px solid var(--divider)', display: 'flex', alignItems: 'center' }}>
          <div style={{ flex: 1, fontSize: 18, fontWeight: 'var(--h-fw)' }}>{title}</div>
          <button type="button" aria-label="닫기" className="ba-hov" onClick={tryClose} style={{ width: 32, height: 32, border: 0, borderRadius: 'var(--ctl-r)', background: 'transparent', cursor: 'pointer', fontSize: 18, color: 'var(--muted)' }}>×</button>
        </div>
        <div ref={body} style={{ padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: 16, flex: 1, overflowY: 'auto' }}>{children}</div>
        <div style={{ padding: '16px 24px', borderTop: '1px solid var(--divider)', display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button type="button" onClick={tryClose} disabled={busy} className="ba-btn" style={S.btnSecondary}>취소</button>
          <button type="submit" className="ba-btn" disabled={busy} style={S.btnPrimary}>{busy ? '처리 중…' : submit}</button>
        </div>
      </form>
    </>
  )
}

// required면 라벨에 *를 붙이고, error가 있으면 칸 아래에 사유를 보여준다.
export function Field({ label, required, error, hint, children }) {
  return (
    <label style={S.label}>
      <span style={{ fontWeight: 600 }}>{label}{required && <span aria-hidden="true" style={{ color: 'var(--err)', marginLeft: 2 }}>*</span>}</span>
      {children}
      {error ? <span role="alert" style={{ fontSize: 12, color: 'var(--err)' }}>{error}</span>
        : hint && <span style={{ fontSize: 12, color: 'var(--muted)' }}>{hint}</span>}
    </label>
  )
}

// 토스트·확인창을 화면 어디서나 띄우게 한다.
const Ctx = createContext(null)
export const useUi = () => useContext(Ctx)

const TOAST_C = { ok: 'var(--ok)', warn: 'var(--warn)', info: 'var(--info)', err: 'var(--err)' }

export function UiProvider({ children }) {
  const [toast, setToast] = useState(null)
  const [confirm, setConfirm] = useState(null)
  const timer = useRef(null)
  const resolver = useRef(null)

  const showToast = useCallback((msg, kind = 'ok') => {
    clearTimeout(timer.current)
    setToast({ msg, kind })
    timer.current = setTimeout(() => setToast(null), 4000)
  }, [])
  const ask = useCallback((cf) => new Promise((res) => { resolver.current = res; setConfirm(cf) }), [])
  const close = useCallback((v) => { setConfirm(null); resolver.current?.(v) }, [])
  useEffect(() => () => clearTimeout(timer.current), [])
  useEffect(() => {
    if (!confirm) return
    const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(false) } }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [confirm, close])
  // 값이 매번 바뀌면 ui를 의존하는 조회 effect가 토스트마다 다시 돈다.
  const value = useMemo(() => ({ toast: showToast, confirm: ask }), [showToast, ask])

  return (
    <Ctx.Provider value={value}>
      {children}
      {confirm && (
        <div data-confirm onClick={(e) => { if (e.target === e.currentTarget) close(false) }} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.4)', display: 'grid', placeItems: 'center', zIndex: 40, padding: 24 }}>
          <div role="alertdialog" aria-modal="true" aria-label={confirm.title} style={{ width: '100%', maxWidth: 420, background: 'var(--panel)', borderRadius: 'var(--radius)', boxShadow: '0 12px 40px rgba(0,0,0,.25)', padding: 24, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ fontSize: 18, fontWeight: 'var(--h-fw)' }}>{confirm.title}</div>
            <div style={{ color: 'var(--muted)', textWrap: 'pretty' }}>{confirm.body}</div>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button autoFocus={confirm.danger !== false} onClick={() => close(false)} style={S.btnSecondary}>취소</button>
              <button autoFocus={confirm.danger === false} onClick={() => close(true)} style={{ ...S.btnPrimary, background: confirm.danger === false ? 'var(--accent)' : 'var(--err)', color: confirm.danger === false ? 'var(--on-accent)' : '#fff' }}>{confirm.ok}</button>
            </div>
          </div>
        </div>
      )}
      {toast && (
        <div role="status" aria-live="polite" style={{ position: 'fixed', top: 64, left: '50%', transform: 'translateX(-50%)', zIndex: 50, maxWidth: 'min(480px, calc(100% - 32px))', padding: '12px 16px', borderRadius: 'var(--ctl-r)', background: 'var(--panel)', border: '1px solid var(--border)', borderLeft: `4px solid ${TOAST_C[toast.kind] || TOAST_C.ok}`, boxShadow: '0 8px 24px rgba(0,0,0,.18)', fontSize: 14, textWrap: 'pretty' }}>{toast.msg}</div>
      )}
    </Ctx.Provider>
  )
}

// 주기적 재조회 (서버 push가 없는 관리자 화면용)
export function usePoll(fn, ms) {
  const ref = useRef(fn)
  ref.current = fn
  useEffect(() => {
    ref.current()
    if (!ms) return
    const iv = setInterval(() => ref.current(), ms)
    return () => clearInterval(iv)
  }, [ms])
}

export const who = (name, no) => (name ? (no ? `${name} (${no})` : name) : '—')

export const TYPE_L = { JETSON: 'Jetson', SBC: 'SBC', MCU: 'MCU' }
export const HEALTH_L = { NORMAL: '정상', MAINTENANCE: '점검중', BROKEN: '고장' }
export const RB_L = {
  AVAILABLE: ['대여가능', 'var(--ok)'], RENTED: ['대여중', 'var(--info)'], RETURN_PENDING: ['반납대기', 'var(--warn)'],
  MAINTENANCE: ['점검중', 'var(--neutral)'], BROKEN: ['고장', 'var(--err)'],
}
