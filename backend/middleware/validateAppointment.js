const mongoose = require('mongoose');

const slots = ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '12:00', '12:30'];

module.exports = (req, res, next) => {
  const { doctorId, date, timeSlot, visitType } = req.body || {};
  if (!mongoose.isValidObjectId(doctorId)) {
    return res.status(400).json({ success: false, message: 'Invalid doctorId' });
  }
  const parsed = new Date(date);
  if (!date || Number.isNaN(parsed.getTime())) {
    return res.status(400).json({ success: false, message: 'Invalid date' });
  }
  const now = new Date();
  const todayUTC = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  const requestedUTC = new Date(
    Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate())
  );
  if (requestedUTC < todayUTC) {
    return res.status(400).json({ success: false, message: 'Appointment date cannot be in the past' });
  }
  if (!slots.includes(timeSlot)) {
    return res.status(400).json({ success: false, message: 'Invalid time slot' });
  }
  const resolvedVisitType = visitType === undefined ? 'in-person' : visitType;
  if (!['in-person', 'video'].includes(resolvedVisitType)) {
    return res.status(400).json({ success: false, message: 'Invalid visit type' });
  }
  next();
};
