# Team workflow

Use short-lived feature branches from `main`, for example `feature/auth-api`, `feature/marketplace-ui`, or `fix/course-model`. Open a pull request for review, keep migrations and agreed schema unchanged, and do not commit secrets or `.env` files.

Run targeted tests and linters before requesting review. Backend and frontend teams should agree API contracts and avoid cross-feature edits unless coordinated.
