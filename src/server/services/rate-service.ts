import "server-only";
import { logActivity } from "@/lib/auth/audit";
import type { AuthUser } from "@/lib/auth/types";
import { userCan } from "@/lib/permissions";
import { LARGE_CHANGE_PERCENT, largestChange, type RateInput } from "@/lib/validations/rate";
import type { GoldRateDTO } from "@/types/rate";
import { ForbiddenError, NotFoundError, ValidationError } from "@/server/errors";
import { getDefaultVillage } from "@/server/village";
import * as repo from "@/server/repositories/rate-repository";

/** Business rules for gold and silver rates (entered by hand). */

export const ADMIN_HISTORY_LIMIT = 60;

function guard(actor: AuthUser) {
  if (!userCan(actor, "gold-rates:manage")) throw new ForbiddenError();
}
async function villageOf(actor: AuthUser): Promise<string> {
  return actor.villageId ?? (await getDefaultVillage()).id;
}

export async function getRatesForAdmin(actor: AuthUser): Promise<{ current: GoldRateDTO | null; history: GoldRateDTO[] }> {
  guard(actor);
  const villageId = await villageOf(actor);
  const history = await repo.listRates(villageId, ADMIN_HISTORY_LIMIT);
  return { current: history[0] ?? null, history };
}

export async function addRate(actor: AuthUser, input: RateInput): Promise<GoldRateDTO> {
  guard(actor);
  const villageId = await villageOf(actor);
  const effectiveAt = input.effectiveAt ?? new Date();

  // A mistyped extra zero is the usual error, so a very large jump needs an explicit tick.
  const previous = await repo.getCurrentRate(villageId, effectiveAt);
  if (previous && !input.confirmLargeChange) {
    const change = largestChange(previous, input);
    if (change > LARGE_CHANGE_PERCENT) {
      throw new ValidationError({ confirmLargeChange: `One of the rates changed by ${change}% since the last entry. If that is correct, tick the box and save again.` });
    }
  }

  const created = await repo.insertRate(villageId, { gold24: input.gold24, gold22: input.gold22, silverPerKg: input.silverPerKg, effectiveAt, note: input.note }, actor.id);
  await logActivity({ action: "rate.create", actor, villageId, entityType: "GoldRate", entityId: created.id, summary: `Rates set: 24k ${created.gold24}, 22k ${created.gold22}, silver ${created.silverPerKg}` });
  return created;
}

/** Remove a wrong entry. The previous entry becomes the current rate again. */
export async function deleteRate(actor: AuthUser, id: string): Promise<void> {
  guard(actor);
  const villageId = await villageOf(actor);
  const existing = await repo.findRateById(villageId, id);
  if (!existing) throw new NotFoundError("Rate");
  if (!(await repo.deleteRateById(villageId, existing.id))) throw new NotFoundError("Rate");
  await logActivity({ action: "rate.delete", actor, villageId, entityType: "GoldRate", entityId: existing.id, summary: "Deleted a rate entry" });
}
