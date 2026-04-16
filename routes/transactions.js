const express = require("express");
const router = express.Router();
const db = require("../db");
const { mapTransactionRowByRole } = require("../utils/responseMappers");

// GET all transactions in the system
router.get("/", async (req, res) => {
  const { tenantId, userId, role } = req.auth;
  try {
    let queryText = `
      SELECT t.id, t.tenant_id, t.account_id, t.amount, t.type, t.description, t.created_at
      FROM transactions t
      JOIN accounts a ON a.id = t.account_id AND a.tenant_id = t.tenant_id
      JOIN users u ON u.id = a.user_id AND u.tenant_id = a.tenant_id
      WHERE t.tenant_id = $1
        AND t.deleted_at IS NULL
        AND a.deleted_at IS NULL
        AND u.deleted_at IS NULL
    `;
    const params = [tenantId];

    if (role === "manager") {
      queryText += " AND (u.id = $2 OR u.manager_id = $2)";
      params.push(userId);
    }

    if (role === "user") {
      queryText += " AND u.id = $2";
      params.push(userId);
    }

    queryText += " ORDER BY t.id";

    const { rows } = await db.query(queryText, params);
    res.json(rows.map((row) => mapTransactionRowByRole(row, req.auth)));
  } catch (err) {
    res.status(500).json({ error: "Database execution error" });
  }
});

// GET transactions by account_id
router.get("/account/:accountId", async (req, res) => {
  const { tenantId, userId, role } = req.auth;
  const accountId = Number(req.params.accountId);
  if (Number.isNaN(accountId) || accountId <= 0) {
    return res.status(400).json({ error: "Invalid account id" });
  }

  try {
    let queryText = `
      SELECT t.id, t.tenant_id, t.account_id, t.amount, t.type, t.description, t.created_at
      FROM transactions t
      JOIN accounts a ON a.id = t.account_id AND a.tenant_id = t.tenant_id
      JOIN users u ON u.id = a.user_id AND u.tenant_id = a.tenant_id
      WHERE t.tenant_id = $1
        AND t.account_id = $2
        AND t.deleted_at IS NULL
        AND a.deleted_at IS NULL
        AND u.deleted_at IS NULL
    `;
    const params = [tenantId, accountId];

    if (role === "manager") {
      queryText += " AND (u.id = $3 OR u.manager_id = $3)";
      params.push(userId);
    }

    if (role === "user") {
      queryText += " AND u.id = $3";
      params.push(userId);
    }

    queryText += " ORDER BY t.id";

    const { rows } = await db.query(queryText, params);
    res.json(rows.map((row) => mapTransactionRowByRole(row, req.auth)));
  } catch (err) {
    res.status(500).json({ error: "Database retrieval error" });
  }
});

// CREATE a new transaction event
router.post("/", async (req, res) => {
  const { tenantId, userId, role } = req.auth;
  const { account_id, amount, type, description } = req.body;
  try {
    const accountAccess = await db.query(
      `SELECT a.id, u.id AS owner_id, u.manager_id
       FROM accounts a
       JOIN users u ON u.id = a.user_id AND u.tenant_id = a.tenant_id
       WHERE a.id = $1 AND a.tenant_id = $2 AND a.deleted_at IS NULL AND u.deleted_at IS NULL`,
      [account_id, tenantId],
    );

    if (accountAccess.rows.length === 0) {
      return res.status(404).json({ error: "Account not found in tenant" });
    }

    const account = accountAccess.rows[0];
    if (
      role === "manager" &&
      account.owner_id !== userId &&
      account.manager_id !== userId
    ) {
      return res.status(403).json({
        error:
          "Managers can only create transactions for themselves or their team",
      });
    }

    if (role === "user" && account.owner_id !== userId) {
      return res.status(403).json({
        error: "Users can only create transactions for their own accounts",
      });
    }

    const { rows } = await db.query(
      `INSERT INTO transactions (tenant_id, account_id, amount, type, description)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, tenant_id, account_id, amount, type, description, created_at`,
      [tenantId, account_id, amount, type, description],
    );
    res.status(201).json(mapTransactionRowByRole(rows[0], req.auth));
  } catch (err) {
    res.status(500).json({ error: "Transaction record creation failed" });
  }
});

// SOFT DELETE single transaction from the record
router.delete("/:id", async (req, res) => {
  const { tenantId, userId, role } = req.auth;
  const transactionId = Number(req.params.id);
  if (Number.isNaN(transactionId) || transactionId <= 0) {
    return res.status(400).json({ error: "Invalid transaction id" });
  }

  try {
    let queryText = `
      UPDATE transactions t
      SET deleted_at = CURRENT_TIMESTAMP
      FROM accounts a
      JOIN users u ON u.id = a.user_id AND u.tenant_id = a.tenant_id
      WHERE t.id = $1
        AND t.tenant_id = $2
        AND t.deleted_at IS NULL
        AND a.id = t.account_id
        AND a.tenant_id = t.tenant_id
        AND a.deleted_at IS NULL
    `;
    const params = [transactionId, tenantId];

    if (role === "manager") {
      queryText += " AND (u.id = $3 OR u.manager_id = $3)";
      params.push(userId);
    }

    if (role === "user") {
      queryText += " AND u.id = $3";
      params.push(userId);
    }

    const { rowCount } = await db.query(queryText, params);

    if (rowCount === 0) {
      return res.status(404).json({ error: "Transaction ID not found" });
    }

    res.json({ message: "Transaction soft-deleted from LedgerApp" });
  } catch (err) {
    res.status(500).json({ error: "Delete operation failed" });
  }
});

module.exports = router;
