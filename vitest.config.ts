import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

const r = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      "@": r("./src"),
      "server-only": r("./tests/setup/server-only.ts"),
    },
  },
  test: {
    environment: "node",
    // With MONGODB_TEST_URI all integration files share ONE database and wipe it, so they must not run side by side.
    fileParallelism: !process.env.MONGODB_TEST_URI,
    include: ["tests/unit/**/*.test.{ts,tsx}", "tests/integration/**/*.test.{ts,tsx}"],
    setupFiles: ["tests/setup/env.ts"],
    testTimeout: 30_000,
    hookTimeout: 120_000,
    coverage: {
      provider: "v8",
      include: ["src/lib/**/*.ts", "src/models/**/*.ts", "src/actions/**/*.ts", "src/server/**/*.ts", "src/components/shared/pagination.tsx", "src/components/shared/filter-chips.tsx", "src/components/admin/businesses/**/*.tsx", "src/components/admin/services/**/*.tsx", "src/components/admin/images/**/*.tsx", "src/components/shared/listing-image.tsx", "src/components/shared/media-image.tsx", "src/components/public/ad-view.tsx", "src/components/public/lead-story.tsx", "src/components/public/news-list.tsx", "src/app/sitemap.ts", "src/app/api/**/*.ts", "src/proxy.ts"],
      exclude: ["src/lib/site.ts", "src/lib/admin-nav.ts"],
      reporter: ["text", "html"],
    },
  },
});
