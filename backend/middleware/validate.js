import { validationResult } from 'express-validator';

export function validationFailure(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const details = errors.array();
    return res.status(400).json({ message: details[0].msg, errors: details });
  }
  next();
}
