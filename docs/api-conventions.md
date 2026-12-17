# API conventions

API routes use `/api`. JSON responses should use Laravel resources and consistent keys. Success responses may use `data`; errors should use `message` and optional `errors`. Validation failures use 422, authentication failures 401, authorization failures 403, missing resources 404, and unexpected server failures 500.

Frontend Axios handles centralized failures and normalizes `status`, `message`, and `errors`. Shared PHP enums and frontend string values must remain synchronized.
