# DeskFlow – IT Service Management Platform

DeskFlow is a web-based IT Service Management (ITSM) application designed to centralize IT support requests, asset management and application access workflows within an organization.

## Tech Stack

- **Frontend:** React, TypeScript, Vite
- **Backend:** Node.js, Express.js
- **Database:** MongoDB, Mongoose
- **Authentication:** JWT, bcrypt

## Key Features

- Role-based authentication (Admin, Manager, Employee and IT Support)
- Employee and user management
- IT support ticket creation and tracking
- Automatic ticket assignment based on technician availability and workload
- Asset management and requests
- Application access requests and approvals
- Role-based dashboards and notifications

## Project Structure

```text
DeskFlow/
├── frontend/   # React application
├── backend/    # Express API and database models
├── package.json
└── README.md
```

## Getting Started

**Prerequisites:** Node.js 20.19+, npm 10+ and MongoDB.

1. Clone the repository:

   ```bash
   git clone https://github.com/saaiii06/DeskFlow.git
   cd DeskFlow
   ```

2. Install dependencies:

   ```bash
   npm install
   ```

3. Configure `backend/.env` using `backend/.env.example`. Add your MongoDB connection string and JWT secret.

4. Seed the database:

   ```bash
   npm run seed
   ```

5. Start the application:

   ```bash
   npm run dev
   ```

6. Open `http://localhost:5173`.

## Project Status

Currently under development. Features and workflows are being tested and refined.