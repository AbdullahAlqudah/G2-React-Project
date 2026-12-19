# CareerPath-AI

CareerPath-AI is a Laravel API and React foundation for a career-learning platform.

The backend uses Laravel 12.

## Install

```sh
cd backend
composer install
copy .env.example .env
php artisan key:generate
# Configure careerpath_ai in .env, then:
php artisan migrate
php artisan db:seed
php artisan serve
```

```sh
cd frontend
npm install
copy .env.example .env
npm run dev
```

Do not run destructive migration commands against an existing database. Development seeding is rerunnable and payment rows are simulated fixtures.

## Environment

Set database credentials, `FRONTEND_URL`, Gemini placeholders, Stripe placeholders, and development account variables in backend `.env`. Set `VITE_API_URL` in frontend `.env`. Secrets must never be placed in frontend variables or committed.

## Development accounts

`DEV_ADMIN_EMAIL` and `DEV_ACCOUNT_PASSWORD` define development credentials. Seeded student/instructor accounts use predictable development addresses and the same development password. There are 1 admin, 5 approved instructors, 2 pending instructors, and 10 students.

## Checks

```sh
cd backend
php artisan test
vendor/bin/pint
cd ../frontend
npm run lint
npm run build
```

## Marketplace (DEV 2)

See [Marketplace setup, testing and integration notes](docs/marketplace.md).
