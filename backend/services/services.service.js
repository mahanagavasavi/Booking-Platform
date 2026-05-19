const { query } = require('../config/db');

const getAll = async (businessId) => {
  const result = await query(
    `SELECT id, name, description, duration_mins, price, category, is_active, created_at
     FROM services WHERE business_id = $1 ORDER BY name ASC`,
    [businessId]
  );
  return result.rows;
};

const getById = async (id, businessId) => {
  const result = await query(
    `SELECT * FROM services WHERE id = $1 AND business_id = $2`,
    [id, businessId]
  );
  return result.rows[0] || null;
};

const create = async (businessId, { name, description, durationMins, price, category }) => {
  const result = await query(
    `INSERT INTO services (business_id, name, description, duration_mins, price, category)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
    [businessId, name, description || null, durationMins, price, category || null]
  );
  return result.rows[0];
};

const update = async (id, businessId, fields) => {
  const { name, description, durationMins, price, category, isActive } = fields;
  const result = await query(
    `UPDATE services SET
       name = COALESCE($3, name),
       description = COALESCE($4, description),
       duration_mins = COALESCE($5, duration_mins),
       price = COALESCE($6, price),
       category = COALESCE($7, category),
       is_active = COALESCE($8, is_active)
     WHERE id = $1 AND business_id = $2
     RETURNING *`,
    [id, businessId, name, description, durationMins, price, category, isActive]
  );
  return result.rows[0] || null;
};

const remove = async (id, businessId) => {
  const result = await query(
    `DELETE FROM services WHERE id = $1 AND business_id = $2 RETURNING id`,
    [id, businessId]
  );
  return result.rows[0] || null;
};

module.exports = { getAll, getById, create, update, remove };
