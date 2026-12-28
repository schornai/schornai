"use client";
import { Brain, Pencil } from "lucide-react";
import {
  CardApp,
  CardAppAvatar,
  CardAppContent,
  CardAppDescription,
  CardAppFooter,
  CardAppHeader,
  CardAppMain,
  CardAppName,
} from "@schornio/aibox-package-ui/components/card-app";
import { type ModelSummary, modelProvider, modelType } from "../modelSummary";
import { Badge } from "@schornio/aibox-package-ui/components/badge";
import { Button } from "@schornio/aibox-package-ui/components/button";
import Link from "next/link";
import { ModelContextSize } from "../../../_components/ModelContextSize";
import { isExternalModelType } from "@schornio/aibox-package-database/aiModel/_schema";
import { useT } from "next-i18next/client";

export function ModelCard({
  model,
  readOnly,
}: {
  model: ModelSummary;
  readOnly?: boolean;
}) {
  const { t } = useT("settings", { keyPrefix: "models" });
  const external = isExternalModelType(model.type);
  const provider = modelProvider(model);
  const identifier = model.modelId || model.identifier;
  const availability = model.ollama?.availability;
  const available = availability === "available";
  const showContextSize =
    model.type === "ollama_llm_v1" || model.type === "external_llm_v1";
  return (
    <CardApp className="max-w-full">
      <CardAppHeader className="flex-wrap justify-center">
        <Brain />
        {t(`types.${modelType(model)}`)} ·{" "}
        {t(external ? "labelExternalOrigin" : "labelInternalOrigin")}
        {provider && <span>· {provider}</span>}
      </CardAppHeader>
      <CardAppMain
        render={<Link href={`/models/${encodeURIComponent(model.id)}`} />}
      >
        <CardAppAvatar icon={{ iconName: "brain", type: "icon-lucide" }} />
        <CardAppContent>
          <CardAppName className="wrap-anywhere whitespace-normal">
            {model.name}
          </CardAppName>
          {identifier !== model.name && (
            <CardAppDescription className="break-all">
              {identifier}
            </CardAppDescription>
          )}
          {availability && (
            <Badge
              className={available ? "border-current text-inherit" : undefined}
              variant={available ? "outline" : "secondary"}
            >
              {t(`availability.${availability}`)}
            </Badge>
          )}
        </CardAppContent>
      </CardAppMain>
      {(!readOnly || showContextSize) && (
        <CardAppFooter
          className={showContextSize ? "justify-between" : "justify-end"}
        >
          {showContextSize && (
            <span className="self-center text-xs">
              <ModelContextSize contextSize={model.contextSize} />
            </span>
          )}
          {!readOnly && (
            <Button
              nativeButton={false}
              render={
                <Link
                  href={`/models/${encodeURIComponent(model.id)}?view=settings`}
                />
              }
              size="icon-xs"
              variant="ghost"
              aria-label={t("labelEditName")}
            >
              <Pencil />
            </Button>
          )}
        </CardAppFooter>
      )}
    </CardApp>
  );
}
