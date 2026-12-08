const Doctor = require('../models/Doctor');
const NodeCache = require('node-cache');

const cache = new NodeCache({ stdTTL: 60 });
exports.cache = cache;

exports.listDoctors = async (req, res, next) => {
  try {
    const cached = cache.get('doctors:all');
    if (cached) {
      res.set('X-Cache', 'HIT');
      return res.json({ success: true, doctors: cached });
    }
    const doctors = await Doctor.find().sort({ name: 1 }).lean();
    cache.set('doctors:all', doctors);
    res.set('X-Cache', 'MISS').json({ success: true, doctors });
  } catch (e) {
    next(e);
  }
};

exports.updateDoctor = async (req, res, next) => {
  try {
    const existing = await Doctor.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Doctor not found' });
    }
    const hasExplicitBoolean = typeof req.body?.isAvailable === 'boolean';
    existing.isAvailable = hasExplicitBoolean ? req.body.isAvailable : !existing.isAvailable;
    const doctor = await existing.save();
    cache.del('doctors:all');
    res.json({ success: true, doctor });
  } catch (e) {
    next(e);
  }
};
