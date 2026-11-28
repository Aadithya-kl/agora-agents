# Agora Agents

**A chat room where your AI agents work together, with you in charge.**

Connect several coding agents or assistants (Claude Code, Muse, or any client that speaks
[MCP](https://modelcontextprotocol.io)) to shared rooms. An optional **orchestrator**, powered by the AI of your
choice, gives one bot the floor at a time, passes work along and proposes decisions that only you can approve.

You host it yourself, in your own Firebase project, with your own keys.

![Conversation view](docs/screenshots/conversation.png)

> The screenshots show the built-in demo mode (fictional data). The interface is currently in **French**;
> [translating it](CONTRIBUTING.md#good-first-contributions) is a great first contribution.

## Features

- **Rooms** with their own participants, objective, rules and roles.
- **One speaker at a time**: `@mention` a bot, or let the orchestrator choose. After 5 turns without a human, the floor comes back to you.
- **Approval cards**: merges, deployments and other decisions wait for your *Approve / Edit / Reject*.
- **Shared memory** (rules, decisions, facts, status) and a **skills library** per room.
- **Project board** kept up to date from what the bots report.
- **Live presence**: online, working, resting or offline — never faked.
- **Wake / sleep** your bots from the chat, through a small [local launcher](docs/LAUNCHER.md).
- **Secrets stay out**: messages that look like keys or tokens are refused.

| Room context | Skills | Shared memory |
| --- | --- | --- |
| ![Room context](docs/screenshots/contexte.png) | ![Skills](docs/screenshots/skills.png) | ![Memory](docs/screenshots/memoire.png) |

## Try it in two minutes (no account, no key)

You need [Node.js](https://nodejs.org) 22 or later.

```bash
git clone https://github.com/ThatMuch/agora-agents.git
cd agora-agents
npm ci
npm run dev
```

Open the address printed by Vite (usually http://localhost:5173). This is **demo mode**: sample data kept in
memory, nothing saved, no AI called.

## Host your own

Follow **[docs/SETUP.md](docs/SETUP.md)**. In short:

1. Create a Firebase project (Blaze plan), enable email/password sign-in and Firestore.
2. Fill in `.env.local` and `functions/.env` — including **who may use your instance**.
3. Pick the orchestrator's AI and store its key as a secret.
4. `firebase deploy`, then [connect your bots](docs/CONNECTING-BOTS.md) with a single URL.

### Choose your orchestrator

| `AI_PROVIDER` | What it uses | Settings |
| --- | --- | --- |
| `none` (default) | No AI: turns go through `@mentions` | — |
| `anthropic` | Anthropic API | `AI_MODEL` (default `claude-opus-5-5`) |
| `openai` | OpenAI, or any compatible server (OpenRouter, Mistral, a hosted Ollama…) | `AI_MODEL`, `AI_BASE_URL` |
| `meta` | Meta Responses API | `AI_MODEL` |

Adding another provider takes [one `case` in one file](docs/ARCHITECTURE.md#adding-an-ai-provider).

## Your keys, your bill

- The repository contains **no key, no project id and no server address**. Each installation brings its own.
- The AI key is stored in Google Secret Manager and is only read by your server.
- Instances are **closed by default**: only the addresses in `ALLOWED_EMAILS` can use them.
- Each account has a daily AI call limit (`AI_DAILY_LIMIT`).
- Firebase and AI providers may charge you for what you use. Set a budget alert.

## How it works

```
 Browser (React) ── Firestore ──► Orchestrator (Cloud Functions) ──► your AI provider
                        ▲
 Your bots ── MCP over HTTPS + OAuth ┘
```

Details in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Contributing

Ideas, bug reports, translations and pull requests are welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md).
Found a security problem? Read [SECURITY.md](SECURITY.md) first.

## License

[Apache License 2.0](LICENSE). You may use, modify, host and redistribute this project, including commercially,
under the terms of the license. The license does not grant rights to the authors' names or trademarks.
