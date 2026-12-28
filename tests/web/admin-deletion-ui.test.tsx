// @vitest-environment jsdom
import { client } from "./client-setup";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { DeleteUser } from "../../apps/web/app/(settings)/settings/user/_components/DeleteUser";
import { DeleteWorkspace } from "../../apps/web/app/(settings)/settings/workspace/_components/DeleteWorkspace";

vi.mock(
  "../../apps/web/app/(settings)/settings/user/_actions/deleteUser",
  () => ({
    deleteUser: vi.fn(),
  }),
);
vi.mock(
  "../../apps/web/app/(settings)/settings/workspace/_actions/deleteWorkspace",
  () => ({
    deleteWorkspace: vi.fn(),
  }),
);

afterEach(cleanup);
beforeEach(() => {
  client.execute.mockReset();
  client.reset.mockReset();
  client.pending = false;
  client.actionErrored = false;
});

it.each([
  {
    target: "workspace",
    control: () => <DeleteWorkspace workspaceId="workspace" name="Project A" />,
    input: { workspaceId: "workspace" },
  },
  {
    target: "user",
    control: () => (
      <DeleteUser userId="user" name="alex@example.test" isSSO={false} />
    ),
    input: { userId: "user" },
  },
])(
  "asks before deleting a $target, prevents duplicate submissions and allows retry",
  ({ control, input }) => {
    const view = render(control());
    const open = () =>
      fireEvent.click(screen.getByRole("button", { name: "labelDelete" }));
    const button = (name: string) =>
      within(screen.getByRole("alertdialog")).getByRole("button", { name });
    open();
    expect(screen.getByText("descriptionDelete")).toBeTruthy();
    fireEvent.click(button("labelCancel"));
    expect(client.execute).not.toHaveBeenCalled();

    open();
    expect(client.reset).toHaveBeenCalledTimes(2);
    fireEvent.click(button("labelDelete"));
    expect(client.execute).toHaveBeenCalledExactlyOnceWith(input);
    client.pending = true;
    view.rerender(control());
    fireEvent.click(button("labelDelete"));
    fireEvent.click(button("labelCancel"));
    expect(client.execute).toHaveBeenCalledOnce();
    expect(screen.getByRole("alertdialog")).toBeTruthy();

    client.pending = false;
    client.actionErrored = true;
    view.rerender(control());
    expect(screen.getByRole("alert").textContent).toBe("errorDelete");
    fireEvent.click(button("labelDelete"));
    expect(client.execute).toHaveBeenCalledTimes(2);
  },
);

it("warns that SSO can create an account again", () => {
  render(<DeleteUser userId="sso" name="alex@example.test" isSSO />);
  fireEvent.click(screen.getByRole("button", { name: "labelDelete" }));
  expect(screen.getByRole("alertdialog").textContent).toContain(
    "descriptionSSO",
  );
});
