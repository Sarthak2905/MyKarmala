import { z } from "zod";
import { GRANTABLE_PERMISSIONS, ROLES, type Permission } from "@/lib/permissions";
import { objectIdSchema, type FormValues, type ParseResult } from "@/lib/validations/business";

const name = z.string({ error: "Enter the name." }).trim().min(2, "Enter the name.").max(120, "Use at most 120 characters.");
const role = z.enum(ROLES, { error: "Choose a role." });
const extras = z.array(z.string()).default([]).transform((list) => list.filter((p): p is Permission => (GRANTABLE_PERMISSIONS as readonly string[]).includes(p)));

const email = z.string({ error: "Enter the email address." }).trim().toLowerCase().email("Enter a valid email address.").max(254, "That email address is too long.");

export const userInputSchema = z.object({ name, email, role, extraPermissions: extras });
export type UserInput = z.infer<typeof userInputSchema>;

export const userUpdateSchema = z.object({ name, role, extraPermissions: extras });
export type UserUpdateInput = z.infer<typeof userUpdateSchema>;

function fieldErrorsOf(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) out[String(issue.path[0] ?? "form")] ??= issue.message;
  return out;
}

export function parseUserForm(form: FormData): ParseResult<UserInput> {
  const values: FormValues = { name: String(form.get("name") ?? ""), email: String(form.get("email") ?? ""), role: String(form.get("role") ?? "") };
  const parsed = userInputSchema.safeParse({ ...values, extraPermissions: form.getAll("extraPermissions").filter((v): v is string => typeof v === "string") });
  return parsed.success ? { ok: true, data: parsed.data } : { ok: false, fieldErrors: fieldErrorsOf(parsed.error), values };
}

export function parseUserUpdateForm(form: FormData): ParseResult<UserUpdateInput> {
  const values: FormValues = { name: String(form.get("name") ?? ""), role: String(form.get("role") ?? "") };
  const parsed = userUpdateSchema.safeParse({ ...values, extraPermissions: form.getAll("extraPermissions").filter((v): v is string => typeof v === "string") });
  return parsed.success ? { ok: true, data: parsed.data } : { ok: false, fieldErrors: fieldErrorsOf(parsed.error), values };
}

export { objectIdSchema };
