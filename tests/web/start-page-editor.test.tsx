// @vitest-environment jsdom
import { client } from "./client-setup";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { notFound } from "next/navigation";
import type { StartPageSettings } from "@schornio/aibox-package-database/config/startPage";
import { SidebarProvider } from "@schornio/aibox-package-ui/components/sidebar";
import { StartPageEditor } from "../../apps/web/app/(settings)/_components/StartPageEditor";
import PersonalPage from "../../apps/web/app/(settings)/me/start-page/page";
import SystemPage from "../../apps/web/app/(settings)/settings/start-page/page";

const mocks = vi.hoisted(() => ({ settings: vi.fn(), claims: vi.fn() }));
vi.mock("../../apps/web/app/_models/getStartPageSettings", () => ({
  getStartPageSettings: mocks.settings,
}));
vi.mock("../../apps/web/app/_models/getWorkspaceClaims", () => ({
  getWorkspaceClaims: mocks.claims,
}));
vi.mock(
  "../../apps/web/app/(settings)/me/start-page/_actions/savePersonalStartPage",
  () => ({
    savePersonalStartPage: vi.fn(),
  }),
);
vi.mock(
  "../../apps/web/app/(settings)/settings/start-page/_actions/saveSystemStartPage",
  () => ({
    saveSystemStartPage: vi.fn(),
  }),
);

const settings: StartPageSettings = {
  system: { agentId: "one", allowUserOverride: true },
  personal: { mode: "system", agentId: null },
  agents: [
    { id: "one", name: "Assistant", workspaceName: "Support" },
    { id: "dashboard", name: "Assistant", workspaceName: "Office" },
  ],
};

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  vi.clearAllMocks();
  mocks.settings.mockResolvedValue(settings);
  mocks.claims.mockResolvedValue({ isAdmin: true });
  client.pending = false;
  client.actionErrored = false;
});
afterEach(cleanup);

function saveButton() {
  return screen.getByRole<HTMLButtonElement>("button", { name: "labelSave" });
}

it("rejects non-admin users before loading the system settings", async () => {
  mocks.claims.mockResolvedValue({ isAdmin: false });
  vi.mocked(notFound).mockImplementation(() => {
    throw new Error("NOT_FOUND");
  });
  await expect(SystemPage()).rejects.toThrow("NOT_FOUND");
  expect(mocks.settings).not.toHaveBeenCalled();
});

it("searches by workspace and saves the selected ID even when it matches a mode name", async () => {
  render(<SidebarProvider>{await PersonalPage()}</SidebarProvider>);
  expect(saveButton().disabled).toBe(true);
  expect(
    screen.getByText("labelSystemChoice · Assistant · Support"),
  ).toBeTruthy();
  await userEvent.click(screen.getByLabelText("labelPersonalChoice"));
  expect(
    await screen.findByRole("option", { name: "Assistant · Support" }),
  ).toBeTruthy();
  await userEvent.type(await screen.findByLabelText("labelSearch"), "Office");
  expect(
    screen.queryByRole("option", { name: "Assistant · Support" }),
  ).toBeNull();
  await userEvent.click(
    await screen.findByRole("option", { name: "Assistant · Office" }),
  );
  await userEvent.click(saveButton());
  expect(client.execute).toHaveBeenCalledExactlyOnceWith({
    mode: "agent",
    agentId: "dashboard",
  });
});

it("offers the system default and dashboard when no agents are available", async () => {
  mocks.settings.mockResolvedValue({
    ...settings,
    system: { agentId: null, allowUserOverride: true },
    agents: [],
  });
  render(<SidebarProvider>{await PersonalPage()}</SidebarProvider>);
  expect(screen.getByText("descriptionNoAgents")).toBeTruthy();
  await userEvent.click(screen.getByLabelText("labelPersonalChoice"));
  expect(
    (await screen.findAllByRole("option")).map((option) => option.textContent),
  ).toEqual(["labelSystemChoice · labelDashboard", "labelDashboard"]);
});

it.each([
  ["labelDashboard", "dashboard"],
  ["labelSystemChoice · Assistant · Support", "system"],
])("replaces a deleted personal agent with %s", async (label, mode) => {
  mocks.settings.mockResolvedValue({
    ...settings,
    personal: { mode: "agent", agentId: "deleted" },
  });
  render(<SidebarProvider>{await PersonalPage()}</SidebarProvider>);
  expect(screen.getByRole("alert").textContent).toBe("descriptionUnavailable");
  expect(saveButton().disabled).toBe(true);
  await userEvent.click(screen.getByLabelText("labelPersonalChoice"));
  await userEvent.click(await screen.findByRole("option", { name: label }));
  await userEvent.click(saveButton());
  expect(client.execute).toHaveBeenCalledExactlyOnceWith({
    mode,
    agentId: null,
  });
});

it("shows only the effective system choice when personal settings are locked", async () => {
  mocks.settings.mockResolvedValue({
    ...settings,
    personal: { mode: "dashboard", agentId: null },
    system: { agentId: "one", allowUserOverride: false },
  });
  render(<SidebarProvider>{await PersonalPage()}</SidebarProvider>);
  expect(screen.getByRole("status").textContent).toContain(
    "Assistant · Support",
  );
  expect(screen.queryByText("labelSave")).toBeNull();
  expect(screen.queryByLabelText("labelPersonalChoice")).toBeNull();
});

it("resets unsaved changes and saves the system choice and policy together", async () => {
  render(<SidebarProvider>{await SystemPage()}</SidebarProvider>);
  const toggle = screen.getByRole("switch");
  await userEvent.click(toggle);
  expect(saveButton().disabled).toBe(false);
  await userEvent.click(screen.getByRole("button", { name: "labelReset" }));
  expect(saveButton().disabled).toBe(true);
  await userEvent.click(toggle);
  await userEvent.click(screen.getByLabelText("labelSystemChoice"));
  expect(
    screen.queryByRole("option", { name: /labelSystemChoice/ }),
  ).toBeNull();
  await userEvent.click(
    await screen.findByRole("option", { name: "labelDashboard" }),
  );
  await userEvent.click(saveButton());
  expect(client.execute).toHaveBeenCalledExactlyOnceWith({
    agentId: null,
    allowUserOverride: false,
  });
});

it("retains a draft on failure and disables duplicate submissions while pending", async () => {
  function editor() {
    return (
      <SidebarProvider>
        <StartPageEditor {...settings} scope="system" />
      </SidebarProvider>
    );
  }
  const view = render(editor());
  await userEvent.click(screen.getByRole("switch"));
  client.pending = true;
  view.rerender(editor());
  await userEvent.click(saveButton());
  expect(client.execute).not.toHaveBeenCalled();
  client.pending = false;
  client.actionErrored = true;
  view.rerender(editor());
  expect(screen.getByRole("alert").textContent).toBe("errorSave");
  await userEvent.click(saveButton());
  expect(client.execute).toHaveBeenCalledExactlyOnceWith({
    agentId: "one",
    allowUserOverride: false,
  });
});
