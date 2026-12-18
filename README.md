# CampusFind

## Frontend authentication

The React client provides registration at `/register`, login at `/login`, and a protected dashboard at `/dashboard`. It uses the existing backend endpoints at `http://localhost:5000/api/auth` and stores the JWT in tab-scoped `sessionStorage`.

Start the backend from `server` with `node --watch index.js`, then in another terminal start the client:

```powershell
npm --prefix client run dev
```

Open the Vite URL shown in the terminal. Register a new account to reach the dashboard, refresh `/dashboard` to verify the current session is restored through `/api/auth/me`, then log out to return to login. Visiting `/dashboard` while logged out redirects to `/login`; log in with the account just created to return to the dashboard. The frontend displays validation, request progress, and API error messages without displaying credentials or tokens.

## Backend authentication

The Express API exposes registration, login, and a protected current-user endpoint under `/api/auth`. Passwords are stored as bcrypt hashes. Successful registration and login return a JWT that expires after one hour; neither the password nor its hash is returned.

### Configure the server

Keep the existing Atlas connection string in `server/.env` and add a strong, private `JWT_SECRET` to that same file. Do not commit `server/.env` or paste the secret into source code. Generate a 32-byte random value with:

```powershell
node -p "require('node:crypto').randomBytes(32).toString('hex')"
```

For reference, `.env.example` lists the required variable names with placeholders only. The running server loads `server/.env`; preserve the existing `MONGODB_URI` when adding the key. Start the API from the `server` directory with `node --watch index.js`.

### Test the API

Send JSON requests to `http://localhost:5000`:

```powershell
curl.exe -i -X POST http://localhost:5000/api/auth/register -H "Content-Type: application/json" -d "{\"name\":\"Campus User\",\"email\":\"user@example.com\",\"password\":\"a-long-test-password\"}"
```

Registration returns `201` with a safe `user` object and `token`. Repeating the request with the same email returns `409`. Invalid fields return `400`; registration ignores any submitted `role` and assigns `user`.

```powershell
curl.exe -i -X POST http://localhost:5000/api/auth/login -H "Content-Type: application/json" -d "{\"email\":\"user@example.com\",\"password\":\"a-long-test-password\"}"
```

Login returns `200` with the safe user and a one-hour JWT. Wrong credentials return `401`.

Use the returned token to verify authentication:

```powershell
curl.exe -i http://localhost:5000/api/auth/me -H "Authorization: Bearer <token>"
```

The current-user endpoint returns `200` without password data for a valid token; a missing, invalid, or expired token returns `401`.

## Lost and found reports

The authenticated item API is mounted at `/api/items`. `POST /api/items` creates a report, `GET /api/items` lists reports (optional `q`, `category`, `type`, and `status` query filters), `GET /api/items/mine` lists the signed-in user's reports, and `GET /api/items/:id` reads a report. Owners can edit with `PATCH /api/items/:id` and delete with `DELETE /api/items/:id`; non-owners cannot mutate reports. Requests must include the same `Authorization: Bearer <token>` header used by authentication.

The frontend provides protected pages at `/items`, `/report/lost`, `/report/found`, and `/my-reports`, linked from the dashboard. Reports include an item name, description, category, lost/found type, campus location, incident date, and open/resolved status. Images are optional and can be uploaded as JPG, JPEG, PNG, or WebP up to 5 MB; uploaded images are hosted by Cloudinary. Older reports with external image URLs continue to display.

For image upload support, add `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` to the ignored `server/.env`. Keep these values private; they are used only by the backend and are not exposed to the client. `.env.example` contains placeholder values only. If any Cloudinary setting is absent, image upload requests return a configuration error while item reports without images continue to work.

## Claim and return management

Authenticated users can claim open found reports from `/items` by providing ownership verification details. Claims are available at `/my-claims`; reporters can review claims for their found reports at `/received-claims`. Claims move through `Pending`, `Approved`, `Rejected`, and `Returned`. Only the item reporter can approve, reject, or mark a claim returned. Completing a return changes the item status to `Resolved`, and the API prevents duplicate claims, self-claims, and multiple approved claims for one item. Administrator moderation removes reports from public listings without changing their item status or deleting their claim history.

Claim API endpoints are mounted under `/api/claims`: `POST /`, `GET /mine`, `GET /received`, and reporter-only `PATCH /:id/approve`, `PATCH /:id/reject`, and `PATCH /:id/return`.

To run the backend integration tests against the configured MongoDB and Cloudinary, run `node server/tests/items-api.integration.js`. It creates uniquely marked temporary test users, item reports and (when Cloudinary is configured) images, tests search, filters, ownership, CRUD, upload constraints and image operations, and removes its temporary records/assets before exiting. It prints test outcomes only, never credentials or tokens.

Run `node server/tests/claims-api.integration.js` for the claim workflow and authorization coverage, or run `npm --prefix server test` to run all backend integration suites.

## Administrator dashboard

The administrator workspace is available at `/admin`, with separate views for users, item reports, and claims. All `/api/admin` endpoints require an authenticated active administrator. Regular registration cannot create an administrator, and the current database role is checked on every request.

Create the first administrator from the server directory with the interactive bootstrap script:

```powershell
node scripts/create-admin.js
```

The script refuses to run once an administrator exists, prompts for the password without printing it, and does not expose a public admin-creation endpoint. Administrators can deactivate or reactivate users, review dashboard statistics, monitor claims, and remove inappropriate reports. Report removal is a soft moderation action: it hides the report from normal listings while preserving the item and its claim history.

## In-app notifications

The notification system is available through the authenticated `/api/notifications` endpoints and the notification bell in the signed-in navigation. Users can list their own notifications with `GET /api/notifications`, check their unread count with `GET /api/notifications/unread-count`, mark one notification read with `PATCH /api/notifications/:id/read`, and mark all of their notifications read with `PATCH /api/notifications/read-all`.

Notifications are created in-app for claim submission, claim approval, claim rejection, claim return, and administrator report removal. Each notification is linked to its item and, where applicable, claim; duplicate events are prevented by a unique event key. Notification access is scoped to the authenticated recipient, and the frontend refreshes the unread count periodically while providing links to the relevant claims or reports.

Run `node server/tests/notifications-api.integration.js` for notification ownership, unread-state, deduplication, authorization, and end-to-end item-name coverage. The full backend command is `npm --prefix server test`.
