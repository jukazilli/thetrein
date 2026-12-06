# Nosso Treino — recuperação do deployment

Recuperação **parcial** do código-fonte do aplicativo publicado em https://nosso-treino-bice.vercel.app/ (Next.js).

Deployment de origem: `dpl_ExJXayzjnkxtFixcn9yedsntgPPK`. A listagem da Vercel contém 21 arquivos-fonte em `src/`. Os 15 arquivos recuperados integralmente estão na raiz do projeto Next.js, onde está `package.json`; o prefixo `src/` da listagem de deployment foi removido.

## Arquivos ainda pendentes

O conector da Vercel devolveu conteúdo truncado para os seguintes arquivos. Não foram incluídos fragmentos incompletos:

- `app/trainer.jsx` — `b63569081db62ff5689d1b44ce18e62d9c625b36`
- `app/login.jsx` — `8904ae3b6e642bdb9036025f872f2059d4e175b6`
- `app/program.js` — `9481fdcc7a2b52ad98f9c9a9302a476c923c3261`
- `app/style.css` — `0237bd4a99de082045aae55cd258b36a5dfd189b`
- `app/mcp/route.js` — `c72152b2ee1a45241d3501950f7c9835000c2237`
- `lib/db.js` — `36faad9ca0459daed2a27d091e3e7dd73db52c6d`

Esta recuperação não constitui uma versão executável até que os seis arquivos sejam obtidos integralmente. Não foram recuperados dados de usuários, histórico do banco, segredos ou variáveis de ambiente. O deployment existente não foi alterado.

## Próximos passos

Obter os seis arquivos faltantes no deployment original pela API autenticada da Vercel (Get Deployment File Contents), conferir os arquivos e completar o repositório. Depois, instalar dependências, configurar `DATABASE_URL`, `NEON_AUTH_BASE_URL` e `NEON_AUTH_COOKIE_SECRET` em ambiente seguro (nunca no Git), executar o build e validar as funcionalidades antes de atualizar o app.
