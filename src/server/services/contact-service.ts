import "server-only";
import { logActivity } from "@/lib/auth/audit";
import type { AuthUser } from "@/lib/auth/types";
import { buildPageMeta, parsePagination } from "@/lib/pagination";
import { userCan } from "@/lib/permissions";
import { canTransition } from "@/lib/validations/business";
import type { AdminContactQuery, ContactInput } from "@/lib/validations/contact";
import type { BusinessStatus } from "@/types/business";
import type { ContactDTO } from "@/types/contact";
import { ConflictError, ForbiddenError, NotFoundError } from "@/server/errors";
import { getDefaultVillage } from "@/server/village";
import * as repo from "@/server/repositories/contact-repository";

/** Business rules for important contacts. Every function re-checks the permission and works only inside the actor's village. */

function guard(actor: AuthUser) {
  if (!userCan(actor, "contacts:manage")) throw new ForbiddenError();
}
async function villageOf(actor: AuthUser): Promise<string> {
  return actor.villageId ?? (await getDefaultVillage()).id;
}
const audit = (actor: AuthUser, villageId: string, action: string, id: string, summary: string) =>
  logActivity({ action, actor, villageId, entityType: "ImportantContact", entityId: id, summary });

export async function listContactsForAdmin(actor: AuthUser, query: AdminContactQuery) {
  guard(actor);
  const villageId = await villageOf(actor);
  const pg = parsePagination({ page: query.page }, { defaultPageSize: 30 });
  const { items, total } = await repo.listAdminContacts(villageId, query, pg);
  return { items, meta: buildPageMeta(total, pg.page, pg.pageSize) };
}

export async function getContactForAdmin(actor: AuthUser, id: string): Promise<ContactDTO> {
  guard(actor);
  const item = await repo.findContactById(await villageOf(actor), id);
  if (!item) throw new NotFoundError("Contact");
  return item;
}

export async function createContact(actor: AuthUser, input: ContactInput): Promise<ContactDTO> {
  guard(actor);
  const villageId = await villageOf(actor);
  const created = await repo.insertContact(villageId, input, actor.id);
  await audit(actor, villageId, "contact.create", created.id, `Created contact "${created.name}"`);
  return created;
}

export async function updateContact(actor: AuthUser, id: string, input: ContactInput): Promise<ContactDTO> {
  guard(actor);
  const villageId = await villageOf(actor);
  const existing = await repo.findContactById(villageId, id);
  if (!existing) throw new NotFoundError("Contact");
  if (existing.status === "archived") throw new ConflictError("Restore this contact before editing it.");
  const updated = await repo.updateContactById(villageId, existing.id, input, actor.id);
  if (!updated) throw new NotFoundError("Contact");
  await audit(actor, villageId, "contact.update", updated.id, `Updated contact "${updated.name}"`);
  return updated;
}

const STATUS_ACTION: Record<BusinessStatus, string> = { published: "contact.publish", draft: "contact.unpublish", archived: "contact.archive" };

export async function changeContactStatus(actor: AuthUser, id: string, to: BusinessStatus): Promise<ContactDTO> {
  guard(actor);
  const villageId = await villageOf(actor);
  const existing = await repo.findContactById(villageId, id);
  if (!existing) throw new NotFoundError("Contact");
  if (!canTransition(existing.status, to)) throw new ConflictError(`A ${existing.status} contact cannot become ${to}.`);
  if (to === "published" && !existing.phone && !existing.phone2) throw new ConflictError("Add a phone number before publishing.");
  const updated = await repo.updateContactById(villageId, existing.id, { status: to }, actor.id);
  if (!updated) throw new NotFoundError("Contact");
  const action = existing.status === "archived" ? "contact.restore" : STATUS_ACTION[to];
  await audit(actor, villageId, action, updated.id, `${action.split(".")[1]} contact "${updated.name}"`);
  return updated;
}

export async function deleteContact(actor: AuthUser, id: string): Promise<void> {
  guard(actor);
  const villageId = await villageOf(actor);
  const existing = await repo.findContactById(villageId, id);
  if (!existing) throw new NotFoundError("Contact");
  if (existing.status !== "archived") throw new ConflictError("Archive the contact first, then delete it.");
  if (!(await repo.deleteContactById(villageId, existing.id))) throw new NotFoundError("Contact");
  await audit(actor, villageId, "contact.delete", existing.id, `Deleted contact "${existing.name}"`);
}
