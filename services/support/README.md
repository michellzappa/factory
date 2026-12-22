# The support service

One support backend for the small factory apps, so that each app does not
build its own ([standards/feedback.md](../../standards/feedback.md)). An app
with its own support backend and its own Starlings workspace does not use it.

```
app or site ──> the app's own origin ──> factory-support ──> Starlings HQ, Support
                                              ^                      │
     the thread on the support screen <───────┴──── a person's reply ┘
```

## API

All calls are `POST` with a JSON body. Unknown keys are refused.

| Path | Body | Answer |
|---|---|---|
| `/v1/support/messages` | `app`, `token`, `id` (UUID), `kind`, `text` (4,000 characters), `platform`; optional `subject`, `version`, `build`, `language` | 204. The same `id` twice is one message. |
| `/v1/support/thread` | `app`, `token` | `{ messages: [{ id, from: "me" or "team", subject?, text, at }] }`, oldest first |
| `/v1/support/replies` | The Starlings reply, signed ([lib/app-intake.ts](../../lib/app-intake.ts)) | 204 |

- `kind` is `question`, `problem`, `idea` or `correction`.
- `platform` is `ios`, `ipados`, `macos`, `android` or `web`.
- `token` is 64 hex characters. The app makes it with a secure random
  generator at the first message and keeps it. The token opens the thread.
  The service stores a hash. Starlings gets the hash.
- Limits: 5 a minute for a sender and for an address, 30 a day for a sender,
  500 a day for an app. Then 429.

## Rules

- A message is stored before the app gets its answer. When Starlings is down,
  the message waits, and a later request sends it (`forwarded_at` is null).
  There is no cron: the account has no free cron trigger.
- A message is deleted after 365 days.
- The sender reads the reply under the app's name. The name of the person who
  answered stays in the inbox.
- No message text and no sender in the logs.

## Add an app

1. Add a row to `src/apps.ts`, then deploy.
2. Pass the two client paths through the app's own Worker with a service
   binding to `factory-support`. Keep the `cf-connecting-ip` header.
3. Build the support screen: feedback.md §2 and §3.
4. Update the app's privacy text and its store answers: it now collects
   customer support messages.

## Deploy

From this folder, on the Centaur-Labs account:

- `npx wrangler d1 migrations apply factory-support --remote`
- `npx wrangler deploy`

The secret `APP_INTAKE_KEY` has the same value as `FACTORY_APP_INTAKE_KEY` in
the Starlings Secrets Store. The keychain item is
`factory-starlings-app-intake`.
