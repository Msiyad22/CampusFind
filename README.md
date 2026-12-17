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
