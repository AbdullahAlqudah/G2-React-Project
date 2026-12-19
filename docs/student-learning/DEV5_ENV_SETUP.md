# DEV5 environment handover

Environment owner: confirm existing team database and local connection settings. DEV5 does not own shared environment configuration.

Required for live Gemini study chat and written grading in backend/.env:

    GEMINI_API_KEY=<private valid key>
    GEMINI_MODEL=<supported model identifier>

Verified in backend/config/services.php. Provider timeout: 60 seconds. Keep the key server-side and never commit it. Run php artisan config:clear after configuration changes.

Confirm DB_CONNECTION, DB_HOST, DB_PORT, DB_DATABASE, DB_USERNAME, DB_PASSWORD, APP_URL, FRONTEND_URL and SANCTUM_STATEFUL_DOMAINS with the environment owner. Local MariaDB port 3307 previously returned unknown database careerpath_ai. Do not run migrate:fresh against team data.

Mocked AI tests do not prove live provider access. Verify authenticated study chat and written grading using synthetic content after environment setup.