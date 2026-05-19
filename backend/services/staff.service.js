const { query } = require('../config/db');

const getAll = async (businessId) => {
  const result = await query(
    `SELECT s.id, s.first_name, s.last_name, s.email, s.phone, s.avatar_url, s.bio, s.is_active,
            COALESCE(
              json_agg(DISTINCT jsonb_build_object('id', svc.id, 'name', svc.name))
              FILTER (WHERE svc.id IS NOT NULL), '[]'
            ) as services
     FROM staff s
     LEFT JOIN staff_services ss ON ss.staff_id = s.id
     LEFT JOIN services svc ON svc.id = ss.service_id
     WHERE s.business_id = $1
     GROUP BY s.id
     ORDER BY s.first_name ASC`,
    [businessId]
  );
  return result.rows;
};

const getById = async (id, businessId) => {
  const staffResult = await query(
    `SELECT s.*,
            COALESCE(
              json_agg(DISTINCT jsonb_build_object('id', svc.id, 'name', svc.name))
              FILTER (WHERE svc.id IS NOT NULL), '[]'
            ) as services,
            COALESCE(
              json_agg(DISTINCT jsonb_build_object(
                'dayOfWeek', sa.day_of_week, 'startTime', sa.start_time,
                'endTime', sa.end_time, 'isAvailable', sa.is_available
              )) FILTER (WHERE sa.id IS NOT NULL), '[]'
            ) as availability
     FROM staff s
     LEFT JOIN staff_services ss ON ss.staff_id = s.id
     LEFT JOIN services svc ON svc.id = ss.service_id
     LEFT JOIN staff_availability sa ON sa.staff_id = s.id
     WHERE s.id = $1 AND s.business_id = $2
     GROUP BY s.id`,
    [id, businessId]
  );
  return staffResult.rows[0] || null;
};

const create = async (businessId, { firstName, lastName, email, phone, bio }) => {
  const result = await query(
    `INSERT INTO staff (business_id, first_name, last_name, email, phone, bio)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
    [businessId, firstName, lastName, email || null, phone || null, bio || null]
  );
  return result.rows[0];
};

const update = async (id, businessId, fields) => {
  const { firstName, lastName, email, phone, bio, isActive } = fields;
  const result = await query(
    `UPDATE staff SET
       first_name = COALESCE($3, first_name),
       last_name = COALESCE($4, last_name),
       email = COALESCE($5, email),
       phone = COALESCE($6, phone),
       bio = COALESCE($7, bio),
       is_active = COALESCE($8, is_active)
     WHERE id = $1 AND business_id = $2 RETURNING *`,
    [id, businessId, firstName, lastName, email, phone, bio, isActive]
  );
  return result.rows[0] || null;
};

const remove = async (id, businessId) => {
  const result = await query(
    `DELETE FROM staff WHERE id = $1 AND business_id = $2 RETURNING id`,
    [id, businessId]
  );
  return result.rows[0] || null;
};

const assignServices = async (staffId, businessId, serviceIds) => {
  // Verify staff belongs to business
  const staffCheck = await query(
    `SELECT id FROM staff WHERE id = $1 AND business_id = $2`,
    [staffId, businessId]
  );
  if (staffCheck.rows.length === 0) {
    const err = new Error('Staff member not found');
    err.statusCode = 404;
    throw err;
  }

  // Replace all assigned services
  await query(`DELETE FROM staff_services WHERE staff_id = $1`, [staffId]);

  if (serviceIds && serviceIds.length > 0) {
    const values = serviceIds.map((sid, i) => `($1, $${i + 2})`).join(', ');
    await query(
      `INSERT INTO staff_services (staff_id, service_id) VALUES ${values}`,
      [staffId, ...serviceIds]
    );
  }
};

const setAvailability = async (staffId, businessId, availability) => {
  const staffCheck = await query(
    `SELECT id FROM staff WHERE id = $1 AND business_id = $2`,
    [staffId, businessId]
  );
  if (staffCheck.rows.length === 0) {
    const err = new Error('Staff member not found');
    err.statusCode = 404;
    throw err;
  }

  // Upsert availability per day
  for (const slot of availability) {
    await query(
      `INSERT INTO staff_availability (staff_id, day_of_week, start_time, end_time, is_available)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (staff_id, day_of_week)
       DO UPDATE SET start_time = $3, end_time = $4, is_available = $5`,
      [staffId, slot.dayOfWeek, slot.startTime, slot.endTime, slot.isAvailable ?? true]
    );
  }
};

module.exports = { getAll, getById, create, update, remove, assignServices, setAvailability };
