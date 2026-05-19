const { query } = require('../config/db');

/**
 * Returns available time slots for a given staff member, service, and date.
 * Slots are generated from staff availability and existing appointments are subtracted.
 */
const getAvailableSlots = async ({ businessId, staffId, serviceId, date }) => {
  // Get service duration
  const serviceResult = await query(
    `SELECT duration_mins FROM services WHERE id = $1 AND business_id = $2 AND is_active = true`,
    [serviceId, businessId]
  );
  if (serviceResult.rows.length === 0) {
    const err = new Error('Service not found or inactive');
    err.statusCode = 404;
    throw err;
  }
  const duration = serviceResult.rows[0].duration_mins;

  // Get day of week for requested date (0=Sunday)
  const dayOfWeek = new Date(date + 'T00:00:00').getDay();

  // Get staff working hours for that day
  const availResult = await query(
    `SELECT start_time, end_time FROM staff_availability
     WHERE staff_id = $1 AND day_of_week = $2 AND is_available = true`,
    [staffId, dayOfWeek]
  );
  if (availResult.rows.length === 0) {
    return []; // Staff not working this day
  }

  const { start_time, end_time } = availResult.rows[0];

  // Get all confirmed/pending appointments for this staff on this date
  const bookedResult = await query(
    `SELECT start_time, end_time FROM appointments
     WHERE staff_id = $1 AND appointment_date = $2
     AND status NOT IN ('cancelled')
     ORDER BY start_time ASC`,
    [staffId, date]
  );
  const booked = bookedResult.rows;

  // Generate available slots
  const slots = [];
  const startMins = timeToMins(start_time);
  const endMins = timeToMins(end_time);

  for (let current = startMins; current + duration <= endMins; current += 15) {
    const slotStart = current;
    const slotEnd = current + duration;

    // Check overlap with any booked appointment
    const hasConflict = booked.some((appt) => {
      const apptStart = timeToMins(appt.start_time);
      const apptEnd = timeToMins(appt.end_time);
      return slotStart < apptEnd && slotEnd > apptStart;
    });

    if (!hasConflict) {
      slots.push({
        startTime: minsToTime(slotStart),
        endTime: minsToTime(slotEnd),
        label: `${formatTime(minsToTime(slotStart))} – ${formatTime(minsToTime(slotEnd))}`,
      });
    }
  }

  return slots;
};

/**
 * Creates a new appointment after validating no overlap exists.
 */
const create = async (businessId, { serviceId, staffId, customerName, customerEmail, customerPhone, date, startTime, notes, bookedVia }) => {
  // Validate service exists
  const serviceResult = await query(
    `SELECT duration_mins FROM services WHERE id = $1 AND business_id = $2 AND is_active = true`,
    [serviceId, businessId]
  );
  if (serviceResult.rows.length === 0) {
    const err = new Error('Service not found');
    err.statusCode = 404;
    throw err;
  }
  const duration = serviceResult.rows[0].duration_mins;

  // Calculate end time
  const startMins = timeToMins(startTime);
  const endTime = minsToTime(startMins + duration);

  // Check for conflicting appointments (exclusive lock check)
  const conflict = await query(
    `SELECT id FROM appointments
     WHERE staff_id = $1 AND appointment_date = $2
     AND status NOT IN ('cancelled')
     AND start_time < $3::time AND end_time > $4::time`,
    [staffId, date, endTime, startTime]
  );

  if (conflict.rows.length > 0) {
    const err = new Error('This slot is no longer available');
    err.statusCode = 409;
    throw err;
  }

  const result = await query(
    `INSERT INTO appointments
       (business_id, service_id, staff_id, customer_name, customer_email, customer_phone,
        appointment_date, start_time, end_time, notes, booked_via, status)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 'confirmed')
     RETURNING *`,
    [businessId, serviceId, staffId, customerName, customerEmail || null,
     customerPhone || null, date, startTime, endTime, notes || null, bookedVia || 'web']
  );

  return result.rows[0];
};

const getAll = async (businessId, { date, status, staffId } = {}) => {
  let sql = `
    SELECT a.id, a.customer_name, a.customer_email, a.customer_phone,
           a.appointment_date, a.start_time, a.end_time, a.status, a.notes,
           a.booked_via, a.created_at,
           s.name as service_name, s.price as service_price,
           st.first_name as staff_first_name, st.last_name as staff_last_name
    FROM appointments a
    JOIN services s ON s.id = a.service_id
    JOIN staff st ON st.id = a.staff_id
    WHERE a.business_id = $1`;

  const params = [businessId];
  let paramIndex = 2;

  if (date) {
    sql += ` AND a.appointment_date = $${paramIndex++}`;
    params.push(date);
  }
  if (status) {
    sql += ` AND a.status = $${paramIndex++}`;
    params.push(status);
  }
  if (staffId) {
    sql += ` AND a.staff_id = $${paramIndex++}`;
    params.push(staffId);
  }

  sql += ` ORDER BY a.appointment_date DESC, a.start_time ASC`;

  const result = await query(sql, params);
  return result.rows;
};

const getById = async (id, businessId) => {
  const result = await query(
    `SELECT a.*, s.name as service_name, s.duration_mins, s.price as service_price,
            st.first_name as staff_first_name, st.last_name as staff_last_name
     FROM appointments a
     JOIN services s ON s.id = a.service_id
     JOIN staff st ON st.id = a.staff_id
     WHERE a.id = $1 AND a.business_id = $2`,
    [id, businessId]
  );
  return result.rows[0] || null;
};

const updateStatus = async (id, businessId, status) => {
  const result = await query(
    `UPDATE appointments SET status = $3 WHERE id = $1 AND business_id = $2 RETURNING *`,
    [id, businessId, status]
  );
  return result.rows[0] || null;
};

const reschedule = async (id, businessId, { date, startTime }) => {
  const appt = await getById(id, businessId);
  if (!appt) {
    const err = new Error('Appointment not found');
    err.statusCode = 404;
    throw err;
  }

  const startMins = timeToMins(startTime);
  const endTime = minsToTime(startMins + appt.duration_mins);

  // Check conflict excluding this appointment
  const conflict = await query(
    `SELECT id FROM appointments
     WHERE staff_id = $1 AND appointment_date = $2 AND id != $3
     AND status NOT IN ('cancelled')
     AND start_time < $4::time AND end_time > $5::time`,
    [appt.staff_id, date, id, endTime, startTime]
  );

  if (conflict.rows.length > 0) {
    const err = new Error('The requested slot is not available');
    err.statusCode = 409;
    throw err;
  }

  const result = await query(
    `UPDATE appointments SET appointment_date = $3, start_time = $4, end_time = $5
     WHERE id = $1 AND business_id = $2 RETURNING *`,
    [id, businessId, date, startTime, endTime]
  );
  return result.rows[0];
};

const getDashboardStats = async (businessId) => {
  const today = new Date().toISOString().split('T')[0];

  const [todayCount, upcomingCount, totalCount, revenueResult] = await Promise.all([
    query(
      `SELECT COUNT(*) FROM appointments WHERE business_id = $1 AND appointment_date = $2 AND status = 'confirmed'`,
      [businessId, today]
    ),
    query(
      `SELECT COUNT(*) FROM appointments WHERE business_id = $1 AND appointment_date >= $2 AND status = 'confirmed'`,
      [businessId, today]
    ),
    query(
      `SELECT COUNT(*) FROM appointments WHERE business_id = $1 AND status = 'completed'`,
      [businessId]
    ),
    query(
      `SELECT COALESCE(SUM(s.price), 0) as total_revenue
       FROM appointments a JOIN services s ON s.id = a.service_id
       WHERE a.business_id = $1 AND a.status = 'completed'`,
      [businessId]
    ),
  ]);

  return {
    todayBookings: parseInt(todayCount.rows[0].count),
    upcomingBookings: parseInt(upcomingCount.rows[0].count),
    completedBookings: parseInt(totalCount.rows[0].count),
    totalRevenue: parseFloat(revenueResult.rows[0].total_revenue),
  };
};

// --- Helpers ---
const timeToMins = (timeStr) => {
  const [h, m] = timeStr.split(':').map(Number);
  return h * 60 + m;
};

const minsToTime = (mins) => {
  const h = Math.floor(mins / 60).toString().padStart(2, '0');
  const m = (mins % 60).toString().padStart(2, '0');
  return `${h}:${m}:00`;
};

const formatTime = (timeStr) => {
  const [h, m] = timeStr.split(':').map(Number);
  const period = h >= 12 ? 'PM' : 'AM';
  const hour = h % 12 || 12;
  return `${hour}:${m.toString().padStart(2, '0')} ${period}`;
};

module.exports = { getAvailableSlots, create, getAll, getById, updateStatus, reschedule, getDashboardStats };
