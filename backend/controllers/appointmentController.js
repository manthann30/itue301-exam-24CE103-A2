const Appointment = require('../models/Appointment');
const Doctor = require('../models/Doctor');
const events = require('../events/appointmentEvents');

exports.book = async (req, res, next) => {
  try {
    const { doctorId, date, timeSlot, visitType = 'in-person' } = req.body;
    const doctor = await Doctor.findById(doctorId);
    if (!doctor || !doctor.isAvailable) {
      return res.status(400).json({ success: false, message: 'Doctor does not exist or is unavailable' });
    }
    const day = new Date(date);
    day.setUTCHours(0, 0, 0, 0);
    const clash = await Appointment.findOne({
      doctorId,
      date: day,
      timeSlot,
      status: { $ne: 'cancelled' },
    });
    if (clash) {
      return res.status(409).json({ success: false, message: 'This doctor and time slot are already booked' });
    }
    const fee =
      visitType === 'video' ? Math.round(doctor.consultationFee * 0.8) : doctor.consultationFee;
    const appointment = await Appointment.create({
      appointmentNo: `MS${Date.now()}${Math.floor(100 + Math.random() * 900)}`,
      patientId: req.user.id,
      doctorId,
      date: day,
      timeSlot,
      visitType,
      fee,
    });
    events.emit('appointment-booked', {
      appointmentNo: appointment.appointmentNo,
      doctorName: doctor.name,
      date: day.toISOString().slice(0, 10),
      timeSlot,
    });
    res.status(201).json({ success: true, appointment });
  } catch (e) {
    next(e);
  }
};

exports.myAppointments = async (req, res, next) => {
  try {
    const appointments = await Appointment.find({ patientId: req.user.id })
      .sort({ date: -1, createdAt: -1 })
      .populate('doctorId', 'name specialization');
    res.json({ success: true, appointments });
  } catch (e) {
    next(e);
  }
};

exports.listAll = async (req, res, next) => {
  try {
    const appointments = await Appointment.find()
      .sort({ date: -1, createdAt: -1 })
      .populate('patientId', 'name email phone')
      .populate('doctorId', 'name specialization');
    res.json({ success: true, appointments });
  } catch (e) {
    next(e);
  }
};

exports.cancel = async (req, res, next) => {
  try {
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) {
      return res.status(404).json({ success: false, message: 'Appointment not found' });
    }
    if (String(appointment.patientId) !== req.user.id) {
      return res.status(403).json({ success: false, message: 'You do not own this appointment' });
    }
    if (appointment.status !== 'booked') {
      return res.status(400).json({ success: false, message: 'Only booked appointments can be cancelled' });
    }
    appointment.status = 'cancelled';
    await appointment.save();
    await appointment.populate('doctorId', 'name specialization');
    res.json({ success: true, appointment });
  } catch (e) {
    next(e);
  }
};

exports.updateStatus = async (req, res, next) => {
  try {
    const order = ['booked', 'checked-in', 'in-consultation', 'completed'];
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) {
      return res.status(404).json({ success: false, message: 'Appointment not found' });
    }
    const nextStatus = req.body?.status;
    const current = order.indexOf(appointment.status);
    const target = order.indexOf(nextStatus);
    if (current < 0 || target !== current + 1) {
      return res.status(400).json({ success: false, message: 'Status must move forward exactly one step' });
    }
    appointment.status = nextStatus;
    await appointment.save();
    await appointment.populate('patientId', 'name email phone');
    await appointment.populate('doctorId', 'name specialization');
    res.json({ success: true, appointment });
  } catch (e) {
    next(e);
  }
};
