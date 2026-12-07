// 디자인에 없는 화면. 보드의 "지원 모델"로 고를 검증 모델을 관리한다. 백엔드에 삭제 API는 없다.
import { useCallback, useState } from 'react'
import { api, errMsg } from '../shared/api.js'
import { Drawer, Empty, Field, PageHead, S, Table, usePoll, useUi } from './ui.jsx'

const HEAD = ['모델', '형식', '설명', '저장소', ''].map((label) => ({ label }))
HEAD[4].style = { padding: 0 }

export default function Models() {
  const ui = useUi()
  const [models, setModels] = useState(null)
  const [drawer, setDrawer] = useState(null)

  const load = useCallback(() => {
    api.get('/api/admin/models').then(setModels).catch((e) => ui.toast(errMsg(e), 'err'))
  }, [ui])
  usePoll(load, 0)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <PageHead title="검증 모델" desc="학생이 바로 배포할 수 있는 모델. 공개 GitHub 저장소 최상위에 bori.yaml이 있어야 합니다."
        action={<button onClick={() => setDrawer({ id: null })} style={S.btnPrimary}>모델 등록</button>} />
      <Table minWidth={860} head={HEAD}>
        {(models || []).map((m) => (
          <tr key={m.id}>
            <td style={{ ...S.td, fontWeight: 600 }}>{m.name}</td>
            <td style={{ ...S.td, fontSize: 13 }}>{m.format}</td>
            <td style={{ ...S.td, fontSize: 13, color: 'var(--muted)', maxWidth: 320 }}>{m.description || '—'}</td>
            <td style={{ ...S.td, fontSize: 13 }}><a href={m.repoUrl} target="_blank" rel="noreferrer" style={{ ...S.mono, fontSize: 12 }}>{m.repoUrl.replace(/^https?:\/\/(www\.)?github\.com\//, '')}</a></td>
            <td style={{ ...S.td, textAlign: 'right', whiteSpace: 'nowrap' }}>
              <button className="ba-hov" onClick={() => setDrawer({ id: m.id })} style={S.btnLink}>수정</button>
            </td>
          </tr>
        ))}
        {models && models.length === 0 && <tr><td colSpan={5}><Empty>등록된 검증 모델이 없습니다.</Empty></td></tr>}
      </Table>
      {drawer && <ModelDrawer model={(models || []).find((m) => m.id === drawer.id)} onClose={() => setDrawer(null)} onSaved={() => { setDrawer(null); load() }} />}
    </div>
  )
}

function ModelDrawer({ model, onClose, onSaved }) {
  const ui = useUi()
  const [f, setF] = useState({ name: model?.name || '', format: model?.format || 'ONNX', description: model?.description || '', repoUrl: model?.repoUrl || '' })
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }))
  const submit = async () => {
    setBusy(true)
    try {
      const body = { ...f, name: f.name.trim(), repoUrl: f.repoUrl.trim() }
      if (model) await api.put(`/api/admin/models/${model.id}`, body)
      else await api.post('/api/admin/models', body)
      ui.toast(model ? '모델 정보를 수정했습니다.' : '검증 모델을 등록했습니다.')
      onSaved()
    } catch (e) { ui.toast(errMsg(e), 'err') } finally { setBusy(false) }
  }
  return (
    <Drawer title={`검증 모델 ${model ? '수정' : '등록'}`} submit={model ? '저장' : '등록'} onSubmit={submit} onClose={onClose} busy={busy}>
      <Field label="모델명"><input value={f.name} onChange={set('name')} placeholder="YOLOv8n" style={S.input} /></Field>
      <Field label="형식"><input value={f.format} onChange={set('format')} list="bori-model-formats" placeholder="ONNX" style={S.input} /></Field>
      <datalist id="bori-model-formats"><option value="ONNX" /><option value="TensorRT" /><option value="TFLite" /><option value="TFLite Micro" /></datalist>
      <Field label="설명"><textarea value={f.description} onChange={set('description')} rows={3} placeholder="실시간 객체 탐지. 카메라 입력 640×480 기준." style={{ padding: '8px 10px', border: '1px solid var(--input-bd)', borderRadius: 'var(--ctl-r)', background: 'var(--input-bg)', resize: 'vertical' }} /></Field>
      <Field label="GitHub 저장소"><input value={f.repoUrl} onChange={set('repoUrl')} placeholder="https://github.com/owner/repo" style={{ ...S.input, ...S.mono, fontSize: 13 }} /></Field>
    </Drawer>
  )
}
