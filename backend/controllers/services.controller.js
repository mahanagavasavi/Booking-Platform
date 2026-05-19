const servicesService = require('../services/services.service');
const asyncHandler = require('../utils/asyncHandler');
const { success, error } = require('../utils/response');

const getAll = asyncHandler(async (req, res) => {
  const services = await servicesService.getAll(req.user.businessId);
  return success(res, { services });
});

const getById = asyncHandler(async (req, res) => {
  const service = await servicesService.getById(req.params.id, req.user.businessId);
  if (!service) return error(res, 'Service not found', 404);
  return success(res, { service });
});

const create = asyncHandler(async (req, res) => {
  const { name, description, durationMins, price, category } = req.body;
  const service = await servicesService.create(req.user.businessId, { name, description, durationMins, price, category });
  return success(res, { service }, 'Service created', 201);
});

const update = asyncHandler(async (req, res) => {
  const service = await servicesService.update(req.params.id, req.user.businessId, req.body);
  if (!service) return error(res, 'Service not found', 404);
  return success(res, { service }, 'Service updated');
});

const remove = asyncHandler(async (req, res) => {
  const deleted = await servicesService.remove(req.params.id, req.user.businessId);
  if (!deleted) return error(res, 'Service not found', 404);
  return success(res, {}, 'Service deleted');
});

module.exports = { getAll, getById, create, update, remove };
