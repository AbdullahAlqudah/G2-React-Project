# Developer 2 — Marketplace, Payments & Roadmap

## Local verification

Use the existing application setup (PHP >= 8.4.1, Composer, Node, database, Laravel and React).
Keep Laravel and Vite running on localhost ports 8000 and 5173. Use the same hostname in browser,
API URL and Sanctum configuration; configure stateful domains and CORS for the frontend origin.
Do not commit `.env`, API keys, database dumps, vendor, or node_modules.

| Page | Route |
| --- | --- |
| Landing | / |
| Catalog | /courses |
| Course details | /courses/:courseId |
| Instructor | /instructors/:instructorId |
| Wishlist | /wishlist |
| Shopping cart / order summary | /cart |
| Purchase history | /purchase-history |
| Payment status | /checkout/success, /checkout/cancel, /checkout/failed |
| AI recommendations and career goal | /recommendations |
| AI roadmap | /roadmap |

All private marketplace endpoints require an authenticated, active, verified student.
The temporary student sign-in form uses the existing DEV 1 Sanctum session endpoints.
Course discovery, public instructor profiles and lesson preview metadata remain public;
actual learning content and progress are owned by DEV 5.

## Stripe (sandbox only)

Set STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET in backend .env using a matching sandbox.
Set FRONTEND_URL to the Vite origin. After config changes clear the Laravel config cache
and restart its development server. Use Stripe CLI forwarding in a separate terminal:

```powershell
stripe listen --events "checkout.session.completed,checkout.session.async_payment_succeeded,checkout.session.async_payment_failed,checkout.session.expired" --forward-to http://127.0.0.1:8000/api/marketplace/stripe/webhook
```

Use the CLI-provided signing secret locally. Checkout uses a hosted Stripe test-mode
page, server-side prices, immutable order snapshots and verified webhooks. A return URL
does not prove payment: status and enrollment are confirmed by the backend. Failed
payments retain saved cart items. A cancellation return may still represent a pending
order. Clearing the cart does not expire a previously created Stripe checkout or cancel
an order. Do not use real cards or switch to live keys.

## AI and shared data

Set GEMINI_API_KEY and GEMINI_MODEL only in backend .env, with a model supported by the
account. Keep certificate verification enabled. The AI services validate structured
responses and use public candidate courses and derived skill needs; they do not send
student names, emails, or raw assessment answers. Unknown skills are explicitly
unassessed; they are not failed assessments. Estimated roadmap days and prerequisites
are suggestions, not authoritative curriculum data. Course relevance depends on
catalog skill tags, which may be imperfect in seeded demo data.

The shared career goal is users.career_path_id; assessments are read from the latest
graded placement attempt for that goal. Roadmaps are stored in the existing roadmaps
table and linked to ai_sessions with type skill_gap and input.feature
marketplace_roadmap_v1 (no schema change). A regenerated plan archives the previous
active plan for that goal. Completed plans and plans for other goals are preserved.
DEV 5 owns progress mutations and the integration with lesson playback; coordinate the
step ID and status contract before merging. DEV 1 owns shared auth/navigation and
admin moderation. DEV 3 owns authoritative course/skill content.

## Final QA

- Public catalog filters, published-course visibility, instructor profiles and related
  courses (up to three other public courses in the same category).
- Student-owned wishlist, cart, clear cart, duplicate protection and purchase history.
- Payment status and enrollment from verified Stripe sandbox webhooks; failure does
  not unlock enrollment. Free enrollment and private review CRUD.
- Gemini recommendations and saved, regenerated roadmaps; safe provider errors.
- Frontend lint/build, Laravel feature tests and Postman smoke collections from the
  module handoff kits.

```sh
cd backend
php artisan test
cd ../frontend
npm run lint
npm run build
```

Tests fake payment/AI provider calls. Verify real sandbox and Gemini flows separately.
After all developers' branches are integrated, re-run tests and check shared auth,
routes, layout, and progress contracts. Review merge conflicts with their owners.

### Generated text language

Recommendation and roadmap generation accept an optional locale of ar or en. Requests that omit it retain the English default. The selected locale controls generated guidance only. Catalog names, technical skills, and IDs keep their original values. New roadmaps expose the saved locale. Older roadmaps can return null and their descriptions remain readable as saved.
