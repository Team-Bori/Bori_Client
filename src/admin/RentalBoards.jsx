import { useCallback, useEffect, useState } from 'react'
import { api, errMsg } from '../shared/api.js'
import { fmtDateTime } from '../shared/format.js'
import { Drawer, Empty, Field, PageHead, RB_L, S, Table, usePoll, useUi, who } from './ui.jsx'

const HEAD = ['보드', '구성품', '상태', '대여자', '대여 일시', ''].map((label) => ({ label }))
HEAD[5].style = { padding: 0 }
const KEYS = ['AVAILABLE', 'RENTED', 'RETURN_PENDING', 'MAINTENANCE', 'BROKEN']
// 대여중·반납대기는 대여 흐름으로만 바뀐다(관리자가 고를 수 없음).
const PICKABLE = ['AVAILABLE', 'MAINTENANCE', 'BROKEN']

export default function RentalBoards({ onChanged }) {
  const ui = useUi()
  const [boards, setBoards] = useState(null)
  const [filter, setFilter] = useState('all')
  const [drawer, setDrawer] = useState(null)
  const [busyId, setBusyId] = useState(null) // 상태 변경·반납 승인 중인 행

  const load = useCallback(() => {
    api.get('/api/admin/rental-boards').then(setBoards).catch((e) => ui.toast(errMsg(e), 'err'))
  }, [ui])
  usePoll(load, 10000)

  const list = boards || []
  const rc = {}
  list.forEach((b) => { rc[b.status] = (rc[b.status] || 0) + 1 })
  const chips = [['all', '전체', 'var(--text)', list.length]].concat(KEYS.map((k) => [k, RB_L[k][0], RB_L[k][1], rc[k] || 0]))

  const shown = list.filter((b) => filter === 'all' || b.status === filter)

  const changeStatus = async (b, v) => {
    setBusyId(b.id)
    try {
      await api.patch(`/api/admin/rental-boards/${b.id}/status`, { status: v })
      ui.toast(`${b.name} 상태를 ${RB_L[v][0]}(으)로 바꿨습니다.`)
    } catch (e) { ui.toast(errMsg(e), 'err') }
    setBusyId(null)
    load()
  }
  // 반납대기 행에서 바로 승인한다(반납 승인 메뉴와 같은 API).
  const approve = async (b) => {
    const u = who(b.renterName, b.renterStudentNo)
    const ok = await ui.confirm({ title: '반납 승인', body: `${b.name} 실물을 확인했나요? 승인하면 대여가능으로 바뀌고 ${u}에게 알림이 갑니다.`, ok: '반납 승인', danger: false })
    if (!ok) return
    setBusyId(b.id)
    try {
      await api.post(`/api/admin/rentals/${b.rentalId}/approve`)
      ui.toast(`${b.name} 반납을 승인했습니다. ${u}에게 알림을 보냈습니다.`)
    } catch (e) { ui.toast(errMsg(e), 'err') }
    setBusyId(null)
    load()
    onChanged?.()
  }
  const del = async (b) => {
    const renter = b.renterName ? who(b.renterName, b.renterStudentNo) : null
    const ok = await ui.confirm({
      title: '보드 삭제',
      body: renter ? `${b.name}은(는) ${renter}이(가) 대여 중입니다. 그래도 삭제할까요?` : `${b.name}을(를) 삭제합니다. 지난 이력은 남습니다.`,
      ok: '삭제',
    })
    if (!ok) return
    try {
      await api.del(`/api/admin/rental-boards/${b.id}`)
      ui.toast(`${b.name}을(를) 삭제했습니다.`, 'warn')
    } catch (e) { ui.toast(errMsg(e), 'err') }
    load()
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <PageHead title="대여 보드" desc="대여용 보드 등록·수정·삭제와 상태 관리. 클라우딩 보드와 별도로 관리됩니다."
        action={<button onClick={() => setDrawer({ board: null })} style={S.btnPrimary}>보드 등록</button>} />
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {chips.map(([k, label, c, n]) => {
          const a = filter === k
          return (
            <button key={k} className="ba-chip" aria-pressed={a} onClick={() => setFilter(k)} style={{ display: 'flex', gap: 8, alignItems: 'center', height: 32, padding: '0 12px', borderRadius: 999, border: `1px solid ${a ? 'var(--accent)' : 'var(--border)'}`, background: a ? 'color-mix(in srgb, var(--accent) 10%, transparent)' : 'transparent', color: a ? 'var(--accent)' : 'var(--text)', fontSize: 13, fontWeight: a ? 600 : 400, cursor: 'pointer' }}>
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: c }} />{label} <strong>{n}</strong>
            </button>
          )
        })}
      </div>
      <Table minWidth={960} head={HEAD}>
        {shown.map((b) => {
          const locked = !PICKABLE.includes(b.status), busy = busyId === b.id
          return (
            <tr key={b.id}>
              <td style={S.td}>
                <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                  <Thumb url={b.photoUrl} />
                  <div><div style={{ fontWeight: 600 }}>{b.name}</div><div style={{ fontSize: 12, color: 'var(--muted)' }}>{b.spec}</div></div>
                </div>
              </td>
              <td style={{ ...S.td, fontSize: 13, color: 'var(--muted)', maxWidth: 240 }}>{b.accessories || '—'}</td>
              <td style={S.td}>
                <select value={b.status} disabled={locked || busy} aria-label={`${b.name} 상태`} title={locked ? '대여 중인 보드는 반납 흐름으로만 상태가 바뀝니다.' : undefined}
                  onChange={(e) => changeStatus(b, e.target.value)}
                  style={{ height: 32, padding: '0 8px', border: '1px solid var(--input-bd)', borderRadius: 'var(--ctl-r)', background: 'var(--input-bg)', color: RB_L[b.status][1], fontWeight: 600 }}>
                  {KEYS.map((k) => <option key={k} value={k} disabled={!PICKABLE.includes(k)}>{RB_L[k][0]}</option>)}
                </select>
              </td>
              <td style={{ ...S.td, fontSize: 13 }}>{b.renterName ? who(b.renterName, b.renterStudentNo) : '—'}</td>
              <td style={{ ...S.td, fontSize: 13, fontVariantNumeric: 'tabular-nums', color: 'var(--muted)' }}>{b.rentedAt ? fmtDateTime(b.rentedAt) : '—'}</td>
              <td style={{ ...S.td, textAlign: 'right', whiteSpace: 'nowrap' }}>
                {b.status === 'RETURN_PENDING' && b.rentalId && (
                  <button className="ba-btn" disabled={busy} onClick={() => approve(b)} style={{ ...S.btnPrimary, height: 30, padding: '0 12px', marginRight: 4 }}>{busy ? '승인 중…' : '반납 승인'}</button>
                )}
                <button className="ba-hov" onClick={() => setDrawer({ board: b })} style={S.btnLink}>수정</button>
                <button className="ba-hov" onClick={() => del(b)} style={{ ...S.btnLink, color: 'var(--err)' }}>삭제</button>
              </td>
            </tr>
          )
        })}
        {boards && list.length === 0 && (
          <tr><td colSpan={6}><Empty>등록된 대여 보드가 없습니다. <button onClick={() => setDrawer({ board: null })} style={S.btnLink}>보드 등록</button></Empty></td></tr>
        )}
        {boards && list.length > 0 && shown.length === 0 && (
          <tr><td colSpan={6}><Empty>‘{RB_L[filter][0]}’ 상태인 보드가 없습니다. <button onClick={() => setFilter('all')} style={S.btnLink}>전체 보기</button></Empty></td></tr>
        )}
        {!boards && <tr><td colSpan={6}><Empty>불러오는 중…</Empty></td></tr>}
      </Table>
      {drawer && <RentDrawer board={drawer.board} onClose={() => setDrawer(null)} onSaved={() => { setDrawer(null); load() }} />}
    </div>
  )
}

// 사진이 없거나 못 불러오면 빗금 칸으로 자리를 맞춘다.
function Thumb({ url }) {
  const [bad, setBad] = useState(false)
  useEffect(() => setBad(false), [url])
  const box = { width: 44, height: 32, flex: 'none', borderRadius: 6, border: '1px solid var(--divider)' }
  if (url && !bad) return <img src={url} alt="" onError={() => setBad(true)} style={{ ...box, objectFit: 'cover' }} />
  return <div title={url ? '사진을 불러오지 못했습니다' : '사진 없음'} style={{ ...box, background: 'repeating-linear-gradient(135deg,var(--track) 0 4px,transparent 4px 8px)' }} />
}

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const NAME_MAX = 100, ACC_MAX = 500

function RentDrawer({ board, onClose, onSaved }) {
  const ui = useUi()
  const [busy, setBusy] = useState(false)
  const init = { name: board?.name || '', spec: board?.spec || '', accessories: board?.accessories || '' }
  const [f, setF] = useState(init)
  const [err, setErr] = useState({})
  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState(board?.photoUrl || null)
  const [previewBad, setPreviewBad] = useState(false)
  const set = (k) => (e) => { setF((x) => ({ ...x, [k]: e.target.value })); setErr((x) => ({ ...x, [k]: null })) }
  const dirty = !!file || Object.keys(init).some((k) => init[k] !== f[k])

  // 고른 사진 미리보기 URL은 바뀌거나 닫힐 때 풀어 준다.
  useEffect(() => () => { if (preview?.startsWith('blob:')) URL.revokeObjectURL(preview) }, [preview])

  const pick = (e) => {
    const fl = e.target.files?.[0]
    e.target.value = '' // 같은 파일을 다시 골라도 onChange가 오게
    if (!fl) return
    if (!IMAGE_TYPES.includes(fl.type)) { setErr((x) => ({ ...x, photo: 'jpg · png · webp 파일만 올릴 수 있습니다.' })); return }
    if (fl.size > 5 * 1024 * 1024) { setErr((x) => ({ ...x, photo: `사진은 5MB 이하만 올릴 수 있습니다. (이 파일 ${(fl.size / 1024 / 1024).toFixed(1)}MB)` })); return }
    setErr((x) => ({ ...x, photo: null }))
    setFile(fl)
    setPreviewBad(false)
    setPreview(URL.createObjectURL(fl))
  }
  const unpick = () => { setFile(null); setPreviewBad(false); setPreview(board?.photoUrl || null) }

  const submit = async () => {
    if (!f.name.trim()) { setErr((x) => ({ ...x, name: '보드명을 입력하세요.' })); document.getElementById('rb-name')?.focus(); return }
    setBusy(true)
    let saved
    try {
      const body = { name: f.name.trim(), spec: f.spec.trim(), accessories: f.accessories.trim() }
      saved = board ? await api.put(`/api/admin/rental-boards/${board.id}`, body) : await api.post('/api/admin/rental-boards', body)
    } catch (e) {
      ui.toast(errMsg(e), 'err'); setBusy(false); return
    }
    if (file) {
      // 보드는 이미 저장됐다. 사진만 실패하면 그 사유를 알리고 닫는다.
      const fd = new FormData()
      fd.append('file', file)
      try {
        await api.post(`/api/admin/rental-boards/${saved.id}/photo`, fd)
      } catch (e) {
        ui.toast(`보드는 저장했지만 사진을 올리지 못했습니다: ${errMsg(e)}`, 'err')
        setBusy(false); onSaved(); return
      }
    }
    ui.toast(board ? '보드 정보를 수정했습니다.' : '대여 보드를 등록했습니다.')
    setBusy(false)
    onSaved()
  }

  const ta = { padding: '8px 10px', border: '1px solid var(--input-bd)', borderRadius: 'var(--ctl-r)', background: 'var(--input-bg)', resize: 'vertical' }
  const bad = (k) => (err[k] ? { border: '1px solid var(--err)' } : null)
  const showImg = preview && !previewBad
  return (
    <Drawer title={`대여 보드 ${board ? '수정' : '등록'}`} submit={board ? '저장' : '등록'} onSubmit={submit} onClose={onClose} busy={busy} dirty={dirty}>
      <Field label="보드명" required error={err.name}>
        <input id="rb-name" value={f.name} onChange={set('name')} maxLength={NAME_MAX} aria-invalid={!!err.name} placeholder="예: Jetson Orin NX 16GB" style={{ ...S.input, ...bad('name') }} />
      </Field>
      <Field label="사양" hint="여러 줄로 적을 수 있습니다.">
        <textarea value={f.spec} onChange={set('spec')} rows={2} placeholder="CPU · RAM · 스토리지 · 가속기" style={ta} />
      </Field>
      <Field label="구성품" hint={`쉼표로 구분 · ${f.accessories.length}/${ACC_MAX}`}>
        <input value={f.accessories} onChange={set('accessories')} maxLength={ACC_MAX} placeholder="USB 케이블, 점퍼선" style={S.input} />
      </Field>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <span style={{ fontWeight: 600 }}>사진</span>
        <label className="ba-photo" style={{ position: 'relative', aspectRatio: '16/9', borderRadius: 'var(--ctl-r)', border: `1px dashed ${err.photo ? 'var(--err)' : 'var(--border)'}`, overflow: 'hidden', background: 'repeating-linear-gradient(135deg,var(--track) 0 8px,transparent 8px 16px)', display: 'grid', placeItems: 'center', cursor: 'pointer' }}>
          {showImg && <img src={preview} alt="보드 사진 미리보기" onError={() => setPreviewBad(true)} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />}
          <input type="file" accept={IMAGE_TYPES.join(',')} onChange={pick} aria-label="보드 사진 선택" style={{ position: 'absolute', width: 1, height: 1, opacity: 0 }} />
          <span style={{ position: 'relative', fontSize: 13, fontWeight: 600, color: 'var(--text)', background: 'var(--panel)', padding: '6px 12px', borderRadius: 999, boxShadow: '0 1px 3px rgba(0,0,0,.2)' }}>
            {showImg ? '사진 바꾸기' : preview ? '사진을 불러오지 못했습니다 · 다시 올리기' : '사진 고르기'}
          </span>
        </label>
        {err.photo ? <span role="alert" style={{ fontSize: 12, color: 'var(--err)' }}>{err.photo}</span>
          : file ? (
            <span style={{ fontSize: 12, color: 'var(--muted)', display: 'flex', gap: 8, alignItems: 'center' }}>
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{file.name} · 저장하면 올라갑니다</span>
              <button type="button" onClick={unpick} style={{ ...S.btnLink, height: 24, padding: '0 6px', fontSize: 12 }}>선택 취소</button>
            </span>
          ) : <span style={{ fontSize: 12, color: 'var(--muted)' }}>jpg · png · webp, 5MB 이하</span>}
      </div>
    </Drawer>
  )
}
