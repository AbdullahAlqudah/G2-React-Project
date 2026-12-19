# DEV 5 — environment requirements

MEGA 01 adds no variables and does not edit .env or .env.example.
Use the team's existing Laravel APP_URL, APP_KEY, DB settings, FRONTEND_URL, SANCTUM_STATEFUL_DOMAINS and the Vite VITE_API_URL pointing at /api (not /api/v1). Keep the browser host consistent (localhost or 127.0.0.1) with the Sanctum setup.

Feature test execution uses process-only APP_ENV=testing, an ephemeral APP_KEY, DB_CONNECTION=sqlite, DB_DATABASE=:memory:, empty DB_URL, and array cache/session/mail. It never migrates the development database.

Later Gemini features should reuse the shared backend GeminiService and existing service configuration. Never put Gemini/Stripe secrets into React or reports. Coordinate changes with DEV 1/3/4 before adding any keys.
