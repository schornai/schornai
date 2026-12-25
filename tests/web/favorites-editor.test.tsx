// @vitest-environment jsdom
import { client } from "./client-setup";
import { act, cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { favoriteKey } from "@schornio/aibox-package-database/config/favoritesSchema";
import { FavoritesEditor } from "../../apps/web/app/(settings)/me/favorites/_components/FavoritesEditor";

vi.mock("../../apps/web/app/(main)/_actions/updateFavorite", () => ({
  updateFavorite: vi.fn(),
}));
afterEach(cleanup);

it("reorders and removes file, folder and repository favorites independently", async () => {
  const root = { id: "team", type: "documentRepository" } as const;
  const sales = { ...root, folderPath: "Sales/Offers" };
  const purchasing = { ...root, folderPath: "Purchasing/Offers" };
  const priceList = { ...root, filePath: "Sales/Offers/Prices.pdf" };
  const report = {
    ...root,
    filePath: "Reports/index.html",
    fileTitle: "Sales overview",
  };
  render(
    <FavoritesEditor
      config={{
        version: "favorites-v2",
        showInSidebar: false,
        favorites: [root, sales, purchasing, priceList, report],
      }}
      appearances={{ "documentRepository:team": { name: "Team" } }}
    />,
  );
  act(() =>
    client.onDragEnd({
      canceled: false,
      operation: {
        source: { id: favoriteKey(priceList) },
        target: { id: favoriteKey(root) },
        canceled: false,
      },
    }),
  );
  await userEvent.click(
    screen.getAllByRole("button", { name: "labelRemoveNamed" })[2]!,
  );
  expect(screen.getByText("Prices.pdf")).toBeTruthy();
  expect(screen.getByText("Team / Sales / Offers")).toBeTruthy();
  await userEvent.click(screen.getByRole("button", { name: "labelSave" }));
  expect(client.execute).toHaveBeenCalledExactlyOnceWith({
    version: "favorites-v2",
    showInSidebar: false,
    favorites: [priceList, root, purchasing, report],
  });
});

it("shows the HTML page title when available and keeps the original path in the tooltip", () => {
  const root = { id: "team", type: "documentRepository" } as const;
  render(
    <FavoritesEditor
      config={{
        version: "favorites-v2",
        showInSidebar: true,
        favorites: [
          {
            ...root,
            filePath: "Reports/index.html",
            fileTitle: "Sales overview",
          },
          { ...root, filePath: "Archive/index.html" },
        ],
      }}
      appearances={{ "documentRepository:team": { name: "Team" } }}
    />,
  );
  const report = within(
    screen.getByTitle("Sales overview (Team / Reports / index.html)"),
  );
  expect(report.getByText("Sales overview")).toBeTruthy();
  expect(report.getByText("Team / Reports")).toBeTruthy();
  expect(report.queryByText("index.html")).toBeNull();
  const archive = within(screen.getByTitle("Team / Archive / index.html"));
  expect(archive.getByText("index.html")).toBeTruthy();
});
