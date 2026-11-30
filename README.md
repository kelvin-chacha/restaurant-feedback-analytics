# Restaurant Feedback Analytics

A restaurant CRM for collecting guest feedback, tracking complaints, and reviewing service analytics.

## Features

- Public feedback submissions and staff-recorded feedback.
- Complaint status and action tracking.
- Manager dashboards, reports, and CSV export.
- Cookie-based staff sessions, password reset, and role-based access.

## Stack

Django, Django REST Framework, PostgreSQL, React, Vite, Axios, and Recharts.

## Run locally

1. Create a Python environment and install `backend/requirements.txt`.
2. Install frontend dependencies with `npm --prefix frontend install`.
3. Configure the backend environment using `backend/.env.example` as a reference.
4. Run `./run_dev.sh` from the repository root to start both development servers.
5. Open the frontend at the development address printed by `run_dev.sh`.

## Tests and build

- Backend: `cd backend && python manage.py test`
- Frontend production build: `cd frontend && npm run build`
- Database migrations: `cd backend && python manage.py migrate`

## First manager

Run `cd backend && python manage.py create_manager` and follow the prompts to create the first manager account.

## Environment variables

- `DEBUG` — enables development settings; defaults to false.
- `SECRET_KEY` — Django cryptographic signing key.
- `DATABASE_URL` — PostgreSQL connection URL.
- `ALLOWED_HOSTS` — comma-separated backend hostnames.
- `CORS_ALLOWED_ORIGINS` — comma-separated browser origins allowed by CORS.
- `CSRF_TRUSTED_ORIGINS` — comma-separated trusted browser origins for CSRF.
- `SESSION_IDLE_MINUTES` — session idle timeout in minutes; defaults to 30.
- `ADMIN_URL` — private Django admin path.
- `FRONTEND_URL` — deployed frontend base address.
- `BREVO_API_KEY` — optional Brevo email-delivery key.
- `EMAIL_BACKEND` — Django email backend used when Brevo is not configured.
- `EMAIL_HOST` — SMTP server hostname.
- `EMAIL_PORT` — SMTP server port.
- `EMAIL_HOST_USER` — SMTP account username.
- `EMAIL_HOST_PASSWORD` — SMTP account password.
- `EMAIL_USE_TLS` — whether SMTP uses TLS.
- `DEFAULT_FROM_EMAIL` — sender address for outgoing email.
- `DEMO_WAITER_PASSWORD` — optional local demo account password; a random one is printed if unset.
- `PORT` — Gunicorn bind port provided by the hosting platform.

## Deploy

Deploy the backend on Render with the `backend` directory as its root. Set the Build Command to `bash build.sh` and the Start Command to `bash start.sh`. Configure `CSRF_TRUSTED_ORIGINS` with the Netlify site address, plus `ALLOWED_HOSTS` and `FRONTEND_URL` for the deployed services.

Build `frontend` on Netlify with `npm run build` and publish `frontend/dist`. In `frontend/public/_redirects`, replace `RENDER_BACKEND_URL` with the deployed Render backend address. The `CSRF_TRUSTED_ORIGINS` value on Render must be the Netlify address.
