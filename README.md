# PH Nest API

Backend do PH Desktop, construído com NestJS, PostgreSQL, Redis, BullMQ e
Socket.IO.

## Requisitos

- Node.js 22.13 ou superior
- PostgreSQL 17
- Redis 7
- Um servidor SMTP

## Executar localmente

1. Copie `.env.example` para `.env` e preencha JWT e SMTP.
2. Instale as dependências e prepare o banco:

```bash
npm ci
npm run start:dev
```

A API fica em `http://localhost:3000/api` e, em desenvolvimento, a
documentação Swagger fica em `http://localhost:3000/docs`.

Para iniciar API, PostgreSQL e Redis com Docker:

```bash
docker compose up --build
```

## Variáveis de ambiente

| Variável | Descrição |
| --- | --- |
| `APP_PORT` | Porta HTTP, padrão `3000` |
| `CORS_ORIGINS` | Origens permitidas, separadas por vírgula |
| `TRUST_PROXY` | Use `true` atrás de um proxy confiável |
| `DATABASE_SUPABASE` | URL PostgreSQL |
| `DATABASE_SSL` | Habilita SSL no PostgreSQL |
| `DATABASE_SYNCHRONIZE` | Sincronização automática do TypeORM, apenas em desenvolvimento; mantenha `false` para bancos administrados no Supabase |
| `JWT_SECRET` | Segredo de assinatura dos tokens |
| `JWT_EXPIRES_IN` | Duração do access token, como `15m` |
| `REDIS_HOST` / `REDIS_PORT` | Conexão Redis |
| `REDIS_PASSWORD` / `REDIS_TLS` | Autenticação e TLS para Redis; habilite conforme o ambiente |
| `REFRESH_TOKEN_EXPIRES_IN` | TTL do refresh token em segundos |
| `SMTP_*` | Configuração de envio de e-mail |

Consulte [.env.example](.env.example) para a lista completa.
Quando TLS estiver habilitado para PostgreSQL ou Redis, o certificado do servidor
deve ser confiável para o processo Node.js. Para uma CA privada, configure
`NODE_EXTRA_CA_CERTS` com o caminho do certificado no ambiente de execução.
Senhas são limitadas a 72 bytes em UTF-8. Usuários com senhas anteriores que
ultrapassem esse limite precisam redefini-las.

## Rotas principais

- `POST /api/users`: cadastro.
- `GET /api/users`: listagem paginada, somente `ADMIN`.
- `GET /api/users/:id`: próprio usuário ou `ADMIN`.
- `POST /api/auth/login`: login.
- `POST /api/auth/refresh`: rotação do refresh token.
- `POST /api/auth/logout`: encerramento da sessão.
- `POST /api/auth/verify-email`: confirmação de e-mail.
- `POST /api/auth/forgot-password`: solicitação de recuperação.
- `POST /api/auth/reset-password`: alteração de senha.
- `GET /api/health/live`: processo ativo.
- `GET /api/health/ready`: PostgreSQL e Redis disponíveis.

## Socket.IO

O cliente deve enviar o access token em `handshake.auth.token`. Eventos
aceitos: `send_message`, `typing`, `call_request`, `call_accepted`,
`call_rejected`, `call_ended`, `webrtc_offer`, `webrtc_answer` e
`webrtc_ice_candidate`.

As sessões são armazenadas no Redis. O logout revoga a sessão correspondente;
trocar a senha invalida as sessões anteriores. Tokens emitidos antes dessa
mudança de formato deixam de funcionar e exigem um novo login.
Qualquer usuário ativo pode se comunicar com qualquer outro usuário ativo.
O gateway valida a sessão do destinatário antes de entregar eventos; uma
conexão revogada é desconectada na próxima tentativa de envio ou entrega.

O gateway aceita vários sockets por usuário, valida o usuário no banco e limita
eventos por conexão. Para executar mais de uma instância da API será necessário
configurar o adapter Redis do Socket.IO.

## Qualidade e release

```bash
npm run lint
npm test
npm run test:e2e
npm run build
npm audit --omit=dev --audit-level=high
```

O teste E2E requer PostgreSQL e Redis. A estrutura das tabelas utilizadas pela
aplicação deve ser administrada no Supabase; o projeto não aplica migrations.

O Swagger é desabilitado quando `NODE_ENV=production`.
