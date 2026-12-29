import "server-only";
import type { PublicContactQuery } from "@/lib/validations/contact";
import { getDefaultVillage } from "@/server/village";
import * as repo from "@/server/repositories/contact-repository";

export async function getContacts(query: PublicContactQuery, limit?: number) {
  const village = await getDefaultVillage();
  return repo.listPublicContacts(village.id, query, limit);
}
