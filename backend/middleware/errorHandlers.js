function notFound(req, res) {
  res.status(404).json({ success: false, message: `Route not found: ${req.originalUrl}` });
}
function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  if (err.name === 'ValidationError') {
    return res.status(400).json({ success:false, message:'Validation failed', errors:Object.values(err.errors).map(e=>e.message) });
  }
  if (err.code === 11000) return res.status(409).json({ success:false, message:'Duplicate value already exists' });
  if (err.name === 'CastError') return res.status(400).json({ success:false, message:'Invalid identifier' });
  console.error('[ERROR]', err.message);
  res.status(500).json({ success:false, message:'Internal server error' });
}
module.exports = { notFound, errorHandler };
