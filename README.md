# CampusFind

CampusFind is a MERN lost-and-found platform for a campus community. Users can publish lost and found item reports, search and filter reports, submit ownership claims, receive workflow notifications, and complete item returns. Administrators can oversee users, reports, claims, and moderation activity through a protected dashboard.

- Repository: [github.com/Msiyad22/CampusFind](https://github.com/Msiyad22/CampusFind)
- Live demonstration: [campusfind-frondend.onrender.com](https://campusfind-frondend.onrender.com)
- Backend health check: [campusfind-backend-nz7x.onrender.com/health](https://campusfind-backend-nz7x.onrender.com/health)

## Problem statement

Campus lost-and-found processes are often fragmented across informal messages, spreadsheets, and unverified handoffs. This makes it difficult to discover reports, verify ownership, notify the right people, moderate inappropriate content, and maintain a reliable record of returned items.

## Objectives

- Provide one searchable, responsive campus lost-and-found workspace.
- Preserve clear ownership and authorization boundaries between reporters, claimants, and administrators.
- Support a traceable claim, approval, rejection, and return workflow.
- Notify users about relevant events without exposing other users' data.
- Give administrators safe oversight and soft moderation controls.
- Keep local development simple while supporting environment-based production deployment.

## Features and functionality

### Authentication and accounts

- User registration and login with bcrypt password hashing.
- JWT-based authentication with active-account checks.
- Protected user, claim, notification, and administrator routes.
- Registration cannot self-assign an administrator role.
- Interactive first-administrator bootstrap script at `server/scripts/create-admin.js`.

### Lost-and-found reports

- Create lost or found reports with item name, description, category, location, incident date, and status.
- Optional JPG, JPEG, PNG, or WebP image uploads up to 5 MB through Cloudinary.
- Owner-only report editing, image replacement/removal, and deletion.
- Search and filtering by text, category, report type, and status.
- Separate browse, own-reports, and report-detail experiences.
- Removed reports are hidden from normal listings without deleting the item or its claim history.

### Claims and returns

- Claim open found items with ownership verification details.
- Prevent self-claims, duplicate claims, claims on unavailable items, and multiple approved claims for one item.
- Reporters can approve or reject received claims.
- Reporters can mark approved claims as returned.
- Returned items become resolved.
- Claim statuses: `Pending`, `Approved`, `Rejected`, and `Returned`.

### Notifications

- In-app notifications for claim submission, approval, rejection, return, and administrator report removal.
- Notification bell with unread count, read/unread indicators, periodic refresh, and relevant page links.
- List notifications, retrieve unread counts, mark one notification read, and mark all notifications read.
- Notifications are scoped to their recipient and deduplicated by event key.

### Administrator dashboard

- Administrator-only dashboard at `/admin`.
- Statistics for total users, lost items, found items, pending claims, and resolved items.
- User listing with deactivate/reactivate controls.
- Item-report review and soft removal with confirmation dialogs.
- Claim monitoring with status information.
- Administrator role and active-account authorization enforced server-side.

## Technology stack

- **Frontend:** React 19, React Router, Vite, Oxlint, CSS.
- **Backend:** Node.js, Express 5, CommonJS modules.
- **Database:** MongoDB Atlas with Mongoose.
- **Authentication:** JSON Web Tokens and bcryptjs.
- **Media:** Cloudinary and Multer.
- **Testing:** Node-based integration suites using the Express route modules and configured MongoDB/Cloudinary services.
- **Deployment:** Vite static frontend and Node/Express backend; the current live demonstration is hosted on Render.

## Application architecture

```mermaid
flowchart LR
    Browser[React browser client]
    Config[VITE_API_URL]
    API[Express API]
    Auth[JWT authentication and role checks]
    Reports[Item and image routes]
    Claims[Claim and return routes]
    Notifications[Notification routes and service]
    Admin[Administrator routes]
    Mongo[(MongoDB Atlas)]
    Cloudinary[(Cloudinary image storage)]

    Browser --> Config
    Config --> API
    API --> Auth
    Auth --> Reports
    Auth --> Claims
    Auth --> Notifications
    Auth --> Admin
    Reports --> Mongo
    Reports --> Cloudinary
    Claims --> Mongo
    Claims --> Notifications
    Admin --> Mongo
    Admin --> Cloudinary
    Admin --> Notifications
    Notifications --> Mongo
```

## Project structure

```text
CampusFind/
├── README.md
├── .env.example
├── client/
│   ├── .env.example
│   ├── package.json
│   ├── vite.config.js
│   └── src/
│       ├── auth/                  # Auth context and protected/admin routes
│       ├── components/            # Layouts, forms, cards, notification bell
│       ├── lib/                   # API clients and shared constants
│       ├── pages/                 # User, claim, and administrator pages
│       ├── App.jsx                # React Router route map
│       └── main.jsx               # React entry point
├── server/
│   ├── .env.example
│   ├── index.js                   # Express app, CORS, routes, health endpoint
│   ├── middleware/                # Authentication and image-upload middleware
│   ├── models/                   # User, Item, Claim, Notification schemas
│   ├── routes/                   # Auth, item, claim, notification, admin APIs
│   ├── services/                 # Cloudinary and notification services
│   ├── scripts/create-admin.js   # First-admin bootstrap
│   └── tests/                    # Integration suites
└── docs/screenshots/             # Directory for verified project screenshots
```

## Prerequisites

- Node.js and npm compatible with the installed project dependencies.
- A MongoDB Atlas cluster and database user.
- A JWT secret for authentication.
- Cloudinary credentials if image upload functionality is required.
- A modern browser for the React application.

## Setup and installation

Clone the repository and install dependencies:

```powershell
git clone https://github.com/Msiyad22/CampusFind.git
cd CampusFind
npm install --prefix server
npm install --prefix client
```

Do not commit real environment files or credentials.

## Environment configuration

### Backend: `server/.env`

Copy `server/.env.example` to `server/.env` and replace placeholders locally or in the deployment platform's secret manager:

```dotenv
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>/<database>?retryWrites=true&w=majority
JWT_SECRET=<long-random-secret>
CLOUDINARY_CLOUD_NAME=<cloudinary-cloud-name>
CLOUDINARY_API_KEY=<cloudinary-api-key>
CLOUDINARY_API_SECRET=<cloudinary-api-secret>
PORT=5000
CORS_ORIGINS=http://localhost:5173
```

`CORS_ORIGINS` accepts a comma-separated list of exact browser origins, such as `http://localhost:5173,https://campusfind.example.com`.

### Frontend: `client/.env.local` or `client/.env.production`

Copy `client/.env.example` and set the backend API root. The `/api` suffix is required:

```dotenv
VITE_API_URL=http://localhost:5000/api
```

If `VITE_API_URL` is omitted, local development defaults to `http://localhost:5000/api`.

## Run locally

Start the backend from the `server` directory:

```powershell
cd server
npm run dev
```

For a production-style backend start:

```powershell
cd server
npm start
```

In another terminal, start the frontend:

```powershell
npm --prefix client run dev
```

Open the Vite URL shown in the terminal. The backend health endpoint is available at `http://localhost:5000/health`.

To create the first administrator, run this interactively from `server` after configuring the backend environment:

```powershell
node scripts/create-admin.js
```

The script refuses to create another administrator once one exists and does not print the password.

## API areas

- `/api/auth`: registration, login, and current-user lookup.
- `/api/items`: report creation, browsing, search/filtering, ownership operations, and image operations.
- `/api/claims`: claim submission, personal/received claims, approval, rejection, and return transitions.
- `/api/notifications`: notification listing, unread count, mark-read, and mark-all-read.
- `/api/admin`: administrator statistics, user management, report moderation, and claim monitoring.
- `/health`: unauthenticated backend liveness response.

## Testing results

The verified integration totals are:

| Suite | Result |
| --- | ---: |
| Item integration tests | 43 passed |
| Claim integration tests | 13 passed |
| Admin integration tests | 15 passed |
| Notification integration tests | 18 passed |
| **Total** | **89 passed, 0 failed** |

Run all backend integration suites:

```powershell
npm --prefix server test
```

Run frontend validation:

```powershell
npm --prefix client run lint
npm --prefix client run build
```

The tests use temporary uniquely marked records and clean them up. They require the configured backend test environment and do not display credentials or tokens.

## Production deployment

### Backend

1. Provision MongoDB Atlas, create a least-privilege database user, and allow the deployment service's outbound IP/network access.
2. Configure `MONGODB_URI`, `JWT_SECRET`, Cloudinary variables, `PORT`, and `CORS_ORIGINS` through the deployment platform's secret/environment settings.
3. Install production dependencies with `npm ci --omit=dev` from `server`.
4. Start the backend with `npm start`.
5. Verify `GET /health`, authentication, image uploads, claims, notifications, and administrator access.

### Frontend

1. Set `VITE_API_URL` to the deployed API root, for example `https://api.example.com/api`.
2. Run `npm ci` and `npm run build` from `client`.
3. Deploy `client/dist` to a static host.
4. Configure the static host to rewrite unknown paths to `index.html` because the application uses `BrowserRouter`. This is required for direct navigation to `/dashboard`, `/my-claims`, `/received-claims`, and `/admin` routes.
5. Add the deployed frontend origin to the backend `CORS_ORIGINS` list.

The backend health endpoint currently responds at [https://campusfind-backend-nz7x.onrender.com/health](https://campusfind-backend-nz7x.onrender.com/health). Production secrets must remain in the hosting platform and must never be placed in the repository or exposed to the client bundle.

## Screenshots

Verified screenshots are stored in [`docs/screenshots/`](./docs/screenshots/):

| View | Screenshot |
| --- | --- |
| Login | ![CampusFind login](./docs/screenshots/login.png) |
| Dashboard | ![CampusFind dashboard](./docs/screenshots/dashboard%20%282%29.png) |
| Browse items | ![Browse items](./docs/screenshots/browse.png) |
| Found-item report | ![Found-item report](./docs/screenshots/report_found.png) |
| My claims | ![My claims](./docs/screenshots/My%20claims.png) |
| Notifications | ![Notifications](./docs/screenshots/notification.png) |
| Administrator dashboard | ![Administrator dashboard](./docs/screenshots/admin%20dashboard.png) |

The repository also preserves additional captured views in the same directory. The seven images displayed above are existing project assets; no screenshots have been fabricated.

## AI development experience with Code0

Code0 was used as an implementation and investigation assistant. Manual testing, branch decisions, credential handling, deployment checks, and final acceptance remained independently verified by the developer.

### Claim and return management

- **How Code0 helped:** analyzed the existing MERN routes and models, planned the Claim model and workflow, implemented validation and authorization, connected reporter actions to item state transitions, and added integration coverage.
- **Independent verification:** manually tested claim submission, duplicate/self-claim prevention, reporter approval/rejection, return completion, status badges, and item resolution.
- **Final outcome:** claims support `Pending`, `Approved`, `Rejected`, and `Returned` states, with 13 passing claim integration tests.

### Admin dashboard and user management

- **How Code0 helped:** implemented role-aware middleware, protected administrator APIs, dashboard statistics, user activation controls, report moderation, claim monitoring, the first-admin script, frontend routes, and admin pages.
- **Independent verification:** manually tested administrator login, regular-user denial, user deactivation/reactivation, report removal, preserved claim history, and dashboard navigation.
- **Final outcome:** the admin dashboard and API are protected and covered by 15 passing admin integration tests.

### Notification implementation and debugging

- **How Code0 helped:** implemented the Notification model, event-specific notification service, recipient-scoped APIs, unread tracking, frontend bell UI, deduplication, and regression tests. It also traced an `undefined` item name to a missing `itemName` MongoDB projection and identified stale backend process state during manual debugging.
- **Independent verification:** manually tested notifications for claim submission, approval, rejection, return, report removal, unread counts, and mark-all-read behavior.
- **Final outcome:** notification messages include real item names, authorization is recipient-scoped, and 18 notification integration tests pass.

### Git branch recovery and integration

- **How Code0 helped:** compared `main`, `origin/main`, `feature/admin-dashboard`, and `feature/notifications`, identified the missing administrator commit, preserved the notification checkpoint, and prepared the recovery branch without resetting or deleting work.
- **Independent verification:** reviewed the commit graph, confirmed the admin implementation and soft-removal behavior, reviewed uncommitted files, and approved the pull-request-based recovery path.
- **Final outcome:** the recovered admin and notification modules were merged into `main` while preserving claims, README updates, and existing functionality.

### Production deployment preparation

- **How Code0 helped:** centralized frontend API configuration with `VITE_API_URL`, preserved the localhost fallback, added environment examples, configured environment-based CORS, added the health endpoint and production start command, and documented deployment requirements.
- **Independent verification:** manually confirmed `npm start`, `/health`, normal login, Browse Items, notifications, and the admin dashboard against the deployed application.
- **Final outcome:** deployment-readiness changes were committed and pushed on `feature/deployment-readiness`; the application is documented for MongoDB Atlas, Cloudinary, JWT, CORS, Render-style hosting, and React Router rewrites.

## License

No license has been specified for this repository.
