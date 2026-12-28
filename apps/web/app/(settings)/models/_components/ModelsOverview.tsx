"use client";
import {
  Alert,
  AlertDescription,
} from "@schornio/aibox-package-ui/components/alert";
import {
  Brain,
  CirclePlus,
  Cloud,
  RefreshCw,
  Search,
  SlidersHorizontal,
  TriangleAlert,
} from "lucide-react";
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
import { type ModelSummary, modelProvider, modelType } from "../modelSummary";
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
import { AddExternalModel } from "./AddExternalModel";
import { Badge } from "@schornio/aibox-package-ui/components/badge";
import { Button } from "@schornio/aibox-package-ui/components/button";
import { ButtonAction } from "@schornio/aibox-package-ui/components/button-action";
import { CardAppGrid } from "@schornio/aibox-package-ui/components/card-app";
import { ContainerMain } from "@schornio/aibox-package-ui/components/container-main";
import { ContainerTable } from "@schornio/aibox-package-ui/components/container-table";
import { Fragment } from "react";
import Link from "next/link";
import { ModelCard } from "./ModelCard";
import { ModelContextSize } from "../../../_components/ModelContextSize";
import type { Preferences } from "@/lib/groupSortView/types";
import type { getLocalModelStatus } from "@schornio/aibox-package-database/aiModel/getLocalModelStatus";
import { isExternalModelType } from "@schornio/aibox-package-database/aiModel/_schema";
import { refreshOllamaModels } from "../_actions/refreshOllamaModels";
import { useAction } from "next-safe-action/hooks";
import { useDecayActionState } from "@schornio/aibox-package-ui/hooks/use-decay-action-state";
import { useFilter } from "@/lib/useFilter";
import { useT } from "next-i18next/client";

export function ModelsOverview({
  models,
  ollama,
  readOnly,
  userPreferences,
}: {
  models: ModelSummary[];
  ollama?: Awaited<ReturnType<typeof getLocalModelStatus>>;
  readOnly?: boolean;
  userPreferences?: Preferences;
}) {
  const { t } = useT("settings", { keyPrefix: "models" });
  const { t: optionsT } = useT("agent", {
    keyPrefix: "_components.AgentListOptionsDropdown",
  });
  const { actionUtils, hasSucceeded } = useDecayActionState();
  const refresh = useAction(refreshOllamaModels, actionUtils);
  const canRefresh = !readOnly && ollama?.enabled;
  const { filter, setFilter, filteredData } = useFilter(models, {
    keys: [
      "name",
      "description",
      "identifier",
      "modelId",
      { getFn: (model) => modelProvider(model) ?? "", name: "provider" },
    ],
  });
  const origin = (model: ModelSummary) =>
    isExternalModelType(model.type) ? "external" : "internal";
  const typeLabel = (model: ModelSummary) => t(`types.${modelType(model)}`);
  const originLabel = (model: ModelSummary) =>
    t(
      origin(model) === "external"
        ? "labelExternalOrigin"
        : "labelInternalOrigin",
    );
  const list = useGroupSortView<
    ModelSummary,
    "type" | "origin" | "provider" | "first-letter" | "no-group",
    "name",
    "cards" | "table"
  >(
    "/models",
    filteredData,
    {
      group: (group, model) =>
        group === "type"
          ? modelType(model)
          : group === "origin"
            ? origin(model)
            : group === "provider"
              ? (modelProvider(model) ?? NO_GROUP_KEY)
              : group === "first-letter"
                ? model.name.trim().charAt(0).toUpperCase()
                : NO_GROUP_KEY,
      groupSort: (_group, a, b) => a.localeCompare(b),
      sort: (_sort, a, b) => a.name.localeCompare(b.name),
    },
    userPreferences,
    { group: "no-group", sort: "name:asc", view: "cards" },
  );
  const groupLabel = (key: string | symbol) =>
    list.group === "type"
      ? t(`types.${String(key)}`)
      : list.group === "origin"
        ? t(key === "external" ? "labelExternalOrigin" : "labelInternalOrigin")
        : String(key);
  const controls = [
    {
      change: list.setSort,
      items: [
        ["name:asc", optionsT("labelNameAsc")],
        ["name:desc", optionsT("labelNameDesc")],
      ],
      label: optionsT("labelSort"),
      value: list.sort,
    },
    {
      change: list.setGroup,
      items: [
        ["no-group", optionsT("labelNoGroup")],
        ["type", t("labelType")],
        ["origin", t("labelOrigin")],
        ["provider", t("labelProvider")],
        ["first-letter", optionsT("labelFirstLetter")],
      ],
      label: optionsT("labelGroup"),
      value: list.group,
    },
    {
      change: list.setView,
      items: [
        ["cards", optionsT("labelCards")],
        ["table", optionsT("labelTable")],
      ],
      label: optionsT("labelView"),
      value: list.view,
    },
  ];
  return (
    <>
      <HeaderMain>
        <HeaderMainContent>
          <Brain />
          {t("labelTitle")}
        </HeaderMainContent>
        <HeaderMainAsideContent>
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="ghost" />}>
              <SlidersHorizontal />
              <span className="sr-only sm:not-sr-only">
                {optionsT("labelOptions")}
              </span>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuGroup>
                <DropdownMenuLabel>{optionsT("labelView")}</DropdownMenuLabel>
                {controls.map((control) => (
                  <DropdownMenuSub key={control.label}>
                    <DropdownMenuSubTrigger>
                      {control.label}
                    </DropdownMenuSubTrigger>
                    <DropdownMenuPortal>
                      <DropdownMenuSubContent>
                        <DropdownMenuRadioGroup
                          value={control.value ?? ""}
                          onValueChange={(value) =>
                            control.change(String(value))
                          }
                        >
                          {control.items.map(([value, label]) => (
                            <DropdownMenuRadioItem key={value} value={value}>
                              {label}
                            </DropdownMenuRadioItem>
                          ))}
                        </DropdownMenuRadioGroup>
                      </DropdownMenuSubContent>
                    </DropdownMenuPortal>
                  </DropdownMenuSub>
                ))}
                {!list.isUserPreferences && (
                  <div className="flex flex-col gap-1 py-1">
                    <ButtonAction
                      size="xs"
                      onClick={list.savePreferences}
                      hasErrored={list.savePreferencesHasErrored}
                      hasSucceeded={list.savePreferencesHasSucceeded}
                      isPending={list.savePreferencesIsPending}
                    >
                      {optionsT("labelSaveView")}
                    </ButtonAction>
                    <Button
                      size="xs"
                      variant="outline"
                      onClick={list.resetPreferences}
                    >
                      {optionsT("labelReset")}
                    </Button>
                  </div>
                )}
              </DropdownMenuGroup>
              {!readOnly && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuGroup>
                    <DropdownMenuItem render={<Link href="/models/new" />}>
                      <CirclePlus /> {t("labelAdd")}
                    </DropdownMenuItem>
                  </DropdownMenuGroup>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </HeaderMainAsideContent>
      </HeaderMain>
      {canRefresh &&
        (refresh.hasErrored || ollama.offline || ollama.warning) && (
          <ContainerMain>
            <Alert variant={refresh.hasErrored ? "destructive" : "default"}>
              <TriangleAlert />
              <AlertDescription>
                {refresh.hasErrored
                  ? t("errorRefreshOllama")
                  : ollama.offline
                    ? t("descriptionOllamaOffline")
                    : ollama.warning?.kind === "older"
                      ? t("descriptionOllamaOlder", {
                          bundled: ollama.warning.bundled,
                          current: ollama.warning.current,
                        })
                      : t("descriptionOllamaUnknown", {
                          bundled: ollama.warning?.bundled,
                        })}
              </AlertDescription>
            </Alert>
          </ContainerMain>
        )}
      <ContainerMain className="flex flex-wrap justify-center gap-2">
        <InputGroup className="max-w-sm">
          <InputGroupInput
            aria-label={t("labelSearch")}
            placeholder={t("labelSearch")}
            value={filter}
            onChange={(event) => setFilter(event.currentTarget.value)}
          />
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
        </InputGroup>
        {canRefresh && (
          <ButtonAction
            variant="outline"
            isPending={refresh.isPending}
            hasErrored={refresh.hasErrored}
            hasSucceeded={
              hasSucceeded && !refresh.isPending && !refresh.hasErrored
            }
            onClick={() => refresh.execute({})}
          >
            <RefreshCw data-icon="inline-start" />
            {t("labelRefreshOllama")}
          </ButtonAction>
        )}
      </ContainerMain>
      {list.itemGroups.length === 0 ? (
        <ContainerMain>
          <Empty>
            <EmptyHeader>
              <EmptyTitle>
                {t(
                  models.length
                    ? "labelNoModels"
                    : "descriptionNoRegisteredModels",
                )}
              </EmptyTitle>
              {(models.length > 0 || !readOnly) && (
                <EmptyDescription>
                  {t(
                    models.length
                      ? "descriptionNoResults"
                      : canRefresh
                        ? "descriptionNoOllamaModels"
                        : "descriptionNoModels",
                  )}
                </EmptyDescription>
              )}
            </EmptyHeader>
          </Empty>
        </ContainerMain>
      ) : list.view === "table" ? (
        <ContainerMain>
          <ContainerTable>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("fields.name")}</TableHead>
                  <TableHead>{t("labelType")}</TableHead>
                  <TableHead>{t("labelOrigin")}</TableHead>
                  <TableHead>{t("labelProvider")}</TableHead>
                  <TableHead>{t("labelIdentifier")}</TableHead>
                  <TableHead>{t("labelAvailability")}</TableHead>
                  <TableHead>{t("labelContextSize")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.itemGroups.map(([key, items]) => (
                  <Fragment key={toKey(key)}>
                    {key !== NO_GROUP_KEY && (
                      <TableRow>
                        <TableCell colSpan={7} className="bg-muted font-medium">
                          {groupLabel(key)}
                        </TableCell>
                      </TableRow>
                    )}
                    {items.map((model) => (
                      <TableRow key={model.id}>
                        <TableCell>
                          <Link
                            className="flex items-center gap-2"
                            href={`/models/${encodeURIComponent(model.id)}`}
                          >
                            <Brain className="size-4 shrink-0" />
                            {model.name}
                          </Link>
                        </TableCell>
                        <TableCell>{typeLabel(model)}</TableCell>
                        <TableCell>{originLabel(model)}</TableCell>
                        <TableCell>{modelProvider(model) ?? "—"}</TableCell>
                        <TableCell>
                          {model.modelId || model.identifier}
                        </TableCell>
                        <TableCell>
                          {model.ollama?.availability
                            ? t(`availability.${model.ollama.availability}`)
                            : "—"}
                        </TableCell>
                        <TableCell>
                          {model.type === "external_llm_v1" ||
                          model.type === "ollama_llm_v1" ? (
                            <ModelContextSize contextSize={model.contextSize} />
                          ) : (
                            (model.contextSize ?? "—")
                          )}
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
        <ContainerMain>
          <CardAppGrid>
            {list.itemGroups.map(([key, items]) => (
              <Fragment key={toKey(key)}>
                {key !== NO_GROUP_KEY && (
                  <h2 className="col-span-full text-lg font-bold">
                    {groupLabel(key)}
                  </h2>
                )}
                {items.map((model) => (
                  <ModelCard key={model.id} model={model} readOnly={readOnly} />
                ))}
              </Fragment>
            ))}
          </CardAppGrid>
        </ContainerMain>
      )}
      {!readOnly && (
        <ContainerMain className="mt-10 flex flex-col items-center gap-4">
          <section
            aria-label="schorn.ai Cloud"
            className="bg-background shadow-primary/25 w-full max-w-xl rounded-xl border p-6 shadow-[0_0_32px_-8px]"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="flex items-center gap-2 font-semibold">
                <Cloud aria-hidden="true" className="text-primary size-5" />
                schorn.ai Cloud
              </h2>
              <Badge variant="secondary">{t("labelComingSoon")}</Badge>
            </div>
            <p className="text-muted-foreground mt-3 text-sm">
              {t("descriptionCloud")}
            </p>
          </section>
          <AddExternalModel />
        </ContainerMain>
      )}
    </>
  );
}
