const staffService = require('../services/staff.service');
const asyncHandler = require('../utils/asyncHandler');
const { success, error } = require('../utils/response');

const getAll = asyncHandler(async (req, res) => {
  const staff = await staffService.getAll(req.user.businessId);
  return success(res, { staff });
});

const getById = asyncHandler(async (req, res) => {
  const member = await staffService.getById(req.params.id, req.user.businessId);
  if (!member) return error(res, 'Staff member not found', 404);
  return success(res, { staff: member });
});

const create = asyncHandler(async (req, res) => {
  const { firstName, lastName, email, phone, bio } = req.body;
  const member = await staffService.create(req.user.businessId, { firstName, lastName, email, phone, bio });
  return success(res, { staff: member }, 'Staff member created', 201);
});

const update = asyncHandler(async (req, res) => {
  const member = await staffService.update(req.params.id, req.user.businessId, req.body);
  if (!member) return error(res, 'Staff member not found', 404);
  return success(res, { staff: member }, 'Staff member updated');
});

const remove = asyncHandler(async (req, res) => {
  const deleted = await staffService.remove(req.params.id, req.user.businessId);
  if (!deleted) return error(res, 'Staff member not found', 404);
  return success(res, {}, 'Staff member deleted');
});

const assignServices = asyncHandler(async (req, res) => {
  const { serviceIds } = req.body;
  await staffService.assignServices(req.params.id, req.user.businessId, serviceIds);
  return success(res, {}, 'Services assigned');
});

const setAvailability = asyncHandler(async (req, res) => {
  const { availability } = req.body;
  await staffService.setAvailability(req.params.id, req.user.businessId, availability);
  return success(res, {}, 'Availability updated');
});

module.exports = { getAll, getById, create, update, remove, assignServices, setAvailability };
