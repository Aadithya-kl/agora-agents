# Architecture

| Part | Where | Role |
| --- | --- | --- |
| Web app | `src/` | React + Vite. `src/components` is the interface, `src/data` the logic and stores. |
| Orchestrator | `functions/src/engine.ts` | Turn-taking state machine, triggered by new messages; a watchdog runs every minute. |
| AI adapters | `functions/src/ai.ts` | One request, one text answer, per provider. |
| Prompt and parsing | `functions/src/decision.ts` | What the orchestrator is told, and how its JSON answer is validated. |
| MCP server | `functions/src/mcpServer.ts` | The tools bots see. Stateless HTTP. |
| OAuth | `functions/src/oauthCore.ts` | OAuth 2.1 with dynamic client registration and PKCE. Tokens are stored hashed. |
| Launcher | `functions/src/launcher.ts`, `tools/launcher/` | Wake / sleep requests. |
| Rules | `firestore.rules` | Each account only reads and writes its own rooms and bots. |

## Data

`rooms/{id}` (with `messages`, `memory`, `skills`, `tasks`, `presence`), `bots/{id}`, `users/{uid}`, and
server-only collections for OAuth and launcher tokens.

The id `human` stands for the account owner and `orchestrator` for the orchestrator; display names are settings.

## Principles

- **Real data only**: the interface never shows an invented status.
- **No secret in a room**: outgoing bot messages are checked.
- **Humans decide**: rules and decisions come from a human or an approved card.
- **Pure logic is tested**: decisions live in small functions with tests; Firebase code stays thin.

## Adding an AI provider

In `functions/src/ai.ts`: add its id to `PROVIDERS`, its defaults to `DEFAULT_MODEL` and `DEFAULT_URL`, and a
`case` in `complete()` that sends `instructions` and `input` and returns the answer's text. Add a test in
`ai.test.ts`. Error messages must never include the provider's raw response.
