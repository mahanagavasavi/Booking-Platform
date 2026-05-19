const express = require('express');
const { body } = require('express-validator');
const router = express.Router();
const ctrl = require('../controllers/staff.controller');
const { authenticate } = require('../middleware/auth');
const validate = require('../middleware/validate');

const staffRules = [
  body('firstName').trim().notEmpty().withMessage('First name is required'),
  body('lastName').trim().notEmpty().withMessage('Last name is required'),
];

router.use(authenticate);

router.get('/', ctrl.getAll);
router.get('/:id', ctrl.getById);
router.post('/', staffRules, validate, ctrl.create);
router.put('/:id', ctrl.update);
router.delete('/:id', ctrl.remove);
router.post('/:id/services', ctrl.assignServices);
router.post('/:id/availability', ctrl.setAvailability);

module.exports = router;
