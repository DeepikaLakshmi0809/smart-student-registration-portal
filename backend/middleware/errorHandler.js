export function notFound(req, res) {
  res.status(404).json({ message: 'The requested API endpoint was not found.' });
}

export function errorHandler(error, req, res, next) {
  console.error(error);
  if (error.name === 'MulterError') {
    const message = error.code === 'LIMIT_FILE_SIZE'
      ? 'Profile picture must be 3 MB or smaller.'
      : 'The uploaded file could not be accepted.';
    return res.status(400).json({ message });
  }
  if (error.code === 11000) {
    return res.status(409).json({ message: 'A record with that email or identifier already exists.' });
  }
  if (error.name === 'ValidationError') {
    return res.status(400).json({ message: error.message });
  }
  if (error.name === 'CastError') {
    return res.status(400).json({ message: 'A supplied identifier or value is invalid.' });
  }
  const status = error.status || error.statusCode;
  res.status(status || 500).json({
    message: status ? error.message : 'An unexpected server error occurred.'
  });
}
