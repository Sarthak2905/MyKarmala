// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";
import type { ServiceDTO } from "@/types/service";

const { ServiceForm } = await import("@/components/admin/services/service-form");
const { ServiceNotice } = await import("@/components/admin/services/notice");

afterEach(cleanup);

const svc: ServiceDTO = {
  id: "3".repeat(24), slug: "ram", providerName: "राम इलेक्ट्रिशियन", category: "plumber", categoryLabel: "प्लंबर", description: "d", phone: "9876543210", whatsapp: "",
  address: "a", serviceAreas: ["जेऊर", "केंदूर"], gaon: "", images: [], status: "published", publishedAt: null, createdAt: "", updatedAt: "",
};

describe("ServiceForm", () => {
  it("has a label for every field and lists every service type", () => {
    render(<ServiceForm action={vi.fn()} />);
    for (const name of [/Provider name/, /Service type/, /Description/, /^Phone/, /WhatsApp/, /Address/, /Service areas/, /Status/, /Web address/]) {
      expect(screen.getByLabelText(name)).toBeInTheDocument();
    }
    expect(screen.getByRole("option", { name: "प्लंबर" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "इतर सेवा" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add service" })).toBeEnabled();
  });

  it("pre-fills when editing, with one service area per line", () => {
    render(<ServiceForm action={vi.fn()} service={svc} />);
    expect(screen.getByLabelText(/Provider name/)).toHaveValue("राम इलेक्ट्रिशियन");
    expect(screen.getByLabelText(/Service type/)).toHaveValue("plumber");
    expect(screen.getByLabelText(/Service areas/)).toHaveValue("जेऊर\nकेंदूर");
    expect(screen.getByLabelText(/Status/)).toHaveValue("published");
    expect(screen.getByRole("button", { name: "Save changes" })).toBeInTheDocument();
  });

  it("submits typed values and shows server field errors accessibly, keeping what was typed", async () => {
    const action = vi.fn().mockResolvedValue({ fieldErrors: { phone: "Add a phone or WhatsApp number before publishing." }, values: { providerName: "Ram", category: "plumber", status: "published", phone: "" } });
    render(<ServiceForm action={action} />);
    await userEvent.type(screen.getByLabelText(/Provider name/), "Ram");
    await userEvent.click(screen.getByRole("button", { name: "Add service" }));
    await waitFor(() => expect(screen.getByText(/before publishing/)).toBeInTheDocument());
    expect((action.mock.calls[0][1] as FormData).get("providerName")).toBe("Ram");
    expect(screen.getByLabelText(/^Phone/)).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText(/Provider name/)).toHaveValue("Ram");
    expect(screen.getByLabelText(/Status/)).toHaveValue("published");
  });

  it("shows a general error", async () => {
    render(<ServiceForm action={vi.fn().mockResolvedValue({ error: "Something went wrong. Please try again." })} />);
    await userEvent.click(screen.getByRole("button", { name: "Add service" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong");
  });
});

describe("ServiceNotice", () => {
  it("shows known messages only and never echoes arbitrary query text", () => {
    const { container, rerender } = render(<ServiceNotice notice="created" />);
    expect(screen.getByRole("status")).toHaveTextContent("Service added.");
    rerender(<ServiceNotice notice={"<img src=x onerror=alert(1)>"} error="nope" />);
    expect(container).toBeEmptyDOMElement();
    rerender(<ServiceNotice error="conflict" />);
    expect(screen.getByRole("alert")).toBeInTheDocument();
  });
});
