import Link from "next/link";
import { Plus } from "lucide-react";
import { setUserActiveAction } from "@/actions/user";
import { ConfirmButton } from "@/components/admin/businesses/confirm-button";
import { Badge, EmptyRow, ModuleNotice, TableShell, addLinkCls, adminPageFirst as first, dangerBtn, smallBtn } from "@/components/admin/ui";
import { requirePermission } from "@/lib/auth/dal";
import { formatStamp } from "@/lib/format";
import { roleLabels } from "@/lib/permissions";
import { listUsersForAdmin } from "@/server/services/user-service";

export const metadata = { title: "Users" };

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const me = await requirePermission("users:manage");
  const raw = await searchParams;
  const users = await listUsersForAdmin(me);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-forest-900">Users</h1>
        <Link href="/admin/users/new" className={addLinkCls}><Plus size={16} aria-hidden="true" />Add user</Link>
      </div>
      <ModuleNotice noun="User" notice={first(raw.notice)} error={first(raw.error)} />

      <div className="mt-6 overflow-x-auto rounded-xl border border-line bg-white">
        {users.length === 0 ? (
          <EmptyRow>No users.</EmptyRow>
        ) : (
          <TableShell caption="Staff accounts" minWidth={760} heads={[{ label: "Name" }, { label: "Role" }, { label: "Status" }, { label: "Last sign-in" }, { label: "Actions", right: true }]}>
            {users.map((u) => (
              <tr key={u.id}>
                <td className="px-4 py-3"><p className="font-medium text-forest-900">{u.name}{u.id === me.id && <span className="ml-2 text-xs text-ink-soft">(you)</span>}</p><p className="text-xs text-ink-soft">{u.email}</p></td>
                <td className="px-4 py-3 text-ink">{roleLabels[u.role]}{u.extraPermissions.length > 0 && <p className="text-xs text-ink-soft">+{u.extraPermissions.length} extra</p>}</td>
                <td className="px-4 py-3"><Badge value={u.isActive ? "active" : "expired"} label={u.isActive ? "Active" : "Deactivated"} /></td>
                <td className="px-4 py-3 text-ink-soft">{u.lastLoginAt ? formatStamp(u.lastLoginAt) : "Never"}</td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap justify-end gap-1.5">
                    <Link href={`/admin/users/${u.id}/edit`} className={smallBtn}>Edit</Link>
                    {u.id !== me.id && (
                      <form action={setUserActiveAction}>
                        <input type="hidden" name="id" value={u.id} />
                        {!u.isActive && <input type="hidden" name="active" value="on" />}
                        {u.isActive ? (
                          <ConfirmButton message={`Deactivate ${u.name}? They are signed out at once and cannot sign in again until you reactivate them.`} className={dangerBtn}>Deactivate</ConfirmButton>
                        ) : (
                          <button type="submit" className={smallBtn}>Activate</button>
                        )}
                      </form>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </TableShell>
        )}
      </div>
    </div>
  );
}
