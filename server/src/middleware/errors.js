import mongoose from 'mongoose';

export class ApiError extends Error {
  constructor(status, code, message, fields) {
    super(message);
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

function translate(error) {
  if (error instanceof ApiError) return error;
  if (error instanceof mongoose.Error.ValidationError) {
    const fields = Object.fromEntries(Object.entries(error.errors).map(([key, problem]) => {
      const label = key.replace(/([A-Z])/g, ' $1').toLowerCase();
      const reason = problem.kind === 'required' ? 'is required' :
        problem.kind === 'maxlength' ? 'is too long' : 'has an invalid value';
      return [key, label + ' ' + reason + '.'];
    }));
    return new ApiError(422, 'VALIDATION_ERROR', 'Check issue fields', fields);
  }
  if (error instanceof mongoose.Error.VersionError) {
    return new ApiError(409, 'CONFLICT', 'Reload the issue before editing');
  }
  if (error.status === 413) return new ApiError(413, 'TOO_LARGE', 'Request too large');
  if (error.status === 415) return new ApiError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Use JSON');
  if (error.status === 400 || error instanceof URIError) {
    return new ApiError(400, 'BAD_REQUEST', 'Malformed request');
  }
  if (error instanceof mongoose.Error.MongooseServerSelectionError ||
      error instanceof mongoose.mongo.MongoNetworkError ||
      error instanceof mongoose.mongo.MongoServerSelectionError ||
      error instanceof mongoose.mongo.MongoNotConnectedError ||
      error instanceof mongoose.mongo.MongoTopologyClosedError) {
    return new ApiError(503, 'DATABASE_UNAVAILABLE', 'Storage unavailable');
  }
  return new ApiError(500, 'INTERNAL_ERROR', 'Unexpected server error');
}

export function errors(error, req, res, next) {
  if (res.headersSent) return next(error);
  const { status, code, message, fields } = translate(error);
  res.status(status).json({ error: { code, message, fields } });
}
