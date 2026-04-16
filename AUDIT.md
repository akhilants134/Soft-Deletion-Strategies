# Pre-Refactor Security Audit (LedgerApp)

Date: 2026-04-16

## Scope Reviewed

- schema.sql
- app.js
- routes/users.js
- routes/accounts.js
- routes/transactions.js
- db.js

## Structural Problems Found (Pre-Refactor)

1. `users` table has no `tenant_id` column.

- Risk: `GET /users` can return users from all organizations.
- Consequence: Cross-tenant data exposure.

2. `accounts` table has no `tenant_id` column.

- Risk: `GET /accounts` and joins can expose account data across organizations.
- Consequence: Tenant isolation failure.

3. `transactions` table has no `tenant_id` column.

- Risk: `GET /transactions` can leak transaction history globally.
- Consequence: Financial data breach across tenants.

4. `users.email` is globally unique (`UNIQUE`) instead of tenant-scoped uniqueness.

- Risk: Multi-tenant systems should allow same email in different tenants.
- Consequence: Incorrect uniqueness boundary and migration pain.

5. No tenant-boundary enforcement on foreign keys.

- Risk: `accounts.user_id` and `transactions.account_id` can reference entities from other tenants.
- Consequence: Cross-tenant relationship corruption and join leaks.

6. All list/read routes use unrestricted `SELECT *` without tenant constraints.

- Risk: One missed filter exposes global data.
- Consequence: Severe broken access control.

7. API returns raw DB rows directly.

- Risk: Sensitive fields are exposed by default if present in schema.
- Consequence: Overexposure and accidental leaks.

8. No explicit role-aware response policy in API.

- Risk: Admin/manager/user visibility is undefined and unenforced.
- Consequence: Privilege escalation in responses.

9. No composite tenant indexes for tenant-scoped filters.

- Risk: Queries degrade to wide scans as data grows.
- Consequence: Slow queries and operational risk.

10. Delete endpoints perform hard delete only.

- Risk: No auditability or recovery for mistakenly deleted records.
- Consequence: Permanent data loss.

## Sensitive Fields and Access Policy (To Enforce)

1. `users.email`

- Sensitivity: Personally identifiable information.
- Access:
  - admin: all users in tenant
  - manager: team users in tenant
  - user: self only

2. `accounts.balance`

- Sensitivity: Financial account data.
- Access:
  - admin: all accounts in tenant
  - manager: team/user-scoped accounts only
  - user: own accounts only

3. `transactions.amount`

- Sensitivity: Financial transaction value.
- Access:
  - admin: all tenant transactions
  - manager: team/user-scoped transactions only
  - user: own-account transactions only

4. `transactions.description`

- Sensitivity: Can contain private payment notes/metadata.
- Access:
  - admin: all tenant transactions
  - manager: team/user-scoped transactions only
  - user: own-account transactions only

## Role Model to Implement

- `admin`: full tenant visibility.
- `manager`: tenant visibility excluding sensitive financial fields in broad list views; scoped to team user IDs where applicable.
- `user`: self-only profile and own-account transactions.
