const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/appointments.controller');
const { authenticate } = require('../middleware/auth');

router.use(authenticate);

router.get('/slots', ctrl.getSlots);
router.get('/dashboard', ctrl.getDashboard);
router.get('/', ctrl.getAll);
router.get('/:id', ctrl.getById);
router.post('/', ctrl.create);
router.patch('/:id/cancel', ctrl.cancel);
router.patch('/:id/complete', ctrl.complete);
router.patch('/:id/reschedule', ctrl.reschedule);

module.exports = router;
