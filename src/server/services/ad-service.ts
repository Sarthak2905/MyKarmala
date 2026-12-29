import "server-only";
import { checkCanActivate, canChangeAdStatus, derivePaymentStatus, effectiveAdStatus, remainingAmount } from "@/lib/ad-rules";
import { logActivity } from "@/lib/auth/audit";
import type { AuthUser } from "@/lib/auth/types";
import { buildPageMeta, parsePagination } from "@/lib/pagination";
import { userCan } from "@/lib/permissions";
import { toAdWrite, type AdInput, type AdminAdQuery, type PaymentInput } from "@/lib/validations/advertisement";
import type { AdStatus, AdvertisementDTO } from "@/types/advertisement";
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from "@/server/errors";
import { getDefaultVillage } from "@/server/village";
import * as repo from "@/server/repositories/ad-repository";
import { discardImages, prepareImagesForSave } from "@/server/services/image-service";

/** Business rules for advertisements and their payments. Every function re-checks the permission and works only inside the actor's village. */

function guard(actor: AuthUser) {
  if (!userCan(actor, "advertisements:manage")) throw new ForbiddenError();
}
async function villageOf(actor: AuthUser): Promise<string> {
  return actor.villageId ?? (await getDefaultVillage()).id;
}
const audit = (actor: AuthUser, villageId: string, action: string, id: string, summary: string) =>
  logActivity({ action, actor, villageId, entityType: "Advertisement", entityId: id, summary });
const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;

export async function listAdsForAdmin(actor: AuthUser, query: AdminAdQuery, now = new Date()) {
  guard(actor);
  const villageId = await villageOf(actor);
  const pg = parsePagination({ page: query.page }, { defaultPageSize: 20 });
  const { items, total } = await repo.listAdminAds(villageId, query, pg, now);
  return { items, meta: buildPageMeta(total, pg.page, pg.pageSize) };
}

export async function getAdForAdmin(actor: AuthUser, id: string): Promise<AdvertisementDTO> {
  guard(actor);
  const ad = await repo.findAdById(await villageOf(actor), id);
  if (!ad) throw new NotFoundError("Advertisement");
  return ad;
}

export async function createAd(actor: AuthUser, input: AdInput): Promise<AdvertisementDTO> {
  guard(actor);
  const villageId = await villageOf(actor);
  const { images } = await prepareImagesForSave({ villageId, module: "advertisements", existing: [], submitted: input.images });
  const write = toAdWrite(input);
  const created = await repo.insertAd(villageId, { ...write, images, paymentStatus: derivePaymentStatus(write.amount, 0) }, actor.id);
  await audit(actor, villageId, "ad.create", created.id, `Created advertisement for "${created.advertiserName}"`);
  return created;
}

export async function updateAd(actor: AuthUser, id: string, input: AdInput): Promise<AdvertisementDTO> {
  guard(actor);
  const villageId = await villageOf(actor);
  const existing = await repo.findAdById(villageId, id);
  if (!existing) throw new NotFoundError("Advertisement");

  // The amount may never drop below what was already paid, or the books would stop adding up.
  if (input.amount < existing.paidAmount) throw new ValidationError({ amount: `${rupees(existing.paidAmount)} has already been paid. The amount cannot be lower than that.` });

  const prepared = await prepareImagesForSave({ villageId, module: "advertisements", recordId: existing.id, existing: existing.images, submitted: input.images });
  // A live ad must keep its banner: take it down first, then change the picture.
  if (existing.status === "active" && input.images !== undefined && prepared.images.length === 0) {
    throw new ValidationError({ images: "Pause the advertisement before removing its banner picture." });
  }

  const write = toAdWrite(input);
  const { images: _submitted, ...rest } = write;
  const updated = await repo.updateAdById(
    villageId,
    existing.id,
    { ...rest, ...(input.images !== undefined ? { images: prepared.images } : {}), paymentStatus: derivePaymentStatus(write.amount, existing.paidAmount) },
    actor.id,
  );
  if (!updated) throw new NotFoundError("Advertisement");
  await audit(actor, villageId, "ad.update", updated.id, `Updated advertisement for "${updated.advertiserName}"`);
  await discardImages(prepared.removed);
  return updated;
}

const STATUS_ACTION: Record<AdStatus, string> = { active: "ad.activate", paused: "ad.pause", draft: "ad.draft", expired: "ad.expire" };

export async function changeAdStatus(actor: AuthUser, id: string, to: AdStatus, now = new Date()): Promise<AdvertisementDTO> {
  guard(actor);
  const villageId = await villageOf(actor);
  const existing = await repo.findAdById(villageId, id);
  if (!existing) throw new NotFoundError("Advertisement");
  const from = effectiveAdStatus(existing.status, existing.endDate, now);
  if (!canChangeAdStatus(from, to)) throw new ConflictError(`A ${from} advertisement cannot become ${to}.`);
  if (to === "active") {
    const check = checkCanActivate({ imageCount: existing.images.length, endDate: existing.endDate }, now);
    if (!check.ok) throw new ConflictError(check.reason);
  }
  const updated = await repo.updateAdById(villageId, existing.id, { status: to }, actor.id);
  if (!updated) throw new NotFoundError("Advertisement");
  await audit(actor, villageId, STATUS_ACTION[to], updated.id, `${STATUS_ACTION[to].split(".")[1]} advertisement for "${updated.advertiserName}"`);
  return updated;
}

export async function recordPayment(actor: AuthUser, id: string, input: PaymentInput): Promise<AdvertisementDTO> {
  guard(actor);
  const villageId = await villageOf(actor);
  const existing = await repo.findAdById(villageId, id);
  if (!existing) throw new NotFoundError("Advertisement");
  const remaining = remainingAmount(existing.amount, existing.paidAmount);
  if (remaining === 0) throw new ConflictError("This advertisement is already fully paid.");
  if (input.amount > remaining) throw new ValidationError({ amount: `Only ${rupees(remaining)} is still due. Enter that amount or less.` });

  const status = derivePaymentStatus(existing.amount, existing.paidAmount + input.amount);
  const updated = await repo.pushPaymentIfUnchanged(villageId, existing.id, existing.updatedAt, input, status, actor.id);
  if (!updated) throw new ConflictError("This advertisement was changed by someone else a moment ago. Reload the page and try again.");
  await audit(actor, villageId, "ad.payment", updated.id, `Recorded ${rupees(input.amount)} (${input.method}) for "${updated.advertiserName}"`);
  return updated;
}

export async function removePayment(actor: AuthUser, id: string, paymentId: string): Promise<AdvertisementDTO> {
  guard(actor);
  const villageId = await villageOf(actor);
  const existing = await repo.findAdById(villageId, id);
  if (!existing) throw new NotFoundError("Advertisement");
  const payment = existing.payments.find((p) => p.id === paymentId);
  if (!payment) throw new NotFoundError("Payment");
  const status = derivePaymentStatus(existing.amount, existing.paidAmount - payment.amount);
  const updated = await repo.pullPaymentIfUnchanged(villageId, existing.id, paymentId, existing.updatedAt, status, actor.id);
  if (!updated) throw new ConflictError("This advertisement was changed by someone else a moment ago. Reload the page and try again.");
  await audit(actor, villageId, "ad.payment_removed", updated.id, `Removed a ${rupees(payment.amount)} payment from "${updated.advertiserName}"`);
  return updated;
}

/** A live advertisement must be paused first, so a click never deletes something visitors are looking at. */
export async function deleteAd(actor: AuthUser, id: string, now = new Date()): Promise<void> {
  guard(actor);
  const villageId = await villageOf(actor);
  const existing = await repo.findAdById(villageId, id);
  if (!existing) throw new NotFoundError("Advertisement");
  if (effectiveAdStatus(existing.status, existing.endDate, now) === "active") throw new ConflictError("Pause the advertisement first, then delete it.");
  if (!(await repo.deleteAdById(villageId, existing.id))) throw new NotFoundError("Advertisement");
  await audit(actor, villageId, "ad.delete", existing.id, `Deleted advertisement for "${existing.advertiserName}"`);
  await discardImages(existing.images.map((i) => i.key));
}
