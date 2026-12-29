import { requirePermission } from "@/lib/auth/dal";
import { getEnv } from "@/lib/env";
import { site } from "@/lib/site";

export const metadata = { title: "Settings" };

function Row({ label, ok, text }: { label: string; ok: boolean; text: string }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
      <span className="text-ink">{label}</span>
      <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${ok ? "bg-forest-50 text-forest-800" : "bg-saffron-soft text-ink"}`}>{text}</span>
    </li>
  );
}

/** Read-only on purpose: settings live in environment variables on the host, so no secret is ever typed into or shown by the website. */
export default async function Page() {
  await requirePermission("settings:manage");
  const env = getEnv();
  const storage = Boolean(env.R2_BUCKET && env.R2_PUBLIC_BASE_URL);
  const siteUrl = Boolean(env.NEXT_PUBLIC_SITE_URL);

  return (
    <div className="grid max-w-3xl gap-6">
      <div>
        <h1 className="text-2xl font-bold text-forest-900">Settings</h1>
        <p className="mt-1 text-sm text-ink-soft">What the website is connected to. To change these, edit the environment variables on your host and redeploy. Secrets are never shown here.</p>
      </div>

      <section aria-label="Site" className="rounded-xl border border-line bg-white p-6">
        <h2 className="text-lg font-bold text-forest-900">Site</h2>
        <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-[10rem_1fr]">
          <dt className="text-ink-soft">Name</dt><dd className="text-ink">{site.name}</dd>
          <dt className="text-ink-soft">Address</dt><dd className="break-all text-ink">{site.url}</dd>
        </dl>
      </section>

      <section aria-label="Connections" className="rounded-xl border border-line bg-white p-6">
        <h2 className="text-lg font-bold text-forest-900">Connections</h2>
        <ul className="mt-2 divide-y divide-line">
          <Row label="Site address (NEXT_PUBLIC_SITE_URL)" ok={siteUrl} text={siteUrl ? "Set" : "Not set: links and the sitemap use a default"} />
          <Row label="Picture storage (Cloudflare R2)" ok={storage} text={storage ? "Connected" : "Not set up: pictures cannot be uploaded"} />
          <Row label="Picture address" ok={Boolean(env.R2_PUBLIC_BASE_URL)} text={env.R2_PUBLIC_BASE_URL ? new URL(env.R2_PUBLIC_BASE_URL).host : "Not set"} />
        </ul>
      </section>
    </div>
  );
}
