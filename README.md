# DeskFlow

Enterprise IT Service Management & Workflow Automation Platform — MERN + TypeScript.

## Requirements

- Node.js 20.19+ (Node 24 is supported)
- npm 10+
- MongoDB Atlas or a local MongoDB server

## Quick start (Windows PowerShell)

1. Extract the ZIP and open a terminal in `deskflow-mern-typescript`.
2. Install dependencies: `npm.cmd install`
3. Copy `backend/.env.example` to `backend/.env` and set `MONGODB_URI` and a long, private `JWT_SECRET`:
   ```powershell
   Copy-Item backend/.env.example backend/.env
   ```
4. For MongoDB Atlas, paste your Atlas connection string into `MONGODB_URI`, replace `<password>` with your database user's password, and add your current IP in Atlas Network Access.
5. Add the database name `deskflow` to the URI path, e.g. `...mongodb.net/deskflow?retryWrites=true&w=majority`.
6. Seed the demo data: `npm.cmd run seed`.
7. Start both apps: `npm.cmd run dev`.
8. Open http://localhost:5173.

The seed script is now safe to run repeatedly: it inserts missing demo users, applications, assets and sample workflow records without deleting existing organization data. It does not overwrite existing demo-user passwords. If you need to reset a demo user's password, update that user's database record or use a dedicated password-reset flow.

The frontend calls the API at `http://localhost:5000/api` by default. Vite proxies `/api` to the backend, so no manual CORS or URL wiring is needed during local development.

## Demo accounts

All demo accounts use password `Deskflow@123` when first created by the seed script:

- admin@deskflow.demo — ADMIN
- manager@deskflow.demo — MANAGER
- employee@deskflow.demo — EMPLOYEE
- support@deskflow.demo — IT_SUPPORT

Seed data is fictional. Change passwords and secrets before any real deployment.

## Useful commands

- `npm.cmd run dev` — frontend + backend
- `npm.cmd run build` — production builds
- `npm.cmd run typecheck` — TypeScript checks
- `npm.cmd run seed` — safely insert missing demo records and catalog entries

## Architecture

- `frontend/`: React, Vite, TypeScript, React Router, TanStack Query, Axios, Lucide icons, Recharts.
- `backend/`: Express, TypeScript, Mongoose, JWT, bcrypt, Zod validation, centralized error handling.
- REST API: `/api/auth`, `/api/search`, `/api/dashboard`, `/api/tickets`, `/api/users`, `/api/asset-requests`, `/api/access-requests`, `/api/approvals`, `/api/notifications`.

## Refinements in this version

- Replaced the placeholder command logo with a custom DeskFlow brand mark.
- Removed Northstar Labs branding, the login-page support email, the login footer, the workspace switcher, the Help Center card and the Audit trail navigation/page placeholder.
- Added functional global search across records visible to the signed-in role, plus an account dropdown with user details, notifications and sign-out.
- Restricted ticket creation to employees and manager ticket access to read-only team status.
- Restricted approval decisions to the employee's assigned reporting manager; Admin no longer sees or decides manager approvals.
- Limited service-desk activity analytics to Admin and IT Support and replaced the illustrative chart with real ticket creation counts from the last seven days.
- Fixed user creation by omitting blank employee IDs and generating a unique ID on the backend; duplicate work-email errors are now explicit.
- Added asset category filters and category-specific device icons.
- Expanded the application catalog with common development, cloud, productivity and communication tools.
- Made the seed script non-destructive and repeatable.

## Known POC boundaries / remaining work

The project is still a proof of concept, not a production-ready ITSM suite. The following workflows are not yet complete: department CRUD, editing/deactivating users and manager reassignment history, technician assignment/reassignment controls in the UI, asset returns/replacements/maintenance history, employee ticket close/reopen and resolution confirmation, file attachments, application access revocation and a persistent per-user access ledger, more-information approval state, email delivery, Socket.IO live updates, scheduled SLA/approval reminders and escalation, downloadable reports, and a full audit-log viewer. The Audit trail UI is intentionally hidden per the current UI request, while audit records continue to be written by the backend.

## Important implementation notes

- Backend authorization is enforced independently of frontend navigation.
- Managers can only view tickets raised by their direct reports and decide service requests assigned to them.
- Ticket routing selects an available matching technician with the lowest active workload; otherwise tickets stay unassigned. Priority-based tie-breaking and round-robin are not yet implemented.
- Manager approvals and IT fulfillment are separate steps. Access provisioning is recorded manually; it does not provision access in external products.
- SLA due dates are currently calculated at ticket creation, but scheduled escalation and reminder jobs are not implemented.
- Before production use, add automated integration tests, stronger session/token lifecycle management, rate limits on sensitive routes, file scanning/storage, audit retention policies and deployment secrets management.

## Connecting frontend and backend

The Vite config proxies `/api` requests to `http://localhost:5000`. `frontend/src/lib/api.ts` uses relative `/api` paths. If you deploy separately, set `VITE_API_URL` to your backend base URL including `/api` and configure backend `CLIENT_URL` to your frontend origin.
