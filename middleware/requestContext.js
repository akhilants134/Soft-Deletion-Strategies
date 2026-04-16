function requestContext(req, res, next) {
  const tenantIdHeader = req.header("x-tenant-id");
  const userIdHeader = req.header("x-user-id");
  const roleHeader = (req.header("x-role") || "user").toLowerCase();

  const tenantId = Number(tenantIdHeader);
  const userId = Number(userIdHeader);

  if (!tenantIdHeader || Number.isNaN(tenantId) || tenantId <= 0) {
    return res
      .status(400)
      .json({
        error: "x-tenant-id header is required and must be a positive integer",
      });
  }

  if (!userIdHeader || Number.isNaN(userId) || userId <= 0) {
    return res
      .status(400)
      .json({
        error: "x-user-id header is required and must be a positive integer",
      });
  }

  if (!["admin", "manager", "user"].includes(roleHeader)) {
    return res
      .status(400)
      .json({ error: "x-role must be one of: admin, manager, user" });
  }

  req.auth = {
    tenantId,
    userId,
    role: roleHeader,
  };

  return next();
}

module.exports = requestContext;
