# LedgerApp - Financial Record Management API

Welcome to the LedgerApp starter repository! This is a core financial API designed for early-stage startups to manage user accounts and transaction history with speed and efficiency.

## Live Deployment

- Add your deployed URL here after publishing (Render/Railway).

## 🚀 Getting Started

### Prerequisites

- Node.js (v18+)
- PostgreSQL (v14+)

### Installation

1. Clone the repository and install dependencies:

   ```bash
   npm install
   ```

2. Create a PostgreSQL database called `ledgerapp`.

3. Initialize the database schema:

   ```bash
   psql -d ledgerapp -f schema.sql
   ```

4. Configure environment variables:
   - Create a `.env` file based on `.env.example`.
   - Set the `DB_URL` with your database credentials.

5. Start the application:

   ```bash
   npm start
   ```

6. Send required request headers for every API call:
   - `x-tenant-id`: numeric tenant identifier
   - `x-user-id`: numeric authenticated user identifier
   - `x-role`: one of `admin`, `manager`, `user`

---

## 🛠 API Endpoints

All endpoints are tenant-scoped and role-aware.

### 👤 Users

- `GET /users`: List all users.
- `GET /users/:id`: Get user details.
- `POST /users`: Create a new user.
- `DELETE /users/:id`: Soft delete a user account.

### 💳 Accounts

- `GET /accounts`: List all bank accounts.
- `GET /accounts/user/:userId`: List all accounts specifically for a user.
- `POST /accounts`: Create a new checking/savings account.
- `DELETE /accounts/:id`: Soft delete an account.

### 💸 Transactions

- `GET /transactions`: List all global transactions.
- `GET /transactions/account/:accountId`: List all transactions for a specific account.
- `POST /transactions`: Post a new credit/debit transaction.
- `DELETE /transactions/:id`: Soft delete a transaction record.

---

## 🔐 Security Model

- Tenant isolation enforced in schema using `tenant_id` on all tenant-specific tables.
- Cross-tenant references blocked by composite foreign keys.
- Role-aware response mapping prevents sensitive fields from leaking to non-admin roles.
- `deleted_at` columns are used for soft deletion.

---

## 🏗 Project Structure

- `app.js`: Express application initialization and middleware setup.
- `db.js`: Database connection pool management via `pg`.
- `schema.sql`: Core database structure defining Users, Accounts, and Transactions.
- `routes/`: Implementation of RESTful endpoints for each entity.

---

## 💡 Tech Stack

- **Node.js + Express**
- **PostgreSQL**
- **pg (node-postgres)** for raw SQL execution
