# auth — self-contained auth module

Email/password auth with stateless HS256 access tokens and opaque, rotating
refresh tokens. Portable: the core (`crypto`, `jwt`, `policy`, `service`,
`store`, `errors`) depends only on `hono/jwt` and Web Crypto. No database, no
HTTP framework, no Node builtins.

Derived from `istudarne/worker/auth/`, with three changes that make it fit more
than one project:

1. **Email verification is a policy, not a law.** istudarne refuses login until
   the address is verified; visao-game lets the user in and gates only the
   ranked and institutional leaderboards. `AuthPolicy.emailVerification` picks.
2. **Errors are `AuthError`, not `HTTPException`.** The upstream module could
   only live inside Hono. The host maps `AuthError.status` to its own shape.
3. **Refresh reuse has a leeway window.** See below, without it, SSR logs
   everybody out every time an access token expires.

## Files

| File              | What                                                                         |
| ----------------- | ---------------------------------------------------------------------------- |
| `policy.ts`       | the knobs projects disagree on, **start here**                               |
| `store.ts`        | `AuthStore` interface: implement it over your DB. The only persistence work. |
| `memory-store.ts` | reference `AuthStore`, and the double the specs run against                  |
| `service.ts`      | business logic. Framework-free.                                              |
| `crypto.ts`       | PBKDF2 passwords, SHA-256 token hashing, opaque tokens                       |
| `jwt.ts`          | HS256 access tokens (`sub` = user, `sid` = session)                          |
| `errors.ts`       | `AuthError`                                                                  |

## The refresh model

An access token is a 5–15 min JWT and is **never checked against the database**.
A refresh token is opaque, stored only as a SHA-256 hash, and rotated on every
use: the presented row is revoked and records its successor in `replacedById`.

Presenting an already-revoked token means one of two things, and the module must
tell them apart:

- `replacedById === null` - the session was signed out or revoked from the
  sessions screen. Deliberate. Refuse with `session_revoked`, punish nobody.
- `replacedById !== null` - the token was rotated. If it shows up again after
  `refreshReuseLeewaySeconds`, it leaked: revoke **every** session of that user
  (`session_reused`).

### Why the leeway window exists

Rotation is not atomic across parallel requests. A single page load can fire
several requests carrying the same refresh cookie; the first rotates it and the
rest arrive holding a token that is already revoked. Treating those as theft
signs the user out of everything, roughly every time the access token expires.

Inside the window they are accepted as what they are, a race. Outside it, the
theft check still holds. Auth0 calls the same thing "refresh token leeway".

This bug is latent upstream: istudarne's React client serialises refresh through
one `fetchWithRefresh`, which hides it. A server-rendered app has no such choke
point.

### The trap inside the window

Accepting the replay is only half of it. If the racing request rotates the token
it was handed, the chain forks: the first request's successor stays alive with
nobody holding its token, because the browser keeps whichever `Set-Cookie`
arrived last. Every race then leaks a session that lives out its full 30 days and
shows up on the user's sessions screen as a device they never signed in from.

So a replay inside the window does not rotate the token it presented. It follows
`replacedById` forward to whichever session in the chain is still live, and
rotates that one. One device, one session — and whichever response the browser
stored last is the live one.

### What stateless costs

Revoking a session cannot take effect faster than the access token's TTL,
because nothing checks the database on the way in. Pick `accessTokenTtlSeconds`
as the revocation lag you can live with. If you need instant revocation, you
need a database read per request, at which point the JWT is buying you nothing
and an opaque session cookie is the simpler design.

## Porting it

1. **Policy**: copy `DEFAULT_AUTH_POLICY`, change what you disagree with.
2. **Store**: implement `AuthStore` over your schema. `memory-store.ts` is the
   shortest complete example. `AuthProfile` is the per-project part of a user
   (this project keeps `course` there).
3. **Wire it**: `createAuthService({ store, policy, jwtSecret })`.
4. **Map errors**: `AuthError` carries a `status` and a stable `code`.
5. **Transport**: cookies and/or `Authorization: Bearer` are the host's problem.
   The service only deals in token strings.

## What is deliberately not here

Sending email. The service returns verification and reset tokens; delivering
them is the host's job, and every project has its own provider and copy.
