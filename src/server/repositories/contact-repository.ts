import "server-only";
import { Types } from "mongoose";
import { connectDB } from "@/lib/db/connect";
import { CONTACT_CATEGORIES } from "@/lib/constants";
import { escapeRegex } from "@/lib/search";
import { ImportantContact } from "@/models";
import type { Pagination } from "@/lib/pagination";
import type { AdminContactQuery, ContactInput, PublicContactQuery } from "@/lib/validations/contact";
import type { BusinessStatus, Paged } from "@/types/business";
import type { ContactDTO } from "@/types/contact";

/** Data access for important contacts. EVERY function takes a villageId and puts it in the query. */

const oid = (id: string) => (/^[0-9a-f]{24}$/i.test(id) ? new Types.ObjectId(id) : null);
const vid = (villageId: string) => new Types.ObjectId(villageId);
const categoryLabel = (slug: string) => CONTACT_CATEGORIES.find((c) => c.slug === slug)?.label ?? slug;
/** Category order of the list above, then the owner's own order, then name. */
const CATEGORY_RANK = new Map<string, number>(CONTACT_CATEGORIES.map((c, i) => [c.slug, i]));

type Raw = {
  _id: Types.ObjectId;
  category: string;
  name: string;
  phone?: string;
  phone2?: string;
  address?: string;
  gaon?: string;
  mapsUrl?: string;
  openingHours?: string;
  sortOrder?: number;
  status: BusinessStatus;
  createdAt: Date;
  updatedAt: Date;
};

const toDTO = (d: Raw): ContactDTO => ({
  id: String(d._id),
  category: d.category,
  categoryLabel: categoryLabel(d.category),
  name: d.name,
  phone: d.phone ?? "",
  phone2: d.phone2 ?? "",
  address: d.address ?? "",
  gaon: d.gaon ?? "",
  mapsUrl: d.mapsUrl ?? "",
  openingHours: d.openingHours ?? "",
  sortOrder: d.sortOrder ?? 100,
  status: d.status,
  createdAt: d.createdAt.toISOString(),
  updatedAt: d.updatedAt.toISOString(),
});

/** Grouped order for the public page: by category, then sortOrder, then name. Done here because the category order is not alphabetical. */
export function orderContacts(items: ContactDTO[]): ContactDTO[] {
  return [...items].sort((a, b) => (CATEGORY_RANK.get(a.category) ?? 99) - (CATEGORY_RANK.get(b.category) ?? 99) || a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, "mr"));
}

export async function listPublicContacts(villageId: string, query: PublicContactQuery, limit = 200): Promise<ContactDTO[]> {
  await connectDB();
  const filter = { villageId: vid(villageId), status: "published" as const, ...(query.gaon ? { gaon: query.gaon } : {}), ...(query.category ? { category: query.category } : {}) };
  const docs = await ImportantContact.find(filter).limit(limit).lean();
  return orderContacts((docs as unknown as Raw[]).map(toDTO));
}

export async function listAdminContacts(villageId: string, query: AdminContactQuery, pg: Pagination): Promise<Paged<ContactDTO>> {
  await connectDB();
  const rx = query.q ? new RegExp(escapeRegex(query.q), "i") : null;
  const filter: Record<string, unknown> = {
    villageId: vid(villageId),
    status: query.status === "all" ? { $ne: "archived" } : query.status,
    ...(query.category ? { category: query.category } : {}),
    ...(rx ? { $or: [{ name: rx }, { address: rx }, { phone: rx }] } : {}),
  };
  const [docs, total] = await Promise.all([ImportantContact.find(filter).sort({ category: 1, sortOrder: 1, _id: 1 }).skip(pg.skip).limit(pg.limit).lean(), ImportantContact.countDocuments(filter)]);
  return { items: (docs as unknown as Raw[]).map(toDTO), total };
}

export async function findContactById(villageId: string, id: string): Promise<ContactDTO | null> {
  const _id = oid(id);
  if (!_id) return null;
  await connectDB();
  const doc = await ImportantContact.findOne({ _id, villageId: vid(villageId) }).lean();
  return doc ? toDTO(doc as unknown as Raw) : null;
}

export type ContactWrite = Omit<ContactInput, "status"> & { status: BusinessStatus };

export async function insertContact(villageId: string, data: ContactWrite, actorId: string): Promise<ContactDTO> {
  await connectDB();
  const doc = await ImportantContact.create({ ...data, villageId: vid(villageId), createdBy: new Types.ObjectId(actorId), updatedBy: new Types.ObjectId(actorId) });
  return toDTO(doc.toObject() as unknown as Raw);
}

export async function updateContactById(villageId: string, id: string, data: Partial<ContactWrite>, actorId: string): Promise<ContactDTO | null> {
  const _id = oid(id);
  if (!_id) return null;
  await connectDB();
  const doc = await ImportantContact.findOneAndUpdate({ _id, villageId: vid(villageId) }, { $set: { ...data, updatedBy: new Types.ObjectId(actorId) } }, { new: true, runValidators: true }).lean();
  return doc ? toDTO(doc as unknown as Raw) : null;
}

export async function deleteContactById(villageId: string, id: string): Promise<boolean> {
  const _id = oid(id);
  if (!_id) return false;
  await connectDB();
  return (await ImportantContact.deleteOne({ _id, villageId: vid(villageId) })).deletedCount === 1;
}
