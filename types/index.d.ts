export type Status = 'pending' | 'in_progress' | 'completed'
export type Tarefa = { id: string; titulo: string; ativo: string; status: Status }

declare module 'claude-code' {
  interface PluginState {
    'barra-progresso': { tarefas: Tarefa[]; frame: number }
  }
}
