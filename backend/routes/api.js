const express = require('express');
const router = express.Router();
const auth = require('../middleware/authGuard');
const authorize = require('../middleware/authorize');
const validateAppointment = require('../middleware/validateAppointment');
const authController = require('../controllers/authController');
const doctorController = require('../controllers/doctorController');
const appointmentController = require('../controllers/appointmentController');

router.post('/auth/register', authController.register);
router.post('/auth/login', authController.login);
router.get('/doctors', doctorController.listDoctors);
router.patch('/doctors/:id', auth, authorize('doctor'), doctorController.updateDoctor);
router.post('/appointments', auth, authorize('patient'), validateAppointment, appointmentController.book);
router.get('/appointments', auth, authorize('doctor'), appointmentController.listAll);
router.get('/appointments/my', auth, authorize('patient'), appointmentController.myAppointments);
router.patch('/appointments/:id/cancel', auth, authorize('patient'), appointmentController.cancel);
router.patch('/appointments/:id/status', auth, authorize('doctor'), appointmentController.updateStatus);
module.exports = router;
