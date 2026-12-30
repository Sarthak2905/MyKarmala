import { LayoutDashboard, Store, Wrench, Newspaper, House, Megaphone, Coins, Users, Settings, ScrollText, Tag, HeartPulse, Phone, Images, type LucideProps } from "lucide-react";
import type { ComponentType } from "react";

const icons: Record<string, ComponentType<LucideProps>> = { LayoutDashboard, Store, Wrench, Newspaper, House, Megaphone, Coins, Users, Settings, ScrollText, Tag, HeartPulse, Phone, Images };

export function NavIcon({ name, ...props }: { name: string } & LucideProps) {
  const Cmp = icons[name] ?? LayoutDashboard;
  return <Cmp aria-hidden="true" {...props} />;
}