/** Errors that are safe to show to the client. Anything else becomes a generic 500. */
export class HttpError extends Error {
  /** set for transient upstream failures worth retrying */
  retryAfterMs?: number;

  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }

  static badRequest = (m = "Bad request") => new HttpError(400, m);
  static unauthorized = (m = "Not signed in") => new HttpError(401, m);
  static forbidden = (m = "Forbidden") => new HttpError(403, m);
  static notFound = (m = "Not found") => new HttpError(404, m);
  static conflict = (m = "Conflict") => new HttpError(409, m);
}
