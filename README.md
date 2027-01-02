# Status Equipamentos Moveis Mina (React + Vite + Supabase)

Projeto migrado de HTML/JS puro para React com Vite, preparado para deploy no Vercel e persistencia no Supabase.

## 1. Rodar localmente

```bash
npm install
npm run dev
```

A aplicacao abre normalmente em `http://localhost:5173`.

## 2. Configurar Supabase

1. Crie um projeto no Supabase.
2. Rode o SQL de [supabase.sql](supabase.sql).
3. Copie `.env.example` para `.env`.
4. Preencha:

```env
VITE_SUPABASE_URL=https://SEU-PROJETO.supabase.co
VITE_SUPABASE_ANON_KEY=SUA_CHAVE_ANON
```

Sem essas variaveis, o app funciona em modo local usando `localStorage`.

## Fotos do checklist no mapa de avarias

No Mapa de Avarias, selecione o veiculo e a area do diagrama, escolha as fotos dos checklists, informe o nome de cada foto e salve a avaria. Depois de salvas, as fotos deixam de aparecer na selecao e ficam no historico da area escolhida. Fotos de checklists sem veiculo identificado aparecem para todos os veiculos ate serem salvas; confira sua origem antes de seleciona-las. O registro e uma copia independente no historico do mapa e nao altera o checklist nem a Gestao de Avarias.

No historico da area, usuarios com acesso ao mapa e as permissoes especificas "Editar mapa de avarias" ou "Excluir mapa de avarias", configuradas pelo administrador, podem alterar ou remover registros. Essas permissoes sao independentes das demais telas. Ao excluir um registro ou retirar uma foto e salvar, a foto do checklist volta a ficar disponivel se nao estiver salva em outra area.

Para salvar o mapa no Supabase, execute as atualizacoes de `acessos_sistema`, a criacao da tabela `historico_avarias_mapa` e suas politicas em [supabase.sql](supabase.sql) antes de atualizar a aplicacao. Na primeira execucao, usuarios que ja tinham acesso ao mapa conservam as permissoes de edicao e exclusao equivalentes as permissoes anteriores. Dados locais ficam apenas no navegador em que foram registrados.

## 3. Tabela usada

Tabela: `equipamentos_mina`

Tabela: `jps_mina`

Colunas:
- `id`
- `nome`
- `status`
- `causa`
- `descricao`
- `hora_inicio`
- `hora_fim`
- `data_hora_cadastro`
- `created_at`

As duas tabelas seguem a mesma estrutura para manter os cadastros e a visualizacao de status em paginas separadas.

## 4. Deploy no Vercel

1. Suba este repositorio no GitHub.
2. Importe o projeto no Vercel.
3. Em `Settings > Environment Variables`, adicione:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
4. Build command: `npm run build`
5. Output directory: `dist`

`vercel.json` ja inclui rewrite para SPA do React.
