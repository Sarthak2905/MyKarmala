import { requireUser } from "@/lib/auth/dal";
import { AdminShell } from "@/components/admin/shell";
import { adminNav } from "@/lib/admin-nav";
import { buildAlerts } from "@/lib/admin-alerts";
import { userCan, roleLabels } from "@/lib/permissions";
import { getStatsFor } from "@/server/services/dashboard-service";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  // Hiding menu items is only cosmetic. Each page re-checks permission on the server.
  const nav = adminNav.filter((i) => userCan(user, i.permission)).map(({ permission: _p, ...rest }) => rest);
  // The bell must never break a page: if the numbers cannot be loaded it simply shows no alerts.
  const alerts = userCan(user, "dashboard:view") ? buildAlerts(await getStatsFor(user).catch(() => null)) : [];
  return (
    <AdminShell nav={nav} user={{ name: user.name, email: user.email, roleLabel: roleLabels[user.role] }} alerts={alerts}>
      {children}
    </AdminShell>
  );
}
