# VIKO Library

Self-service library system for Vilniaus kolegija (bachelor's final project). Students find a book, reserve it at a branch, and borrow or return a copy by scanning its QR code; librarians confirm returns; students vote each month on which new books the library should buy.

## Stack

- **Backend:** ASP.NET Core (.NET 10), EF Core, PostgreSQL
- **Frontend:** React, TypeScript, Vite, Mantine
- **Tests:** xUnit + Testcontainers (real Postgres), Vitest + Testing Library
- **CI:** GitHub Actions: format, lint, build and tests on every push

## Prerequisites

- .NET SDK 10
- Node.js 22 LTS
- Docker Desktop (local database and backend tests)

## Run locally

1. Database: copy `.env.example` to `.env`, choose a password, then start Postgres (on port 5433):
   ```sh
   docker compose up -d
   ```
2. Backend: store the connection string as a user secret (same password as in `.env`), then run the API:
   ```sh
   dotnet user-secrets set "ConnectionStrings:Library" "Host=localhost;Port=5433;Database=library;Username=library;Password=<your password>" --project backend/src/Library.Api
   dotnet run --project backend/src/Library.Api --launch-profile https
   ```
   Health check: `/health`. API reference (Development only): `/scalar`.
3. Frontend:
   ```sh
   cd frontend
   npm install
   npm run dev
   ```
   Opens on http://localhost:5173.

## Tests and checks

```sh
dotnet test backend/Library.slnx      # needs Docker running
cd frontend && npm run lint && npm run typecheck && npm test
```

## Project layout

```
backend/
  src/Library.Api/          ASP.NET Core API
  tests/Library.Api.Tests/  integration tests (HTTP + real Postgres)
frontend/                   React app
compose.yaml                local Postgres
.github/workflows/ci.yml    CI
```

## Authentication

Sign-in is Microsoft Entra ID (multi-tenant app; the API accepts only the project's own tenant and VIKO's, see `Entra` in `appsettings.json`). The first sign-in creates the profile as Student; roles (Student, Librarian, Admin) live in the app database and admins change them through `PUT /api/users/{id}/role`.

- **Dev sign-in (default for `npm run dev`):** pick one of the seeded users. The browser sends `X-Dev-User: <externalId>`, which the API accepts only in Development.
- **Entra locally:** copy `frontend/.env.example` to `frontend/.env.local`. Personal Microsoft accounts can't sign in; use a work account from an allowed tenant.
- **First admin on a new database:** there is no seeded admin outside Development. After the person has signed in once, run
  `UPDATE "Users" SET "Role" = 'Admin' WHERE "Email" = '<their email>';`

## Deployment

To be added: hosting over HTTPS.
