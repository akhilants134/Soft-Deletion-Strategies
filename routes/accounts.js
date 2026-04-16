const express = require("express");
const router = express.Router();
const db = require("../db");
const { mapAccountRowByRole } = require("../utils/responseMappers");

// GET all accounts in the system
router.get("/", async (req, res) => {
  const { tenantId, userId, role } = req.auth;
  try {
    let queryText = `
      SELECT a.id, a.tenant_id, a.user_id, a.account_type, a.balance, a.created_at
      FROM accounts a
      JOIN users u ON u.id = a.user_id AND u.tenant_id = a.tenant_id
      WHERE a.tenant_id = $1 AND a.deleted_at IS NULL AND u.deleted_at IS NULL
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

    queryText += " ORDER BY a.id";

    const { rows } = await db.query(queryText, params);
    res.json(rows.map((row) => mapAccountRowByRole(row, req.auth)));
  } catch (err) {
    res.status(500).json({ error: "Database execution error" });
  }
});

// GET user accounts by user_id
router.get("/user/:userId", async (req, res) => {
  const { tenantId, userId, role } = req.auth;
  const targetUserId = Number(req.params.userId);
  if (Number.isNaN(targetUserId) || targetUserId <= 0) {
    return res.status(400).json({ error: "Invalid user id" });
  }

  try {
    let queryText = `
      SELECT a.id, a.tenant_id, a.user_id, a.account_type, a.balance, a.created_at
      FROM accounts a
      JOIN users u ON u.id = a.user_id AND u.tenant_id = a.tenant_id
      WHERE a.tenant_id = $1
        AND a.user_id = $2
        AND a.deleted_at IS NULL
        AND u.deleted_at IS NULL
    `;
    const params = [tenantId, targetUserId];

    if (role === "manager") {
      queryText += " AND (u.id = $3 OR u.manager_id = $3)";
      params.push(userId);
    }

    if (role === "user") {
      queryText += " AND u.id = $3";
      params.push(userId);
    }

    queryText += " ORDER BY a.id";

    const { rows } = await db.query(queryText, params);
    res.json(rows.map((row) => mapAccountRowByRole(row, req.auth)));
  } catch (err) {
    res.status(500).json({ error: "Database retrieval error" });
  }
});

// CREATE a new account for a user
router.post("/", async (req, res) => {
  const { tenantId, userId, role } = req.auth;
  const { user_id, account_type, balance } = req.body;

  if (role === "user" && Number(user_id) !== userId) {
    return res
      .status(403)
      .json({ error: "Users can only create accounts for themselves" });
  }

  try {
    const ownershipCheck = await db.query(
      `SELECT id, manager_id
       FROM users
       WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
      [user_id, tenantId],
    );

    if (ownershipCheck.rows.length === 0) {
      return res.status(404).json({ error: "User not found in tenant" });
    }

    if (role === "manager") {
      const owner = ownershipCheck.rows[0];
      if (owner.id !== userId && owner.manager_id !== userId) {
        return res.status(403).json({
          error:
            "Managers can only create accounts for themselves or their team",
        });
      }
    }

    const { rows } = await db.query(
      `INSERT INTO accounts (tenant_id, user_id, account_type, balance)
       VALUES ($1, $2, $3, $4)
       RETURNING id, tenant_id, user_id, account_type, balance, created_at`,
      [tenantId, user_id, account_type, balance],
    );
    res.status(201).json(mapAccountRowByRole(rows[0], req.auth));
  } catch (err) {
    res.status(500).json({ error: "Account creation failed" });
  }
});

// SOFT DELETE single account from the system
router.delete("/:id", async (req, res) => {
  const { tenantId, userId, role } = req.auth;
  const accountId = Number(req.params.id);
  if (Number.isNaN(accountId) || accountId <= 0) {
    return res.status(400).json({ error: "Invalid account id" });
  }

  try {
    let queryText = `
      UPDATE accounts a
      SET deleted_at = CURRENT_TIMESTAMP
      FROM users u
      WHERE a.id = $1
        AND a.tenant_id = $2
        AND a.deleted_at IS NULL
        AND u.id = a.user_id
        AND u.tenant_id = a.tenant_id
    `;
    const params = [accountId, tenantId];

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
      return res.status(404).json({ error: "Account not found" });
    }

    await db.query(
      "UPDATE transactions SET deleted_at = CURRENT_TIMESTAMP WHERE tenant_id = $1 AND account_id = $2 AND deleted_at IS NULL",
      [tenantId, accountId],
    );

    res.json({ message: "Account soft-deleted from LedgerApp" });
  } catch (err) {
    res.status(500).json({ error: "Delete operation failed" });
  }
});

module.exports = router;
