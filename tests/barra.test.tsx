import { expect, test } from 'claude-code/testing'

const BAND = (surface: 'terminal' | 'desktop') => ({
  plugin: 'barra-progresso', component: 'AbovePrompt', surface,
  props: { hasSurvey: false, isCollapsed: false, isWorking: true, maxRows: 20, bodyColumns: 80, scroll: { offset: 0, bodyRows: 20 } },
}) as const

test('mostra porcentagem e tarefa atual', async ($, on) => {
  let n = 0
  on('tool.call', (_, e) => e.tool === 'TaskCreate'
    ? ({ result: { task: { id: String(++n), subject: e.subject } } })
    : ({ result: { success: true, taskId: '1', updatedFields: ['status'] } }))

  await $.tool.call({ tool: 'TaskCreate', subject: 'Ler código', description: 'x', activeForm: 'Lendo código' })
  await $.tool.call({ tool: 'TaskCreate', subject: 'Escrever testes', description: 'x' })
  await $.tool.call({ tool: 'TaskUpdate', taskId: '1', status: 'completed' })
  await $.tool.call({ tool: 'TaskUpdate', taskId: '2', status: 'in_progress' })

  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount(BAND(surface) as never)
    expect((await ui.find({ type: 'Text', text: /%/ }))?.text).toContain('75%')
    expect((await ui.find({ type: 'Text', text: /Escrever testes/ }))).toBeTruthy()
    await ui.unmount()
  }
})
