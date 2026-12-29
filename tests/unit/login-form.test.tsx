// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";

const loginAction = vi.fn();
vi.mock("@/actions/auth", () => ({ loginAction: (...args: unknown[]) => loginAction(...args) }));

const { LoginForm } = await import("@/app/(admin)/admin/login/login-form");

afterEach(() => {
  cleanup();
  loginAction.mockReset();
});

describe("LoginForm", () => {
  it("renders labelled email and password fields with the right autocomplete hints", () => {
    render(<LoginForm />);
    expect(screen.getByLabelText("Email")).toHaveAttribute("type", "email");
    expect(screen.getByLabelText("Email")).toHaveAttribute("autocomplete", "username");
    expect(screen.getByLabelText("Password")).toHaveAttribute("type", "password");
    expect(screen.getByLabelText("Password")).toHaveAttribute("autocomplete", "current-password");
    expect(screen.getByRole("button", { name: "Sign in" })).toBeEnabled();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("submits the typed values to the action", async () => {
    loginAction.mockResolvedValue(undefined);
    render(<LoginForm />);
    await userEvent.type(screen.getByLabelText("Email"), "admin@example.com");
    await userEvent.type(screen.getByLabelText("Password"), "hunter2-hunter2");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    await waitFor(() => expect(loginAction).toHaveBeenCalledTimes(1));
    const formData = loginAction.mock.calls[0][1] as FormData;
    expect(formData.get("email")).toBe("admin@example.com");
    expect(formData.get("password")).toBe("hunter2-hunter2");
  });

  it("shows the error returned by the server in an alert", async () => {
    loginAction.mockResolvedValue({ error: "Invalid email or password." });
    render(<LoginForm />);
    await userEvent.type(screen.getByLabelText("Email"), "a@b.co");
    await userEvent.type(screen.getByLabelText("Password"), "x");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid email or password.");
  });

  it("disables the button and shows a loading label while signing in", async () => {
    let finish!: () => void;
    loginAction.mockImplementation(() => new Promise<void>((resolve) => (finish = resolve)));
    render(<LoginForm />);
    await userEvent.type(screen.getByLabelText("Email"), "a@b.co");
    await userEvent.type(screen.getByLabelText("Password"), "x");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    const busy = await screen.findByRole("button", { name: "Signing in…" });
    expect(busy).toBeDisabled();
    finish();
    await waitFor(() => expect(screen.getByRole("button", { name: "Sign in" })).toBeEnabled());
  });
});
