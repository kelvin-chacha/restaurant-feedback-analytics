# Restaurant Feedback CRM

Restaurant Customer Feedback and Complaint Analytics System.

## Features

- **Public Feedback Form**: Direct customer input for compliments, suggestions, and complaints with 1-5 star ratings.
- **Waiter Portal**: Fast in-person recording of customer feedback/complaints and personal recording logs.
- **Manager Dashboard & Analytics**: High-level KPIs, category complaint breakdown, monthly volume and satisfaction trends, resolution time metrics.
- **Complaint Management**: Status workflow (Open -> In Progress -> Resolved), resolution logging, and optimistic concurrency locking.
- **Staff Administration**: Manager user management, temporary passwords, forced password reset on first login, waiter account activation/deactivation.
- **Reports & Export**: Multi-filter queries and CSV download for external audits and reporting.

## Start the backend

```bash
cd backend
source venv/bin/activate
python manage.py migrate
python manage.py runserver
```

## Start the frontend

```bash
cd frontend
npm install
npm run dev
```

## First login

- Email: `kelvincchacha@gmail.com`
- Temporary password: set with the create_manager command
- You must change your password on first login.
