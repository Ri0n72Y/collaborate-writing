import { maxStability, upgrades, isUpgrade, type UpgradeId, type Explorer, type Outcome } from '../combat/model.ts'
export type { Explorer } from '../combat/model.ts'
export type RoomKind = 'entrance' | 'empty' | 'salvage' | 'supply' | 'combat'
export interface Room { id: string; x: number; y: number; kind: RoomKind }

// Authored fixture, not a final map or balance table.
export const rooms: readonly Room[] = [
  { id: 'A1', x: 0, y: 0, kind: 'salvage' },
  { id: 'B1', x: 1, y: 0, kind: 'empty' },
  { id: 'C1', x: 2, y: 0, kind: 'supply' },
  { id: 'D1', x: 3, y: 0, kind: 'salvage' },
  { id: 'A2', x: 0, y: 1, kind: 'entrance' },
  { id: 'B2', x: 1, y: 1, kind: 'salvage' },
  { id: 'C2', x: 2, y: 1, kind: 'combat' },
  { id: 'D2', x: 3, y: 1, kind: 'combat' },
  { id: 'A3', x: 0, y: 2, kind: 'empty' },
  { id: 'B3', x: 1, y: 2, kind: 'supply' },
  { id: 'C3', x: 2, y: 2, kind: 'salvage' },
  { id: 'D3', x: 3, y: 2, kind: 'empty' },
]
export const entrance = 'A2'
export const balance = { initialSignal: 100, exploreCost: 12, capWear: 6, recovery: 18 } as const
export const roomLabel: Record<RoomKind, string> = { entrance: '入口', empty: '安全区', salvage: '物资', supply: '补给', combat: '遭遇' }

export interface Run {
  explorer: Explorer
  position: string
  visited: readonly string[]
  claimed: readonly string[]
  signal: number
  signalCap: number
  cargo: number
  stability: number
  encounter: string | null
  cleared: readonly string[]
  build: readonly UpgradeId[]
  buildChoices: number
}
export interface Report { reason: 'withdrawn' | 'disconnected' | 'defeated'; found: number; retained: number; explored: number }
export interface ExpeditionState { run: Run | null; stash: number; report: Report | null }
export type Command = { type: 'start'; explorer: Explorer } | { type: 'move'; id: string } | { type: 'collect' } | { type: 'withdraw' } | { type: 'choose'; upgrade: UpgradeId } | { type: 'resolve'; roomId: string; outcome: Outcome; stability: number }

export function initialState(): ExpeditionState {
  return { run: null, stash: 0, report: null }
}

export function neighbors(id: string): Room[] {
  const room = rooms.find(r => r.id === id)
  return room ? rooms.filter(r => Math.abs(r.x - room.x) + Math.abs(r.y - room.y) === 1) : []
}

export function visibleRooms(run: Run): Room[] {
  const frontier = neighbors(run.position).map(r => r.id)
  return rooms.filter(r => run.visited.includes(r.id) || frontier.includes(r.id))
}

export function canCollect(run: Run): boolean {
  const kind = rooms.find(r => r.id === run.position)?.kind
  return !run.encounter && !run.claimed.includes(run.position) && (kind === 'salvage' || (kind === 'supply' && run.signal < run.signalCap))
}

// A fixed prototype reward: B2 salvage and encounter victories grant a choice, capped by unowned upgrades.
function grantChoice(run: Run): number {
  return Math.min(Object.keys(upgrades).length - run.build.length, run.buildChoices + 1)
}

function finish(state: ExpeditionState, run: Run, reason: Report['reason']): ExpeditionState {
  // Prototype policy: disconnection forfeits all cargo; final probabilistic loss/recovery is undecided.
  const retained = reason === 'withdrawn' ? run.cargo : 0
  return { run: null, stash: state.stash + retained,
    report: { reason, found: run.cargo, retained, explored: run.visited.length - 1 } }
}

export function reduce(state: ExpeditionState, command: Command): ExpeditionState {
  const run = state.run
  if (command.type === 'start') {
    if (run) return state
    return { ...state, report: null, run: { explorer: command.explorer, position: entrance,
      visited: [entrance], claimed: [], signal: balance.initialSignal, signalCap: balance.initialSignal, cargo: 0, stability: maxStability, encounter: null, cleared: [], build: [], buildChoices: 0 } }
  }
  if (!run) return state
  if (command.type === 'resolve') {
    if (!run.encounter || command.roomId !== run.encounter || !Number.isFinite(command.stability)
      || command.stability < 0 || command.stability > run.stability) return state
    if (command.outcome === 'defeat' && command.stability === 0) return finish(state, run, 'defeated')
    if (command.outcome !== 'victory' || command.stability <= 0) return state
    return { ...state, run: { ...run, stability: command.stability, encounter: null,
      cleared: [...run.cleared, command.roomId], cargo: run.cargo + 2, buildChoices: grantChoice(run) } }
  }
  if (run.encounter) return state
  if (command.type === 'choose') {
    if (!run.buildChoices || !isUpgrade(command.upgrade) || run.build.includes(command.upgrade)) return state
    return { ...state, run: { ...run, build: [...run.build, command.upgrade], buildChoices: run.buildChoices - 1 } }
  }
  if (command.type === 'move') {
    if (!neighbors(run.position).some(r => r.id === command.id)) return state
    if (run.visited.includes(command.id)) return { ...state, run: { ...run, position: command.id } }
    const signalCap = Math.max(0, run.signalCap - balance.capWear)
    const signal = Math.max(0, Math.min(signalCap, run.signal - balance.exploreCost))
    const next = { ...run, position: command.id, signal, signalCap, visited: [...run.visited, command.id] }
    if (signal === 0) return finish(state, next, 'disconnected')
    const encounter = rooms.find(r => r.id === command.id)?.kind === 'combat' ? command.id : null
    return { ...state, run: { ...next, encounter } }
  }
  if (command.type === 'collect') {
    if (!canCollect(run)) return state
    const kind = rooms.find(r => r.id === run.position)?.kind
    return { ...state, run: { ...run, claimed: [...run.claimed, run.position],
      signal: kind === 'supply' ? Math.min(run.signalCap, run.signal + balance.recovery) : run.signal,
      cargo: run.cargo + (kind === 'salvage' ? 1 : 0),
      buildChoices: run.position === 'B2' ? grantChoice(run) : run.buildChoices } }
  }
  if (command.type === 'withdraw' && run.position === entrance) return finish(state, run, 'withdrawn')
  return state
}
