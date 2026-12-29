export class AppError extends Error {
  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}
export class NotFoundError extends AppError {
  constructor(what = "Item") {
    super(`${what} not found`);
  }
}
export class ForbiddenError extends AppError {
  constructor() {
    super("Forbidden");
  }
}
/** Something conflicts with existing data, for example a slug that is already taken. */
export class ConflictError extends AppError {
  constructor(message: string, public readonly field?: string) {
    super(message);
  }
}
export class ValidationError extends AppError {
  constructor(public readonly fieldErrors: Record<string, string>) {
    super("Validation failed");
  }
}

/** The village row is missing, almost always because `npm run db:seed` has not been run on this database. */
export class VillageNotFoundError extends AppError {
  constructor() {
    super("Village not found. Run `npm run db:seed` first.");
  }
}
