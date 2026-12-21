# CareerPath AI

A bilingual career-learning platform with a Laravel 12 API and a React/Vite frontend. Students can browse courses, set career goals, complete assessments, and use optional AI guidance. Instructors manage learning content and administrators moderate the marketplace.

## Prerequisites

- PHP 8.4 and Composer 2 for the development and test toolchain. Enable PDO SQLite for the test suite and PDO MySQL for local MySQL development.
- Node.js 22.12 or later and npm.
- A dedicated local MySQL database if using the example backend configuration. The automated backend suite uses in-memory SQLite.

## Local setup

Clone the repository and open two terminals at its root. Use the same hostname in all local URLs so Sanctum cookies and CSRF work across the frontend and API.

### Backend

Run these commands from the repository root. On macOS or Linux, substitute `cp .env.example .env` for `Copy-Item`.

```powershell
cd backend
composer install
Copy-Item .env.example .env
php artisan key:generate
```

Edit `backend/.env` with credentials for your dedicated local database. The examples use `APP_URL=http://localhost:8000`, `FRONTEND_URL=http://localhost:5173` and `SANCTUM_STATEFUL_DOMAINS=localhost:5173,localhost:8000`. Set your own `DEV_ADMIN_EMAIL` and `DEV_ACCOUNT_PASSWORD` before seeding. Keep the database and credentials local.

```powershell
php artisan migrate
# Optional, for a disposable local development database only
php artisan db:seed
php artisan serve --host=localhost --port=8000
```

The development seeder creates admin, instructor, and student accounts and simulated marketplace records. The seeded instructor set includes approved and pending accounts. Email verification codes and reset links use the local Laravel log when `MAIL_MAILER=log`.

### Frontend

In the second terminal, run the following commands. The example `VITE_API_URL` points to `http://localhost:8000/api`.

```powershell
cd frontend
npm ci
Copy-Item .env.example .env
npm run dev -- --host localhost --port 5173 --strictPort
```

Open [http://localhost:5173](http://localhost:5173). Route addresses include `/login/student`, `/login/instructor`, and `/login/admin`.

## Integrations and team setup

- Keep actual provider keys, database credentials, local mail logs, private uploads, and environment files out of Git. Share only variable names and nonsecret defaults in the example files. Frontend `VITE_*` variables are public.
- Gemini, Google sign-in, and Stripe test checkout require separate backend configuration for their respective workflows. Leave provider credentials unset for routine work that does not need those integrations. Use test doubles for automated provider tests.
- Develop on a short-lived branch from `main`. Coordinate shared schema and API changes with the team. Open a pull request with the behavior changed, checks run, and any setup steps for reviewers.
- See [team workflow](docs/team-workflow.md), [API conventions](docs/api-conventions.md), [database notes](docs/database.md), and [marketplace and test checkout notes](docs/marketplace.md).

## Verification

From `backend`, verify that test database settings resolve to SQLite `:memory:` before starting PHPUnit. Use a disposable local copy if a database URL, cached configuration, or shell override is present.

```powershell
php vendor/bin/phpunit --do-not-cache-result
php vendor/bin/pint --test
```

From `frontend`, run the complete frontend checks. The PowerShell example discovers the tracked source tests by filename.

```powershell
$tests = Get-ChildItem src -Recurse -Filter *.test.js | Select-Object -ExpandProperty FullName
node --test $tests
npm run lint
npm run build
```
