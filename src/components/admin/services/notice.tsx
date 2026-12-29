const NOTICES: Record<string, string> = {
  created: "Service added.", updated: "Changes saved.", published: "Service published.", unpublished: "Service moved back to draft.",
  archived: "Service archived.", restored: "Service restored as a draft.", deleted: "Service deleted permanently.",
};
const ERRORS: Record<string, string> = {
  notfound: "That item no longer exists.", conflict: "That change is not allowed right now.", forbidden: "You do not have permission to do this.",
  invalid: "Please check the values and try again.", failed: "Something went wrong. Please try again.",
};

export function ServiceNotice({ notice, error }: { notice?: string; error?: string }) {
  if (error && ERRORS[error]) return <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{ERRORS[error]}</p>;
  if (notice && NOTICES[notice]) return <p role="status" className="mt-4 rounded-lg bg-forest-50 px-3 py-2 text-sm text-forest-800">{NOTICES[notice]}</p>;
  return null;
}
