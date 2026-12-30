/**
 * A tiny in-memory stand-in for the few Mongoose calls the auth code makes.
 * It lets the service logic (rate limits, sessions, reset tokens) run in unit tests without a database.
 * It is NOT MongoDB: real query behaviour, TTL cleanup and unique indexes are covered by tests/integration (run against a real server).
 */
import { Types } from "mongoose";

type Doc = Record<string, unknown> & { _id: Types.ObjectId };
type Filter = Record<string, unknown>;

const isOp = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !(v instanceof Date) && !(v instanceof Types.ObjectId) && Object.keys(v).some((k) => k.startsWith("$"));

const norm = (v: unknown) => (v instanceof Date ? v.getTime() : v instanceof Types.ObjectId ? String(v) : v);

function matches(doc: Doc, filter: Filter): boolean {
  return Object.entries(filter).every(([key, cond]) => {
    const actual = doc[key];
    if (isOp(cond)) {
      return Object.entries(cond).every(([op, expected]) => {
        const a = norm(actual) as number;
        const e = norm(expected) as number;
        if (op === "$gt") return actual != null && a > e;
        if (op === "$gte") return actual != null && a >= e;
        if (op === "$lt") return actual != null && a < e;
        if (op === "$lte") return actual != null && a <= e;
        if (op === "$ne") return a !== e;
        throw new Error(`fake-models: unsupported operator ${op}`);
      });
    }
    if (cond === null) return actual === null || actual === undefined;
    return norm(actual) === norm(cond);
  });
}

function applyUpdate(doc: Doc, update: Record<string, Record<string, unknown>>, inserting: boolean) {
  for (const [k, v] of Object.entries(update.$set ?? {})) doc[k] = v;
  for (const [k, v] of Object.entries(update.$inc ?? {})) doc[k] = ((doc[k] as number) ?? 0) + (v as number);
  if (inserting) for (const [k, v] of Object.entries(update.$setOnInsert ?? {})) doc[k] = v;
}

class Query<T> implements PromiseLike<T> {
  constructor(private run: () => T) {}
  select() { return this; }
  lean() { return this; }
  then<R1 = T, R2 = never>(ok?: ((v: T) => R1 | PromiseLike<R1>) | null, err?: ((e: unknown) => R2 | PromiseLike<R2>) | null) {
    return Promise.resolve().then(this.run).then(ok, err);
  }
}

export class FakeModel {
  docs: Doc[] = [];
  constructor(private opts: { unique?: string[]; defaults?: () => Record<string, unknown> } = {}) {}

  reset() { this.docs = []; }

  private checkUnique(doc: Doc) {
    for (const f of this.opts.unique ?? []) {
      if (doc[f] !== undefined && this.docs.some((d) => norm(d[f]) === norm(doc[f]))) throw Object.assign(new Error("E11000 duplicate key"), { code: 11000 });
    }
  }

  async create(input: Record<string, unknown>) {
    const doc = { ...(this.opts.defaults?.() ?? {}), ...input, _id: new Types.ObjectId() } as Doc;
    this.checkUnique(doc);
    this.docs.push(doc);
    return { ...doc };
  }
  findOne(filter: Filter) { return new Query(() => { const d = this.docs.find((x) => matches(x, filter)); return d ? { ...d } : null; }); }
  findById(id: unknown) { return this.findOne({ _id: id }); }
  exists(filter: Filter) { return new Query(() => (this.docs.some((x) => matches(x, filter)) ? { _id: "x" } : null)); }
  async updateOne(filter: Filter, update: Record<string, Record<string, unknown>>) {
    const d = this.docs.find((x) => matches(x, filter));
    if (d) applyUpdate(d, update, false);
    return { matchedCount: d ? 1 : 0 };
  }
  async deleteOne(filter: Filter) {
    const i = this.docs.findIndex((x) => matches(x, filter));
    if (i > -1) this.docs.splice(i, 1);
    return { deletedCount: i > -1 ? 1 : 0 };
  }
  async deleteMany(filter: Filter) {
    const before = this.docs.length;
    this.docs = this.docs.filter((x) => !matches(x, filter));
    return { deletedCount: before - this.docs.length };
  }
  async findOneAndUpdate(filter: Filter, update: Record<string, Record<string, unknown>>, options: { upsert?: boolean } = {}) {
    const d = this.docs.find((x) => matches(x, filter));
    if (d) {
      const before = { ...d };
      applyUpdate(d, update, false);
      return before;
    }
    if (options.upsert) {
      const doc = { ...Object.fromEntries(Object.entries(filter).filter(([, v]) => !isOp(v))), _id: new Types.ObjectId() } as Doc;
      applyUpdate(doc, update, true);
      this.checkUnique(doc);
      this.docs.push(doc);
    }
    return null;
  }
}

export const fakeModels = {
  User: new FakeModel({ unique: ["email"], defaults: () => ({ isActive: true, extraPermissions: [], villageId: null }) }),
  Session: new FakeModel({ unique: ["tokenHash"] }),
  RateLimit: new FakeModel({ unique: ["keyHash"] }),
  PasswordReset: new FakeModel({ unique: ["tokenHash"], defaults: () => ({ usedAt: null }) }),
  ActivityLog: new FakeModel(),
  // Content models only need to EXIST (repositories reference them when loaded); tests of content code mock the repositories instead.
  Village: new FakeModel(),
  BusinessCategory: new FakeModel(),
  Business: new FakeModel(),
  Service: new FakeModel(),
  News: new FakeModel(),
  Rental: new FakeModel(),
  HealthListing: new FakeModel(),
  Classified: new FakeModel(),
  ImportantContact: new FakeModel(),
  HomeSlide: new FakeModel(),
  Advertisement: new FakeModel(),
  GoldRate: new FakeModel(),
};

export const resetFakeDb = () => Object.values(fakeModels).forEach((m) => m.reset());

/** Insert a user straight into the fake collection with a real (low-cost) password hash. */
export async function seedUser(over: Partial<{ email: string; name: string; role: string; isActive: boolean; password: string; extraPermissions: string[]; villageId: Types.ObjectId | null }> = {}) {
  const { hashPassword } = await import("@/lib/auth/password");
  const password = over.password ?? "correct horse battery staple";
  const doc = await fakeModels.User.create({
    name: over.name ?? "Test User",
    email: over.email ?? "admin@example.com",
    role: over.role ?? "admin",
    isActive: over.isActive ?? true,
    extraPermissions: over.extraPermissions ?? [],
    villageId: over.villageId ?? null,
    passwordHash: await hashPassword(password),
  });
  return { user: doc, id: String(doc._id), password };
}