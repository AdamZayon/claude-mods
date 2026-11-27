# barra-progresso

Mod para o Claude Code que mostra uma barra de progresso animada das tarefas do Claude, nas cores do próprio tema do Claude (laranja enquanto trabalha, verde quando termina).

- Faixa acima do prompt com barra, porcentagem e contagem (`75% (3/4)`)
- Tarefa atual com spinner animado e checklist completo (✔ feita, spinner em andamento, ○ pendente)
- Porcentagem ao lado da palavra animada do indicador "pensando…"
- Botão **Limpar** para esconder a faixa

Funciona com as listas de tarefas do Claude (TodoWrite e TaskCreate/TaskUpdate), no terminal, desktop, VS Code e celular.

## Instalação

No prompt de uma sessão do Claude Code:

```
/plugin install barra-progresso --marketplace AdamZayon/claude-mods
```

Responda `y` para adicionar o marketplace e escolha o escopo **user** para instalar em todos os projetos.

Ou pelo shell:

```bash
claude plugin install barra-progresso --marketplace AdamZayon/claude-mods
```

## Licença

MIT
