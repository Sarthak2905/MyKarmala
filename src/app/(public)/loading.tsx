import { PageSkeleton } from "@/components/public/page-skeleton";

/** Shown instantly inside the page frame (header and bottom bar stay) while the next page loads. */
export default function Loading() {
  return <PageSkeleton />;
}