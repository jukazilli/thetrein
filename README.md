# Nosso Treino — recuperação do deployment

Recuperação **parcial** do código-fonte do aplicativo publicado em https://nosso-treino-bice.vercel.app/ (Next.js).

Deployment de origem: `dpl_ExJXayzjnkxtFixcn9yedsntgPPK`. A listagem da Vercel contém 21 arquivos-fonte em `src/`. A pasta `src/` é o prefixo da listagem de deployment; os arquivos recuperados serão colocados na raiz do projeto Next.js, onde está `package.json`.

## Arquivos ainda pendentes

O conector da Vercel devolveu conteúdo truncado para os seguintes arquivos. Não foram incluídos fragmentos incompletos:

- `app/trainer.jsx`
- `app/login.jsx`
- `app/program.js`
- `app/style.css`
- `app/mcp/route.js`
- `lib/db.js`

Esta recuperação não constitui uma versão executável até que os seis arquivos sejam obtidos integralmente. Não foram recuperados dados de usuários, histórico do banco, segredos ou variáveis de ambiente. O deployment existente não foi alterado.

## Próximos passos

Obter os seis arquivos faltantes no deployment original pela API autenticada da Vercel (Get Deployment File Contents), conferir os arquivos e completar o repositório. Depois, instalar dependências, configurar `DATABASE_URL`, `NEON_AUTH_BASE_URL` e `NEON_AUTH_COOKIE_SECRET` em ambiente seguro (nunca no Git), executar o build e validar as funcionalidades antes de atualizar o app.
