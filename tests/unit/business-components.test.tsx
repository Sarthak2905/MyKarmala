// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";
import type { BusinessDTO, CategoryDTO } from "@/types/business";

const { BusinessForm } = await import("@/components/admin/businesses/business-form");
const { Pagination } = await import("@/components/shared/pagination");
const { Notice } = await import("@/components/admin/businesses/notice");
const { ConfirmButton } = await import("@/components/admin/businesses/confirm-button");

afterEach(cleanup);

const cats: CategoryDTO[] = [
  { id: "1".repeat(24), slug: "grocery", name: "किराणा", sortOrder: 1, isActive: true },
  { id: "2".repeat(24), slug: "old", name: "जुने", sortOrder: 2, isActive: false },
];
const biz: BusinessDTO = {
  id: "3".repeat(24), slug: "shop", name: "जेऊर किराणा", categoryId: cats[0].id, categoryName: "किराणा", categorySlug: "grocery", description: "d", ownerName: "o",
  address: "a", area: "मुख्य रस्ता", gaon: "", phone: "9876543210", whatsapp: "", openingHours: "9-8", mapsUrl: "", images: [], status: "published", isFeatured: true,
  publishedAt: null, createdAt: "", updatedAt: "",
};

describe("BusinessForm", () => {
  it("has a label for every field and only lists visible categories", () => {
    render(<BusinessForm action={vi.fn()} categories={cats} />);
    for (const name of [/Business name/, /Category/, /Description/, /Owner name/, /Area/, /Full address/, /^Phone/, /WhatsApp/, /Opening hours/, /Google Maps link/, /Status/, /Web address/]) {
      expect(screen.getByLabelText(name)).toBeInTheDocument();
    }
    expect(screen.getByRole("option", { name: "किराणा" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: /जुने/ })).toBeNull();
    expect(screen.getByRole("button", { name: "Add business" })).toBeEnabled();
  });

  it("pre-fills when editing, and keeps a hidden current category selectable", () => {
    render(<BusinessForm action={vi.fn()} categories={cats} business={{ ...biz, categoryId: cats[1].id }} />);
    expect(screen.getByLabelText(/Business name/)).toHaveValue("जेऊर किराणा");
    expect(screen.getByLabelText(/^Phone/)).toHaveValue("9876543210");
    expect(screen.getByLabelText(/Show as a featured/)).toBeChecked();
    expect(screen.getByRole("option", { name: /जुने/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save changes" })).toBeInTheDocument();
  });

  it("submits the typed values and shows server field errors accessibly, keeping what was typed", async () => {
    const action = vi.fn().mockResolvedValue({ fieldErrors: { name: "Enter the business name." }, values: { name: "x", categoryId: cats[0].id, phone: "123" } });
    render(<BusinessForm action={action} categories={cats} />);
    await userEvent.type(screen.getByLabelText(/Business name/), "x");
    await userEvent.click(screen.getByRole("button", { name: "Add business" }));
    await waitFor(() => expect(screen.getByText("Enter the business name.")).toBeInTheDocument());
    expect(action).toHaveBeenCalledTimes(1);
    expect((action.mock.calls[0][1] as FormData).get("name")).toBe("x");
    expect(screen.getByLabelText(/Business name/)).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText(/Business name/)).toHaveValue("x");
    expect(screen.getByLabelText(/^Phone/)).toHaveValue("123");
  });

  it("keeps the chosen category, status and featured checkbox after a failed save", async () => {
    const action = vi.fn().mockResolvedValue({ fieldErrors: { name: "Enter the business name." }, values: { name: "", categoryId: cats[0].id, status: "published", isFeatured: "on" } });
    render(<BusinessForm action={action} categories={cats} />);
    await userEvent.click(screen.getByRole("button", { name: "Add business" }));
    await waitFor(() => expect(screen.getByText("Enter the business name.")).toBeInTheDocument());
    expect(screen.getByLabelText(/Category/)).toHaveValue(cats[0].id);
    expect(screen.getByLabelText(/Status/)).toHaveValue("published");
    expect(screen.getByLabelText(/Show as a featured/)).toBeChecked();
  });

  it("shows a general error", async () => {
    render(<BusinessForm action={vi.fn().mockResolvedValue({ error: "Something went wrong. Please try again." })} categories={cats} />);
    await userEvent.click(screen.getByRole("button", { name: "Add business" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong");
  });
});

describe("Pagination", () => {
  const meta = (page: number, totalPages: number) => ({ total: 100, page, pageSize: 12, totalPages, hasNext: page < totalPages, hasPrev: page > 1 });
  it("renders nothing for a single page", () => {
    const { container } = render(<Pagination meta={meta(1, 1)} basePath="/businesses" params={{}} />);
    expect(container).toBeEmptyDOMElement();
  });
  it("keeps filters in the links and omits page=1", () => {
    render(<Pagination meta={meta(2, 3)} basePath="/businesses" params={{ q: "किराणा", category: "grocery" }} />);
    const prev = screen.getByRole("link", { name: "मागील" });
    const next = screen.getByRole("link", { name: "पुढील" });
    expect(prev.getAttribute("href")).toBe(`/businesses?q=${encodeURIComponent("किराणा")}&category=grocery`);
    expect(next.getAttribute("href")).toContain("page=3");
    expect(screen.getByText("पान 2 / 3")).toBeInTheDocument();
  });
  it("disables previous on the first page and next on the last", () => {
    const { rerender } = render(<Pagination meta={meta(1, 2)} basePath="/b" params={{}} />);
    expect(screen.queryByRole("link", { name: "मागील" })).toBeNull();
    rerender(<Pagination meta={meta(2, 2)} basePath="/b" params={{}} />);
    expect(screen.queryByRole("link", { name: "पुढील" })).toBeNull();
  });
});

describe("Notice", () => {
  it("shows known messages only and never echoes arbitrary query text", () => {
    const { container, rerender } = render(<Notice notice="created" />);
    expect(screen.getByRole("status")).toHaveTextContent("Business added.");
    rerender(<Notice notice={"<img src=x onerror=alert(1)>"} error="nope" />);
    expect(container).toBeEmptyDOMElement();
    rerender(<Notice error="conflict" />);
    expect(screen.getByRole("alert")).toBeInTheDocument();
  });
});

describe("ConfirmButton", () => {
  it("blocks the submit when the person says no, allows it when yes", async () => {
    const onSubmit = vi.fn((e: Event) => e.preventDefault());
    const { container } = render(<form onSubmit={(e) => onSubmit(e.nativeEvent)}><ConfirmButton message="Sure?">Delete</ConfirmButton></form>);
    expect(container).toBeTruthy();
    const confirm = vi.spyOn(window, "confirm");
    confirm.mockReturnValueOnce(false);
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(onSubmit).not.toHaveBeenCalled();
    confirm.mockReturnValueOnce(true);
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(confirm).toHaveBeenCalledWith("Sure?");
  });
});
