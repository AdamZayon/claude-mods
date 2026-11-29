import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, Timer } from 'claude-code'

import type { Status, Tarefa } from '../types'

const tarefasA = atom({ plugin: 'barra-progresso', key: 'tarefas' } as const, [] as Tarefa[])
const frameA = atom({ plugin: 'barra-progresso', key: 'frame' } as const, 0)

const LARGURA = 24
const SPIN = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏']

function progresso(ts: Tarefa[]) {
  const total = ts.length
  const feitas = ts.filter(t => t.status === 'completed').length
  const andando = ts.filter(t => t.status === 'in_progress').length
  // tarefa em andamento conta como meia
  const pct = total === 0 ? 0 : Math.round(((feitas + andando * 0.5) / total) * 100)
  return { total, feitas, pct, atual: ts.find(t => t.status === 'in_progress') }
}

// paleta Cara Nova
const AZUL = '#1F4BFF'
const ROXO = '#734BFF'
const ROSA = '#FF4FA3'
const CINZA = '#9AA3B5'

const hex = (c: string) => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)) as [number, number, number]
const mistura = (a: string, b: string, t: number) => {
  const x = hex(a), y = hex(b)
  return '#' + x.map((v, i) => Math.round(v + ((y[i] ?? v) - v) * t).toString(16).padStart(2, '0')).join('')
}

// mesmo degradê do logo: azul → roxo → rosa
const degrade = (t: number) => (t < 0.5 ? mistura(AZUL, ROXO, t * 2) : mistura(ROXO, ROSA, (t - 0.5) * 2))

// pixels da barra: degradê azul → rosa, com um brilho que corre pelos preenchidos
type Celula = { ch: string; cor: string }
function barra(pct: number, frame: number): Celula[] {
  const cheio = Math.round((pct / 100) * LARGURA)
  const brilho = cheio > 0 && pct < 100 ? frame % (cheio + 4) : -1
  const celulas: Celula[] = []
  for (let i = 0; i < LARGURA; i++) {
    if (i < cheio) {
      const base = degrade(LARGURA > 1 ? i / (LARGURA - 1) : 0)
      celulas.push({ ch: '■', cor: i === brilho ? mistura(base, '#FFFFFF', 0.55) : base })
    } else if (i === cheio && pct < 100) {
      celulas.push({ ch: '■', cor: mistura(CINZA, AZUL, frame % 6 < 3 ? 0.15 : 0.5) })
    } else {
      celulas.push({ ch: '■', cor: CINZA })
    }
  }
  return celulas
}

const icone = (s: Status, frame: number) =>
  s === 'completed' ? '✔' : s === 'in_progress' ? SPIN[frame % SPIN.length] : '○'

let timer: Timer | null = null

// liga o relógio da animação só enquanto há tarefa em andamento
async function animar($: EngineInterface) {
  const { atual } = progresso(await read($, tarefasA))
  if (atual && !timer) {
    timer = $.clock.every(120, () => { void update($, frameA, f => (f + 1) % 10000) })
  } else if (!atual && timer) {
    timer.cancel()
    timer = null
  }
}

export const register: Register = on => {
  timer = null

  // TodoWrite: lista completa a cada chamada
  on('tool.call', { tool: 'TodoWrite' }, async ($, e, next) => {
    const r = await next(e)
    try {
      const lista = e.todos.map((t, i) => ({
        id: String(i), titulo: t.content, ativo: t.activeForm, status: t.status,
      }))
      await update($, tarefasA, () => lista)
      await animar($)
    } catch {
      // a barra nunca atrapalha a ferramenta
    }
    return r
  })

  // TaskCreate / TaskUpdate: lista incremental
  on('tool.call', { tool: 'TaskCreate' }, async ($, e, next) => {
    const r = await next(e)
    try {
      const id = 'result' in r && r.result && !r.isError ? r.result.task.id : undefined
      if (id) {
        const nova: Tarefa = { id, titulo: e.subject, ativo: e.activeForm ?? e.subject, status: 'pending' }
        await update($, tarefasA, ts => {
          // lista nova depois que tudo terminou
          const base = ts.length > 0 && ts.every(t => t.status === 'completed') ? [] : ts
          return [...base.filter(t => t.id !== id), nova]
        })
      }
    } catch {
      // a barra nunca atrapalha a ferramenta
    }
    return r
  })

  on('tool.call', { tool: 'TaskUpdate' }, async ($, e, next) => {
    const r = await next(e)
    try {
      const i = e
      await update($, tarefasA, ts =>
        i.status === 'deleted'
          ? ts.filter(t => t.id !== i.taskId)
          : ts.map(t => t.id !== i.taskId ? t : {
              ...t,
              titulo: i.subject ?? t.titulo,
              ativo: i.activeForm ?? t.ativo,
              status: (i.status as Status | undefined) ?? t.status,
            }))
      await animar($)
    } catch {
      // a barra nunca atrapalha a ferramenta
    }
    return r
  })

  // porcentagem ao lado da palavra animada do spinner
  on('ui.render', { component: 'Spinner' }, async ($, e, next) => {
    const { total, pct } = progresso(await read($, tarefasA))
    if (total === 0) return next(e)
    return next({ ...e, props: { ...e.props, suffix: `… ${pct}%` } })
  })

  // a faixa acima do prompt
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const ts = await read($, tarefasA)
    if (e.props.hasSurvey || ts.length === 0) return next(e)

    const frame = await read($, frameA)
    const { total, feitas, pct, atual } = progresso(ts)
    const celulas = barra(pct, frame)
    const pronto = feitas === total
    const cor = pronto ? ROSA : AZUL
    const { Box, Text, Button, Progress } = $.ui.resolve(e)
    const terminal = e.surface === 'terminal'

    return (
      <Box flexDirection="column">
        <Box>
          {terminal ? (
            <Text>{celulas.map((c, i) => <Text key={String(i)} color={c.cor}>{c.ch}</Text>)}</Text>
          ) : (
            <Box width={LARGURA}>
              <Progress label="Progresso das tarefas" value={pct} max={100} valueText={`${feitas} de ${total}`} color={cor} />
            </Box>
          )}
          <Text bold color={cor}> {String(pct).padStart(3)}% </Text>
          <Text color={CINZA}>({feitas}/{total}) </Text>
          <Button key="limpar" label="Limpar" onPress={() => update($, tarefasA, () => [])} />
        </Box>
        <Text bold color={pronto ? ROSA : AZUL}>
          {pronto ? '✨ Tudo concluído!' : atual ? `${SPIN[frame % SPIN.length]} ${atual.ativo}` : '⏸ aguardando próxima tarefa'}
        </Text>
        {ts.map(t => (
          <Text key={t.id} color={t.status === 'completed' ? ROSA : t.status === 'in_progress' ? AZUL : CINZA}>
            {'  '}{icone(t.status, frame)}{' '}
            <Text strikethrough={t.status === 'completed'}>{t.titulo}</Text>
          </Text>
        ))}
      </Box>
    )
  })
}
