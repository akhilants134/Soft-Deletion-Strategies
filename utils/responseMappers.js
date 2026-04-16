function mapUserRowByRole(row, requester) {
  const base = {
    id: row.id,
    tenant_id: row.tenant_id,
    manager_id: row.manager_id,
    name: row.name,
    email: row.email,
    role: row.role,
    created_at: row.created_at,
  };

  if (requester.role === "admin") {
    return { ...base, salary: row.salary };
  }

  return base;
}

function mapAccountRowByRole(row, requester) {
  const base = {
    id: row.id,
    tenant_id: row.tenant_id,
    user_id: row.user_id,
    account_type: row.account_type,
    created_at: row.created_at,
  };

  if (requester.role === "admin") {
    return { ...base, balance: row.balance };
  }

  return base;
}

function mapTransactionRowByRole(row, requester) {
  const base = {
    id: row.id,
    tenant_id: row.tenant_id,
    account_id: row.account_id,
    type: row.type,
    created_at: row.created_at,
  };

  if (requester.role === "admin") {
    return { ...base, amount: row.amount, description: row.description };
  }

  return base;
}

module.exports = {
  mapUserRowByRole,
  mapAccountRowByRole,
  mapTransactionRowByRole,
};
