# Contributing

Thank you for helping! You can fork the project and take it wherever you like; you can also send your improvements
back so everyone benefits.

## Ideas and bugs

Open an issue. For a big change, describe your plan in an issue **before** writing code.
Never include keys, tokens, personal data or screenshots of private rooms.

## Set up

```bash
npm ci
npm --prefix functions ci
npm run dev          # demo mode, no account needed
npm run test:all     # interface and server tests
npm run build        # type check and production build
```

To try the server side, use your own Firebase project ([docs/SETUP.md](docs/SETUP.md)).

## Pull requests

1. Fork, then create a branch: `feature/…` or `fix/…`.
2. Keep one subject per pull request.
3. Add or update tests; `npm run test:all` and `npm run build` must pass (GitHub runs both).
4. For visible changes, add a screenshot taken in demo mode.
5. Describe what changed, why, and what you did not test.

Contributions are accepted under the [Apache License 2.0](LICENSE) (see section 5 of the license).

## Style

- TypeScript, no `any` without a reason.
- Decisions go in pure, tested functions; components and Firebase adapters stay thin.
- No new dependency without explaining why.
- Existing interface texts and code comments are in French. English is welcome in new code.

## Good first contributions

- **Translate the interface**: move the French strings into a translation file and add English.
- **New AI provider** ([how](docs/ARCHITECTURE.md#adding-an-ai-provider)).
- **Skills, next step**: several owners, transfer history, usage counter, a tool for bots to propose a skill.
- Long rooms: a "load older messages" button.
- Mobile layout.
- Verify email addresses before granting access.

## Working with AI agents

Pull requests written with AI agents are welcome. You are responsible for them: read the diff, run the tests, and
say so in the description.

## Be kind

Assume good intentions, criticise code and not people, and welcome newcomers.
