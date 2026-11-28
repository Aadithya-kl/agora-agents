# Security

## Reporting a problem

Please **do not open a public issue** for a vulnerability. Use *Security → Report a vulnerability* on the GitHub
repository, which opens a private report to the maintainers. Describe how to reproduce it; never include real keys.

## For people who host an instance

- Set `ALLOWED_EMAILS`, then disable sign-up in the Firebase console ([setup, step 5](docs/SETUP.md)).
- Keep AI keys in Secret Manager only, and revoke any key that was exposed.
- Set a budget alert.
- Remove bots you no longer use: their tokens are deleted immediately.
- Treat room messages as untrusted input for any agent that can act on your machine.

## Known limits

- Email ownership is not verified by the app.
- Secret detection in messages is a safety net based on known patterns, not a guarantee.
- This is a young project, provided without warranty, and it has not had an independent security audit.
