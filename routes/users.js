const express = require("express");
const router = express.Router();
const db = require("../db");
const { mapUserRowByRole } = require("../utils/responseMappers");

// GET all users in the system
router.get("/", async (req, res) => {
  const { tenantId, userId, role } = req.auth;
  try {
    let queryText = `
      SELECT id, tenant_id, manager_id, name, email, role, salary, created_at
      FROM users
      WHERE tenant_id = $1 AND deleted_at IS NULL
    `;
    const params = [tenantId];

    if (role === "manager") {
      queryText += " AND (id = $2 OR manager_id = $2)";
      params.push(userId);
    }

    if (role === "user") {
      queryText += " AND id = $2";
      params.push(userId);
    }

    queryText += " ORDER BY id";

    const { rows } = await db.query(queryText, params);
    res.json(rows.map((row) => mapUserRowByRole(row, req.auth)));
  } catch (err) {
    res.status(500).json({ error: "Database execution error" });
  }
});

// GET single user details by ID
router.get("/:id", async (req, res) => {
  const { tenantId, userId, role } = req.auth;
  const targetUserId = Number(req.params.id);
  if (Number.isNaN(targetUserId) || targetUserId <= 0) {
    return res.status(400).json({ error: "Invalid user id" });
  }

  try {
    let queryText = `
      SELECT id, tenant_id, manager_id, name, email, role, salary, created_at
      FROM users
      WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL
    `;
    const params = [targetUserId, tenantId];

    if (role === "manager") {
      queryText += " AND (id = $3 OR manager_id = $3)";
      params.push(userId);
    }

    if (role === "user") {
      queryText += " AND id = $3";
      params.push(userId);
    }

    const { rows } = await db.query(queryText, params);
    if (rows.length === 0)
      return res.status(404).json({ error: "User not found" });
    res.json(mapUserRowByRole(rows[0], req.auth));
  } catch (err) {
    res.status(500).json({ error: "Database retrieval error" });
  }
});

// CREATE a new user
router.post("/", async (req, res) => {
  const { tenantId, role: requesterRole } = req.auth;
  const { name, email, role, salary, manager_id } = req.body;

  const userRole = ["admin", "manager", "user"].includes(role) ? role : "user";

  if (requesterRole !== "admin" && requesterRole !== "manager") {
    return res
      .status(403)
      .json({ error: "Only admin or manager can create users" });
  }

  try {
    const { rows } = await db.query(
      `INSERT INTO users (tenant_id, manager_id, name, email, role, salary)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, tenant_id, manager_id, name, email, role, salary, created_at`,
      [
        tenantId,
        manager_id || null,
        name,
        email,
        requesterRole === "admin" ? userRole : "user",
        requesterRole === "admin" ? salary || null : null,
      ],
    );
    res.status(201).json(mapUserRowByRole(rows[0], req.auth));
  } catch (err) {
    res.status(500).json({ error: "User creation failed" });
  }
});

// SOFT DELETE user from the system
router.delete("/:id", async (req, res) => {
  const { tenantId, userId, role } = req.auth;
  const targetUserId = Number(req.params.id);
  if (Number.isNaN(targetUserId) || targetUserId <= 0) {
    return res.status(400).json({ error: "Invalid user id" });
  }

  try {
    let queryText = `
      UPDATE users
      SET deleted_at = CURRENT_TIMESTAMP
      WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL
    `;
    const params = [targetUserId, tenantId];

    if (role === "manager") {
      queryText += " AND manager_id = $3";
      params.push(userId);
    }

    if (role === "user") {
      queryText += " AND id = $3";
      params.push(userId);
    }

    const { rowCount } = await db.query(queryText, params);

    if (rowCount === 0) {
      return res.status(404).json({ error: "User not found" });
    }

    res.json({ message: "User soft-deleted from LedgerApp" });
  } catch (err) {
    res.status(500).json({ error: "Delete operation failed" });
  }
});

module.exports = router;
