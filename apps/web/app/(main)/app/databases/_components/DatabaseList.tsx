"use client";
import { CirclePlus, Database, Search, SlidersHorizontal } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuPortal,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@schornio/aibox-package-ui/components/dropdown-menu";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@schornio/aibox-package-ui/components/empty";
import {
  HeaderMain,
  HeaderMainAsideContent,
  HeaderMainContent,
} from "@schornio/aibox-package-ui/components/header-main";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@schornio/aibox-package-ui/components/input-group";
import {
  NO_GROUP_KEY,
  toKey,
  useGroupSortView,
} from "@/lib/groupSortView/hook";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@schornio/aibox-package-ui/components/table";
import { AvatarApp } from "@schornio/aibox-package-ui/components/avatar-app";
import { Button } from "@schornio/aibox-package-ui/components/button";
import { ButtonAction } from "@schornio/aibox-package-ui/components/button-action";
import { CardAppGrid } from "@schornio/aibox-package-ui/components/card-app";
import { ContainerMain } from "@schornio/aibox-package-ui/components/container-main";
import { ContainerStyled } from "@schornio/aibox-package-ui/components/container-styled";
import { ContainerTable } from "@schornio/aibox-package-ui/components/container-table";
import { DatabaseCard } from "./DatabaseCard";
import { DatabaseIconGroupActions } from "./DatabaseIconGroupActions";
import type { DatabaseSummary } from "@schornio/aibox-package-database/database/_types";
import { Fragment } from "react";
import Link from "next/link";
import type { Preferences } from "@/lib/groupSortView/types";
import type { SettingFavorites } from "../../../../_models/currentUserConfigFavorites";
import type { WorkspaceClaim } from "../../../../_models/getWorkspaceClaims";
import { hasPermission } from "@/lib/hasPermission";
import { useFilter } from "@/lib/useFilter";
import { useT } from "next-i18next/client";

function DatabaseListOptions({
  state,
  canCreate,
}: {
  state: ReturnType<
    typeof useGroupSortView<DatabaseSummary, string, string, string>
  >;
  canCreate: boolean;
}) {
  const { t } = useT("database");
  const choices = [
    {
      items: [
        ["name:asc", t("labelNameAsc")],
        ["name:desc", t("labelNameDesc")],
      ],
      label: t("labelSort"),
      set: state.setSort,
      value: state.sort,
    },
    {
      items: [
        ["no-group", t("labelNoGroup")],
        ["favorite", t("labelFavorites")],
        ["first-letter", t("labelFirstLetter")],
        ["workspace", t("labelWorkspace")],
      ],
      label: t("labelGroup"),
      set: state.setGroup,
      value: state.group ?? "no-group",
    },
    {
      items: [
        ["cards", t("labelCards")],
        ["table", t("labelTable")],
      ],
      label: t("labelView"),
      set: state.setView,
      value: state.view,
    },
  ];
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="ghost" />}>
        <SlidersHorizontal />
        <span className="sr-only sm:not-sr-only">{t("labelOptions")}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuGroup>
          <DropdownMenuLabel>{t("labelView")}</DropdownMenuLabel>
          {choices.map(({ label, value, set, items }) => (
            <DropdownMenuSub key={label}>
              <DropdownMenuSubTrigger>{label}</DropdownMenuSubTrigger>
              <DropdownMenuPortal>
                <DropdownMenuSubContent>
                  <DropdownMenuRadioGroup
                    value={value ?? ""}
                    onValueChange={(choice) => set(String(choice))}
                  >
                    {items.map(([id, text]) => (
                      <DropdownMenuRadioItem key={id} value={id}>
                        {text}
                      </DropdownMenuRadioItem>
                    ))}
                  </DropdownMenuRadioGroup>
                </DropdownMenuSubContent>
              </DropdownMenuPortal>
            </DropdownMenuSub>
          ))}
          {!state.isUserPreferences && (
            <div className="flex flex-col gap-1 py-1">
              <ButtonAction
                size="xs"
                isPending={state.savePreferencesIsPending}
                hasErrored={state.savePreferencesHasErrored}
                hasSucceeded={state.savePreferencesHasSucceeded}
                onClick={state.savePreferences}
              >
                {t("labelSaveView")}
              </ButtonAction>
              <Button
                size="xs"
                variant="outline"
                onClick={state.resetPreferences}
              >
                {t("labelReset")}
              </Button>
            </div>
          )}
        </DropdownMenuGroup>
        {canCreate && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem render={<Link href="/app/databases/new" />}>
                <CirclePlus />
                {t("labelNew")}
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function DatabaseList({
  databases,
  favorites,
  workspaces,
  preferences,
}: {
  databases: DatabaseSummary[];
  favorites: SettingFavorites;
  workspaces: WorkspaceClaim[];
  preferences?: Preferences;
}) {
  const { t } = useT("database");
  const workspaceMap = new Map(
    workspaces.map((workspace) => [workspace.id, workspace]),
  );
  const canCreate = workspaces.some(({ claim }) =>
    hasPermission({ claim, permission: "workspace-admin" }),
  );
  const favoriteIds = new Set(
    favorites.favorites
      .filter((item) => item.type === "database")
      .map((item) => item.id),
  );
  const { filter, setFilter, filteredData } = useFilter(databases, {
    keys: ["name", "description"],
  });
  const state = useGroupSortView<DatabaseSummary, string, string, string>(
    "/app/databases",
    filteredData,
    {
      group: (key, item) => {
        if (key === "favorite")
          return favoriteIds.has(item.id) ? "favorite" : NO_GROUP_KEY;
        if (key === "workspace") return item.workspaceId;
        if (key === "first-letter")
          return item.name.trim().toLocaleUpperCase().charAt(0);
        return NO_GROUP_KEY;
      },
      groupSort: (key, a, b) =>
        key === "workspace"
          ? (workspaceMap.get(a)?.name ?? a).localeCompare(
              workspaceMap.get(b)?.name ?? b,
            )
          : a.localeCompare(b),
      sort: (_, a, b) => a.name.localeCompare(b.name),
    },
    preferences,
    { sort: "name:asc", view: "cards" },
  );
  const groups = state.itemGroups.map(([key, items]) => ({
    items,
    key: toKey(key),
    label:
      state.group === "favorite"
        ? t(key === NO_GROUP_KEY ? "labelOther" : "labelFavorites")
        : state.group === "workspace"
          ? workspaceMap.get(String(key))?.name
          : state.group === "first-letter"
            ? String(key)
            : undefined,
  }));
  return (
    <>
      <HeaderMain>
        <HeaderMainContent>
          <Database />
          {t("labelTitle")}
        </HeaderMainContent>
        <HeaderMainAsideContent>
          <DatabaseListOptions state={state} canCreate={canCreate} />
        </HeaderMainAsideContent>
      </HeaderMain>
      {databases.length > 0 && (
        <ContainerMain className="flex justify-center">
          <InputGroup className="max-w-sm">
            <InputGroupInput
              value={filter}
              onChange={(e) => setFilter(e.currentTarget.value)}
              placeholder={t("labelSearch")}
              aria-label={t("labelSearch")}
            />
            <InputGroupAddon>
              <Search />
            </InputGroupAddon>
          </InputGroup>
        </ContainerMain>
      )}
      {!groups.length ? (
        <ContainerMain>
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Database />
              </EmptyMedia>
              <EmptyTitle>
                {t(databases.length ? "labelNoResults" : "labelEmpty")}
              </EmptyTitle>
              <EmptyDescription>
                {t(
                  databases.length
                    ? "descriptionNoResults"
                    : canCreate
                      ? "descriptionEmpty"
                      : "descriptionNoAccess",
                )}
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        </ContainerMain>
      ) : state.view === "table" ? (
        <ContainerMain>
          <ContainerTable>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("labelName")}</TableHead>
                  <TableHead>{t("labelWorkspace")}</TableHead>
                  <TableHead className="text-right">
                    {t("labelActions")}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {groups.map(({ key, items, label }) => (
                  <Fragment key={key}>
                    {label && (
                      <TableRow>
                        <TableCell className="bg-muted font-medium" colSpan={3}>
                          {label}
                        </TableCell>
                      </TableRow>
                    )}
                    {items.map((database) => (
                      <TableRow key={database.id}>
                        <TableCell>
                          <Link
                            href={`/app/databases/${database.id}`}
                            className="flex items-center gap-1"
                          >
                            <AvatarApp
                              icon={database.icon}
                              fallback={database.name}
                            />
                            <ContainerStyled
                              appColor={database.color}
                              className="size-4 rounded-full"
                            />
                            {database.name}
                          </Link>
                        </TableCell>
                        <TableCell>
                          {workspaceMap.get(database.workspaceId)?.name}
                        </TableCell>
                        <TableCell>
                          <div className="flex justify-end">
                            <DatabaseIconGroupActions
                              database={database}
                              workspace={workspaceMap.get(database.workspaceId)}
                              favorites={favorites}
                            />
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </Fragment>
                ))}
              </TableBody>
            </Table>
          </ContainerTable>
        </ContainerMain>
      ) : (
        <CardAppGrid className="px-3">
          {groups.map(({ key, items, label }) => (
            <Fragment key={key}>
              {label && (
                <div className="col-span-full text-lg font-bold">{label}</div>
              )}
              {items.map((database) => (
                <DatabaseCard
                  database={database}
                  key={database.id}
                  workspace={workspaceMap.get(database.workspaceId)}
                  favorites={favorites}
                />
              ))}
            </Fragment>
          ))}
        </CardAppGrid>
      )}
      {canCreate && (
        <ContainerMain className="mt-10 flex justify-center">
          <Button
            nativeButton={false}
            render={<Link href="/app/databases/new" />}
          >
            <CirclePlus />
            {t("labelNew")}
          </Button>
        </ContainerMain>
      )}
    </>
  );
}
