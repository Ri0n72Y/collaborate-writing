import { useStore } from 'zustand'
import type { StoreApi } from 'zustand/vanilla'
import { upgrades, buildLabel, type UpgradeId } from '../combat/model'
import { balance, canCollect, entrance, neighbors, rooms, roomLabel, type Command, type ExpeditionState } from './model'

export function ExpeditionPanel({ store, dispatch }: {
  store: StoreApi<ExpeditionState>
  dispatch: (command: Command) => void
}) {
  const { run, stash, report } = useStore(store)
  if (!run) return <section className="hideout panel">
    <h1>空洞远征 · 藏身处</h1>
    <p>仓库物资：<output aria-label="仓库物资">{stash}</output></p>
    {report && <section aria-label="远征结算" className="report">
      <strong>{report.reason === 'withdrawn' ? '安全撤离' : report.reason === 'defeated' ? '替身消散' : '信号失联'}</strong>
      <p>探索 {report.explored} 个区域 · 收集 {report.found} · 带回 {report.retained}</p>
      {report.reason !== 'withdrawn' && <p>原型规则：失败时丢失本次物资。</p>}
    </section>}
    <p>选择进入空洞的主角（另一位留在外部通信）。</p>
    <button onClick={() => dispatch({ type: 'start', explorer: 'A' })}>主角 A 出发</button>
    <button onClick={() => dispatch({ type: 'start', explorer: 'B' })}>主角 B 出发</button>
    <small>当前为探索与战斗原型，未接入正式存档。</small>
  </section>
  const room = rooms.find(r => r.id === run.position)!
  return <>
    <header className="expedition-hud">
      <h1>空洞远征</h1>
      <div className="stats">
        <span>同步率 <output aria-label="当前同步率">{run.signal}</output> / <output aria-label="同步率上限">{run.signalCap}</output></span>
        <span>稳定值 <output aria-label="稳定值">{run.stability}</output></span>
        <span>物资 <output aria-label="携带物资">{run.cargo}</output></span>
        <span>构筑 <output aria-label="远征构筑">{buildLabel(run.build)}</output></span>
        <span>主角 {run.explorer} · <output aria-label="当前房间">{run.position}</output></span>
      </div>
      <div className="signal-track" role="meter" aria-label="同步率" aria-valuemin={0} aria-valuemax={balance.initialSignal} aria-valuenow={run.signal}>
        <div className="signal-cap" style={{ width: run.signalCap + '%' }}/>
        <div className="signal-current" style={{ width: run.signal + '%' }}/>
      </div>
      <small>青色：当前位置 · ?：未知房间 · 点击邻接房间移动</small>
      {run.buildChoices > 0 && <details className="build-choices" open>
        <summary>可选构筑（{run.buildChoices}）</summary>
        <div className="action-row">
          {(Object.keys(upgrades) as UpgradeId[]).filter(id => !run.build.includes(id)).map(id =>
            <button key={id} title={upgrades[id].description} onClick={() => dispatch({ type: 'choose', upgrade: id })}>
              {upgrades[id].name}<small>{id === 'split' ? '三向弹幕' : '最多贯穿三敌'}</small>
            </button>
          )}
        </div>
        <small>近战获得剑气，远程强化原有弹丸。可稍后选择。</small>
      </details>}
    </header>
    <section className="expedition-actions">
      <p>{roomLabel[room.kind]}{run.cleared.includes(room.id) ? '（已清理）' : run.claimed.includes(room.id) ? '（已搜集）' : ''} · 未知移动消耗 {balance.exploreCost} 同步率，上限磨损 {balance.capWear}</p>
      <div className="action-row" aria-label="邻接房间">
        {neighbors(run.position).map(r => <button key={r.id} onClick={() => dispatch({ type: 'move', id: r.id })}>
          {r.id} {run.visited.includes(r.id) ? roomLabel[r.kind] + ' · 免费' : '未知 · 探索'}
        </button>)}
      </div>
      <div className="action-row">
        {(room.kind === 'salvage' || room.kind === 'supply') && <button disabled={!canCollect(run)} onClick={() => dispatch({ type: 'collect' })}>
          {room.kind === 'salvage' ? '搜集物资' : '恢复同步率'}
        </button>}
        <button disabled={run.position !== entrance} onClick={() => dispatch({ type: 'withdraw' })}>撤离</button>
        {run.position !== entrance && <small>回到入口即可撤离。</small>}
      </div>
    </section>
  </>
}
