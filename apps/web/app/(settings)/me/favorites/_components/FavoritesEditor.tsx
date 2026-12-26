"use client";
import { AutomationAvatar } from "../../../../(main)/app/automation/_components/AutomationAvatar";

import { useId, useRef, useState } from "react";
import { DragDropProvider } from "@dnd-kit/react";
import { move } from "@dnd-kit/helpers";
import { useSortable } from "@dnd-kit/react/sortable";
import { Grip, StarX } from "lucide-react";
import { useT } from "next-i18next/client";
import { useAction } from "next-safe-action/hooks";
import type { Agent } from "@schornio/aibox-package-database/agent/_types";
import { AvatarApp } from "@schornio/aibox-package-ui/components/avatar-app";
import { ContainerStyled } from "@schornio/aibox-package-ui/components/container-styled";
import { Button } from "@schornio/aibox-package-ui/components/button";
import { ButtonAction } from "@schornio/aibox-package-ui/components/button-action";
import { Switch } from "@schornio/aibox-package-ui/components/switch";
import {
  Field,
  FieldLabel,
  FieldError,
} from "@schornio/aibox-package-ui/components/field";
import {
  type SettingFavorites,
  favoriteKey,
} from "@schornio/aibox-package-database/config/favoritesSchema";
import { documentFavoriteLabel } from "@/lib/documentRepositoryFavorite";
import { updateFavorite } from "../../../../(main)/_actions/updateFavorite";

type FavoriteAppearance = Pick<Agent, "name"> &
  Partial<Pick<Agent, "color" | "icon">>;

function FavoriteRow({
  id,
  index,
  favorite,
  appearance,
  disabled,
  onRemove,
}: {
  id: string;
  index: number;
  favorite: SettingFavorites["favorites"][number];
  appearance?: FavoriteAppearance;
  disabled: boolean;
  onRemove: () => void;
}) {
  const { t } = useT("me", { keyPrefix: "favorites" });
  const { type, filePath, folderPath } = favorite;
  const resourceName = appearance?.name || t("labelUnavailable");
  const path = filePath ?? folderPath;
  const label = path
    ? documentFavoriteLabel(resourceName, path, favorite.fileTitle)
    : undefined;
  const name = label?.tooltip ?? resourceName;
  const icon = filePath
    ? ({ iconName: "file", type: "icon-lucide" } as const)
    : appearance?.icon;
  const [element, setElement] = useState<Element | null>(null);
  const handle = useRef<HTMLButtonElement | null>(null);
  useSortable({ id, index, element, handle, disabled });
  return (
    <ContainerStyled
      ref={setElement}
      appColor={appearance?.color}
      className="flex items-center gap-3 rounded-md p-3"
    >
      <Button
        ref={handle}
        disabled={disabled}
        className="cursor-grab"
        size="icon-sm"
        variant="ghost"
        aria-label={t("labelMove", { name })}
      >
        <Grip />
      </Button>
      {type === "automation" ? (
        <AutomationAvatar icon={icon} fallback={name} />
      ) : (
        <AvatarApp
          fallback={name}
          icon={
            icon ?? {
              type: "icon-lucide",
              iconName: {
                agent: "bot-message-square",
                automation: "timer",
                database: "database",
                workspace: "library",
                transcriber: "audio-lines",
                documentRepository: "folder-open",
              }[type],
            }
          }
        />
      )}
      <div className="min-w-0 flex-1" title={label?.tooltip}>
        <div className="truncate">{label?.name ?? name}</div>
        <div className="text-muted-foreground truncate text-sm">
          {label?.parent ?? t(`types.${type}`)}
        </div>
      </div>
      <Button
        disabled={disabled}
        size="icon-sm"
        variant="ghost"
        aria-label={t("labelRemoveNamed", { name })}
        onClick={onRemove}
      >
        <StarX />
      </Button>
    </ContainerStyled>
  );
}

export function FavoritesEditor({
  config,
  appearances,
}: {
  config: SettingFavorites;
  appearances: Record<string, FavoriteAppearance>;
}) {
  const { t } = useT("me", { keyPrefix: "favorites" });
  // Editable draft: persisted together when the user saves, like recommended messages.
  const switchId = useId();
  const [showInSidebar, setShowInSidebar] = useState(config.showInSidebar);
  const [favorites, setFavorites] = useState(config.favorites);
  const action = useAction(updateFavorite);
  const dirty =
    showInSidebar !== config.showInSidebar ||
    JSON.stringify(favorites) !== JSON.stringify(config.favorites);
  return (
    <div className="flex flex-col gap-3">
      <p className="text-muted-foreground">{t("description")}</p>
      <Field orientation="horizontal">
        <Switch
          id={switchId}
          checked={showInSidebar}
          onCheckedChange={setShowInSidebar}
          disabled={action.isPending}
        />
        <FieldLabel htmlFor={switchId}>{t("labelShowInSidebar")}</FieldLabel>
      </Field>
      {!favorites.length && <p>{t("labelEmpty")}</p>}
      <DragDropProvider
        onDragEnd={(event) => {
          if (!event.canceled && !action.isPending)
            setFavorites((items) =>
              move(
                items.map((item) => ({ id: favoriteKey(item), item })),
                event,
              ).map(({ item }) => item),
            );
        }}
      >
        {favorites.map((favorite, index) => {
          const key = favoriteKey(favorite);
          return (
            <FavoriteRow
              key={key}
              id={key}
              index={index}
              favorite={favorite}
              appearance={appearances[`${favorite.type}:${favorite.id}`]}
              disabled={action.isPending}
              onRemove={() =>
                setFavorites((items) =>
                  items.filter((item) => favoriteKey(item) !== key),
                )
              }
            />
          );
        })}
      </DragDropProvider>
      {action.hasErrored && <FieldError>{t("errorSave")}</FieldError>}
      <div className="flex justify-end gap-2">
        <Button
          variant="ghost"
          disabled={!dirty || action.isPending}
          onClick={() => {
            setFavorites(config.favorites);
            setShowInSidebar(config.showInSidebar);
            action.reset();
          }}
        >
          {t("labelReset")}
        </Button>
        <ButtonAction
          disabled={!dirty}
          isPending={action.isPending}
          hasErrored={action.hasErrored}
          hasSucceeded={action.hasSucceeded}
          onClick={() =>
            action.execute({ ...config, favorites, showInSidebar })
          }
        >
          {t("labelSave")}
        </ButtonAction>
      </div>
    </div>
  );
}
