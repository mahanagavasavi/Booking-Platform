const apptService = require('../services/appointments.service');
const asyncHandler = require('../utils/asyncHandler');
const { success, error } = require('../utils/response');

const getSlots = asyncHandler(async (req, res) => {
  const { staffId, serviceId, date } = req.query;
  if (!staffId || !serviceId || !date) {
    return error(res, 'staffId, serviceId, and date are required', 400);
  }
  const slots = await apptService.getAvailableSlots({
    businessId: req.user.businessId,
    staffId,
    serviceId,
    date,
  });
  return success(res, { slots, date });
});

const getAll = asyncHandler(async (req, res) => {
  const { date, status, staffId } = req.query;
  const appointments = await apptService.getAll(req.user.businessId, { date, status, staffId });
  return success(res, { appointments });
});

const getById = asyncHandler(async (req, res) => {
  const appt = await apptService.getById(req.params.id, req.user.businessId);
  if (!appt) return error(res, 'Appointment not found', 404);
  return success(res, { appointment: appt });
});

const create = asyncHandler(async (req, res) => {
  const appt = await apptService.create(req.user.businessId, req.body);
  return success(res, { appointment: appt }, 'Appointment booked', 201);
});

const cancel = asyncHandler(async (req, res) => {
  const appt = await apptService.updateStatus(req.params.id, req.user.businessId, 'cancelled');
  if (!appt) return error(res, 'Appointment not found', 404);
  return success(res, { appointment: appt }, 'Appointment cancelled');
});

const complete = asyncHandler(async (req, res) => {
  const appt = await apptService.updateStatus(req.params.id, req.user.businessId, 'completed');
  if (!appt) return error(res, 'Appointment not found', 404);
  return success(res, { appointment: appt }, 'Appointment marked complete');
});

const reschedule = asyncHandler(async (req, res) => {
  const { date, startTime } = req.body;
  const appt = await apptService.reschedule(req.params.id, req.user.businessId, { date, startTime });
  return success(res, { appointment: appt }, 'Appointment rescheduled');
});

const getDashboard = asyncHandler(async (req, res) => {
  const stats = await apptService.getDashboardStats(req.user.businessId);
  return success(res, { stats });
});

module.exports = { getSlots, getAll, getById, create, cancel, complete, reschedule, getDashboard };
