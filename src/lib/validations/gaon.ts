import { z } from "zod";
import { AREA_SLUGS } from "@/lib/constants";

/** The place (gaon) of a listing. Empty means "not chosen". Only places from the owner's list are accepted. */
export const gaonSchema = z.enum(["", ...AREA_SLUGS]).default("");

/** A place in the address (?gaon=jeur). Anything that is not on the list is ignored. */
export function parseGaonParam(value: string | undefined): string | undefined {
  const v = value?.trim().toLowerCase();
  return v && (AREA_SLUGS as readonly string[]).includes(v) ? v : undefined;
}
