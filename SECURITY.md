# SECURITY.md

## Security Decisions Implemented

### 1) Tenant isolation is enforced structurally

- Added `tenants` table as the anchor entity.
- Added non-null `tenant_id` to `users`, `accounts`, and `transactions`.
- Added tenant-bound composite foreign keys:
  - `(accounts.tenant_id, accounts.user_id) -> users(tenant_id, id)`
  - `(transactions.tenant_id, transactions.account_id) -> accounts(tenant_id, id)`
- Outcome: a record cannot reference a parent in another tenant.

### 2) Cross-tenant risks at joins are blocked

- All route-level joins include `tenant_id` equality (`a.tenant_id = u.tenant_id`, `t.tenant_id = a.tenant_id`).
- All read and write queries include `WHERE ... tenant_id = $X`.
- Outcome: cross-tenant joins are structurally and query-level constrained.

### 3) Role-based response filtering (no raw DB rows)

- API no longer returns raw `SELECT *` rows.
- Responses are mapped by role:
  - `admin`: full tenant visibility, including sensitive fields.
  - `manager`: team/self-scoped visibility with sensitive financial fields removed from responses.
  - `user`: self-only visibility with sensitive financial fields removed from responses.
- Sensitive financial fields (`salary`, `balance`, `amount`, `description`) are filtered for non-admin roles.

### 4) Sensitive fields and rationale

- `users.salary`: compensation data; privileged HR/finance scope only.
- `accounts.balance`: account-level financial position.
- `transactions.amount`: payment/value detail.
- `transactions.description`: may contain private billing metadata.
- `users.email`: PII requiring tenant and role scoping.

### 5) Soft deletion to prevent irreversible data loss

- Added `deleted_at` on `users`, `accounts`, `transactions`.
- Deletes now mark rows with `deleted_at = CURRENT_TIMESTAMP`.
- Read paths only include active rows (`deleted_at IS NULL`).
- Outcome: safer operational behavior and recoverability.

### 6) Indexes for secure performance

- Tenant indexes:
  - `idx_users_tenant_id`
  - `idx_accounts_tenant_id`
  - `idx_transactions_tenant_id`
- Composite tenant indexes:
  - `idx_users_tenant_email`
  - `idx_users_tenant_manager`
  - `idx_accounts_tenant_user`
  - `idx_transactions_tenant_account`
- Outcome: tenant-filtered lookups avoid full-table scans.

## Query Boundary Pattern

All sensitive data paths follow this invariant:

- Resolve request context (`x-tenant-id`, `x-user-id`, `x-role`).
- Filter by `tenant_id` first.
- Apply role scope (`admin` all tenant, `manager` team/self, `user` self).
- Map row to role-safe response object.

## Residual Risks and Mitigations

1. Missing headers from clients

- Risk: unscoped request context.
- Mitigation: middleware rejects missing/invalid `x-tenant-id`, `x-user-id`, `x-role`.

2. Misconfigured role assignments in data

- Risk: managers or users assigned incorrect scope.
- Mitigation: role is constrained by schema `CHECK` and scope checks are centralized in routes.

3. Direct database access bypassing API

- Risk: ad-hoc SQL without tenant filter.
- Mitigation: enforce database least privilege and consider PostgreSQL Row Level Security (RLS) for defense in depth.

## Recommended Next Hardening Steps

- Add authentication and signed tenant/user claims (JWT) instead of raw headers.
- Add integration tests proving cross-tenant reads/writes always fail.
- Add PostgreSQL RLS policies on tenant tables.
