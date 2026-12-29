const NOTICES: Record<string, string> = {
  created: "Business added.", updated: "Changes saved.", published: "Business published.", unpublished: "Business moved back to draft.",
  archived: "Business archived.", restored: "Business restored as a draft.", deleted: "Business deleted permanently.",
  featured: "Business marked as featured.", unfeatured: "Business is no longer featured.",
  "category-created": "Category added.", "category-updated": "Category saved.", "category-deleted": "Category deleted.",
};
const ERRORS: Record<string, string> = {
  notfound: "That item no longer exists.", conflict: "That change is not allowed right now.", forbidden: "You do not have permission to do this.",
  invalid: "Please check the values and try again.", failed: "Something went wrong. Please try again.",
};

export function Notice({ notice, error }: { notice?: string; error?: string }) {
  if (error && ERRORS[error]) return <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{ERRORS[error]}</p>;
  if (notice && NOTICES[notice]) return <p role="status" className="mt-4 rounded-lg bg-forest-50 px-3 py-2 text-sm text-forest-800">{NOTICES[notice]}</p>;
  return null;
}
