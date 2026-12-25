import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, waitFor, within } from "storybook/test";
import { StorageVersionDiff } from "../../app/_components/StorageVersionDiff";
import { VERSION_DIFF_LAYOUT_KEY } from "../../app/_components/useFileViewPreferences";
import {
  dashboardComparison,
  dashboardVersions,
  historyStorage,
} from "./storageHistoryFixtures";

const meta = {
  tags: ["async-component"],
  title: "Web/StorageVersionDiff",
  component: StorageVersionDiff,
  beforeEach: () => {
    const resetLayout = () =>
      window.localStorage.removeItem(VERSION_DIFF_LAYOUT_KEY);
    resetLayout();
    return resetLayout;
  },
  args: {
    storage: historyStorage,
    entries: dashboardVersions,
    initialFrom: dashboardVersions[1]!,
    initialTo: dashboardVersions[0]!,
    dirty: false,
    onBack: fn(),
    onReload: fn(),
  },
  decorators: [
    (Story, context) => (
      <div
        className={
          context.parameters.narrow
            ? "mx-auto h-[670px] w-[390px] max-w-full"
            : "h-[640px]"
        }
      >
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof StorageVersionDiff>;
export default meta;
type Story = StoryObj<typeof meta>;

const loaded: Story["play"] = async ({ canvasElement }) => {
  await waitFor(
    () => {
      expect(
        within(canvasElement).getByRole("button", {
          name: /Nächste Änderung|Next change/,
        }),
      ).toBeVisible();
      expect(canvasElement.querySelector(".line-insert")).toBeVisible();
    },
    { timeout: 10000 },
  );
};
const parameters = { serviceFixtures: { actionResult: dashboardComparison } };
export const Default: Story = { parameters, play: loaded };
export const Inline: Story = {
  parameters,
  play: async (context) => {
    await loaded(context);
    const canvas = within(context.canvasElement);
    await context.userEvent.click(
      canvas.getByRole("button", { name: /Untereinander|Inline/ }),
    );
    await expect(
      canvas.getByRole("button", { name: /Nebeneinander|Side by side/ }),
    ).toBeVisible();
    await expect(window.localStorage.getItem(VERSION_DIFF_LAYOUT_KEY)).toBe(
      "inline",
    );
  },
};
export const Narrow: Story = {
  parameters: { ...parameters, narrow: true },
  play: async (context) => {
    await loaded(context);
    await expect(
      context.canvasElement.querySelector(".monaco-diff-editor"),
    ).not.toHaveClass("side-by-side");
    await expect(
      window.localStorage.getItem(VERSION_DIFF_LAYOUT_KEY),
    ).toBeNull();
  },
};
export const Identical: Story = {
  parameters: {
    serviceFixtures: {
      actionResult: { kind: "markdown", before: "Inhalt", after: "Inhalt" },
    },
  },
  play: async ({ canvasElement }) => {
    await expect(
      await within(canvasElement).findByText(/identisch|identical/),
    ).toBeVisible();
  },
};
export const Stale: Story = {
  parameters: { serviceFixtures: { actionResult: { kind: "stale" } } },
  play: async ({ canvasElement }) => {
    await expect(
      await within(canvasElement).findByRole("button", {
        name: /Versionsverlauf neu laden|Reload version history/,
      }),
    ).toBeVisible();
  },
};
