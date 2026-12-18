# PARAR DE FUMAR

Um **PWA (Progressive Web App)** 100% gratuito, sem anúncios e sem cadastro, criado por **Thiago Costa** durante sua própria jornada para largar o tabagismo, recuperar o fôlego e ganhar mais tempo de qualidade com a família.

---

## Principais Funcionalidades

- **Controle por intervalo real**: informe quantas horas fica acordado e sua meta diária de cigarros. O botão principal fica **verde** quando está liberado e **vermelho** com contagem regressiva enquanto ainda não é a hora (com suporte a registro retroativo caso você tenha esquecido de marcar antes).
- **Acolhimento sem culpa + incentivo**: ao sentir fissura no vermelho, você escolhe entre esperar (recebendo uma mensagem animada e divertida de incentivo) ou registrar a fraquejada sem julgamentos para recomeçar o próximo intervalo.
- **Respiração SOS de 1 minuto**: guia visual interativo (`4s inspire • 4s segure • 6s solte`) para atravessar os picos de fissura.
- **Aba Apoio (Tratamento)**: controle de adesivos (patches), chicletes de nicotina sob demanda e remédios com horários fixos ou por intervalo — incluindo aviso especial para evitar **Bupropiona após as 18h** por conta do sono, botão **Desfazer** no banner de confirmação de dose e indicador de doses pendentes na barra inferior e no atalho da tela inicial.
- **Aba Evolução**: organizada em 3 sub-abas (**Resumo**, **Saúde** e **Histórico**) com acesso direto pelos cards da tela inicial — economia acumulada em reais, linha do tempo vertical com 8 marcos de recuperação da saúde, grade de conquistas em 2 colunas, análise de gatilhos e horários críticos, sugestão automática de desmame gentil (`-1 cigarro/dia` após 3 dias na meta), compartilhamento do progresso e histórico completo com exclusão confirmada.
- **Alternativas opcionais**: acompanhamento separado para quem também deseja controlar outros hábitos alternativos (1 a 2x/dia).
- **Notificações Web Push em segundo plano**: avisa mesmo com a **tela apagada e o PWA fechado** no Chrome Android e iPhone (iOS 16.4+ na Tela de Início), cobrindo **"Avisar quando ficar verde"** e lembretes de remédios/adesivos, com botão de teste em 6 segundos nos **Ajustes**.
- **Backup offline (`.json`)**: exporte e restaure todo o seu histórico direto pelo navegador, sem login e sem banco de dados.
- **Experiência PWA nativa**: feedback tátil via Web Vibration API, suporte a **Tema Escuro (padrão) e Tema Claro** (alternável em **Ajustes → Aparência** e no topo de `/conheca`, sincronizado com `theme-color` do PWA) e modais cross-platform com fechamento ao tocar fora.

---

## Arquitetura (100% Web / PWA)

O projeto é focado exclusivamente em **Web/PWA** (sem dependências nativas de Expo Go, APK ou EAS Build):

- **Frontend**: [Expo Router](https://docs.expo.dev/router/introduction/) (`expo` + `expo-router` + `react-native-web`).
- **PWA**: `public/manifest.json` e Service Worker `public/sw.js` (recebe eventos `push` em segundo plano e abre a rota correta no `notificationclick`).
- **Backend Serverless (Vercel Functions em `api/push/`)**:
  - `GET /api/push/config`: informa se o Web Push está configurado e retorna a chave pública VAPID.
  - `POST /api/push/schedule`: cancela agendamentos anteriores e agenda o próximo aviso no **Upstash QStash** (`Upstash-Not-Before` / `Upstash-Delay`), detalhando erros de autenticação ou região caso ocorram.
  - `POST /api/push/send`: valida a assinatura HMAC do webhook e dispara a notificação via `web-push` com `urgency: 'high'`.

---

## Estrutura do Projeto

```text
├── api/
│   ├── _pushAuth.js            # Configuração VAPID/QStash e validação HMAC
│   └── push/
│       ├── config.js           # GET /api/push/config
│       ├── schedule.js         # POST /api/push/schedule
│       └── send.js             # POST /api/push/send
├── public/
│   ├── index.html              # HTML base do PWA
│   ├── manifest.json           # Manifesto instalável (standalone)
│   └── sw.js                   # Service Worker (eventos push e clique)
├── src/
│   ├── app/
│   │   ├── (tabs)/             # Telas principais (Início, Evolução, Apoio, Ajustes)
│   │   ├── conheca.tsx         # Landing page de apresentação (/conheca)
│   │   └── onboarding.tsx      # Configuração inicial
│   ├── components/             # Modais, gráficos, botões, cabeçalho (ScreenHeader), abas (SegmentedControl) e simulador da landing
│   ├── constants/              # Tema, conquistas, marcos de saúde e gatilhos
│   ├── context/                # Estado global, persistência e tema (AppContext e ThemeContext)
│   ├── services/               # backup.ts, haptics.ts, notifications.ts, webPush.ts
│   └── utils/                  # Cálculos de intervalo, saúde, economia e horários
├── app.json                    # Configuração Expo Web/PWA
└── vercel.json                 # Build, headers de /sw.js e rewrite SPA
```

---

## Desenvolvimento Local

```bash
# 1. Instalar dependências
npm install --legacy-peer-deps

# 2. Rodar servidor de desenvolvimento Web
npm run web

# 3. Gerar build estático Web/PWA (pasta dist/)
npm run build:web

# 4. Verificações de qualidade
npm run lint
npm run typecheck
```

---

## Deploy na Vercel & Configuração do Web Push

O deploy do frontend + funções serverless (`api/`) é automático na Vercel usando `vercel.json`.

Para habilitar as **notificações com a tela apagada**:

1. Gere um par de chaves VAPID:
   ```bash
   npx web-push generate-vapid-keys
   ```
2. Crie uma conta gratuita no [Upstash](https://upstash.com), acesse **QStash** e copie seu `QSTASH_TOKEN` (e `QSTASH_URL`, caso utilize endpoint regional).
3. Na **Vercel → Settings → Environment Variables**, configure:
   - `VAPID_PUBLIC_KEY` = `<sua-chave-publica-vapid>`
   - `VAPID_PRIVATE_KEY` = `<sua-chave-privada-vapid>`
   - `QSTASH_TOKEN` = `<seu-token-do-upstash-qstash>`
   - `QSTASH_URL` = *(opcional, padrão `https://qstash.upstash.io`)*
4. Faça um novo deploy na Vercel após salvar as variáveis.

### Privacidade

- Todo o histórico de cigarros, fissuras, economia e itens de apoio fica salvo **apenas localmente** no navegador do usuário.
- Quando o usuário opta por ativar as notificações em segundo plano, apenas a assinatura anônima do navegador (`PushSubscription`) e o conteúdo do lembrete agendado passam pelo agendador para entrega no horário certo.

---

## Aviso & Licença

Este aplicativo é uma ferramenta gratuita de **apoio comportamental** e não substitui acompanhamento médico.

Distribuído sob a licença **MIT** — veja [LICENSE](./LICENSE).
