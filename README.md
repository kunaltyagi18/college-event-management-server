# Ayojan College Events API

Backend API for the Ayojan college event management platform. It provides authentication, event management, registrations, feedback, contact messages, profile updates, and protected file uploads.

## Deploy on Render

Create a **Web Service** from this repository with:

- **Root directory:** leave blank
- **Runtime:** Node
- **Build command:** `npm install`
- **Start command:** `npm start`

Add these environment variables in Render:

```text
MONGODB_URI=<your MongoDB connection string>
JWT_SECRET=<long random secret>
CLIENT_URL=https://<your-frontend-domain>
NODE_ENV=production
```

Render provides `PORT` automatically. The server listens on it and exposes a health check at:

```text
GET /api/health
```

For a local frontend, `CLIENT_URL` can contain a comma-separated list such as `http://localhost:5173,https://your-frontend.onrender.com`.

## Local development

```bash
npm install
npm run dev
```

The API runs on `http://localhost:5000` by default. Run the production-style server with:

```bash
npm start
```

Run backend validation tests with:

```bash
npm test
```

## Main routes

- `/api/auth` — sign up, login, logout, session, password reset
- `/api/events` — public event catalogue and organizer/admin management
- `/api/registrations` — protected event registrations
- `/api/users` — protected profile and favorites
- `/api/feedback` — event ratings and reviews
- `/api/contact` — contact messages for administrators
- `/uploads` — uploaded event and profile images

## Security notes

- Never commit `.env`, MongoDB credentials, JWT secrets, or uploaded user files.
- Use HTTPS in production and set `CLIENT_URL` to the exact frontend origin.
- `JWT_SECRET` must be long and unique in Render.
- Email delivery is not configured yet; password reset and email notifications require a provider before production launch.
