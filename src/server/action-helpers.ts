import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { authorize } from "@/lib/auth/dal";
import type { AuthUser } from "@/lib/auth/types";
import type { Permission } from "@/lib/permissions";
import { objectIdSchema } from "@/lib/validations/business";
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from "@/server/errors";

/** Public pages are cached for a short time; this makes admin changes show up at once. */
export function revalidatePublic() {
  revalidatePath("/", "layout");
}

export type ActionError = { error?: string; fieldErrors?: Record<string, string>; code: string };

/** Turn an error into something safe to show. Unknown errors are logged on the server (name only), never shown. */
export function describeError(error: unknown, scope: string): ActionError {
  if (error instanceof ValidationError) return { fieldErrors: error.fieldErrors, code: "invalid" };
  if (error instanceof ConflictError) return error.field ? { fieldErrors: { [error.field]: error.message }, code: "conflict" } : { error: error.message, code: "conflict" };
  if (error instanceof NotFoundError) return { error: "This item no longer exists.", code: "notfound" };
  if (error instanceof ForbiddenError || (error instanceof Error && (error.message === "Forbidden" || error.message === "Unauthorized"))) {
    return { error: "You do not have permission to do this.", code: "forbidden" };
  }
  console.error(`${scope} action failed:`, error instanceof Error ? error.name : "unknown");
  return { error: "Something went wrong. Please try again.", code: "failed" };
}

/**
 * Shared shell of every "row" button on an admin list (publish, archive, delete...).
 * Checks the permission, validates the id, runs the change, refreshes public pages, and goes back to the list
 * with a notice or an error code. Nothing sensitive is ever put in the address.
 */
export async function runRowAction(
  opts: { base: string; scope: string; permission: Permission },
  formData: FormData,
  run: (id: string, user: AuthUser) => Promise<string>,
): Promise<never> {
  let target: string;
  try {
    const user = await authorize(opts.permission);
    const id = objectIdSchema.safeParse(formData.get("id"));
    if (!id.success) throw new NotFoundError(opts.scope);
    target = `${opts.base}?notice=${await run(id.data, user)}`;
    revalidatePublic();
  } catch (error) {
    target = `${opts.base}?error=${describeError(error, opts.scope).code}`;
  }
  redirect(target);
}
