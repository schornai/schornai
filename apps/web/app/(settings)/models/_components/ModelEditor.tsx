"use client";
import { Brain, FilePenLine, Settings2 } from "lucide-react";
import {
  HeaderMain,
  HeaderMainContent,
} from "@schornio/aibox-package-ui/components/header-main";
import {
  TabsMainContent,
  TabsMainList,
  TabsMainTrigger,
} from "../../../_components/TabsMain";
import { ContainerMain } from "@schornio/aibox-package-ui/components/container-main";
import { ExternalModelForm } from "./ExternalModelForm";
import type { ModelDetail } from "../modelSummary";
import { ModelDetails } from "./ModelDetails";
import { ModelMetadataForm } from "./ModelMetadataForm";
import { isExternalModelType } from "@schornio/aibox-package-database/aiModel/_schema";
import { useT } from "next-i18next/client";

export function ModelEditor({
  model,
  readOnly,
}: {
  model: ModelDetail;
  readOnly?: boolean;
}) {
  const { t } = useT("settings", { keyPrefix: "models" });
  const external = isExternalModelType(model.type) && model.provider;
  const overview = (
    <ContainerMain>
      <ModelDetails model={model} readOnly={readOnly} />
    </ContainerMain>
  );
  return (
    <>
      <HeaderMain>
        <HeaderMainContent>
          <Brain />
          {model.name}
        </HeaderMainContent>
      </HeaderMain>
      {readOnly ? (
        overview
      ) : (
        <>
          <TabsMainList stickyTop>
            <TabsMainTrigger view="default">
              <Brain />
              {t("tabOverview")}
            </TabsMainTrigger>
            {external && (
              <TabsMainTrigger view="connection">
                <Settings2 />
                {t("labelConnection")}
              </TabsMainTrigger>
            )}
            <TabsMainTrigger view="settings">
              <FilePenLine />
              {t("tabMetadata")}
            </TabsMainTrigger>
          </TabsMainList>
          <TabsMainContent view="default">{overview}</TabsMainContent>
          {external && (
            <TabsMainContent view="connection">
              <ContainerMain>
                <ExternalModelForm provider={external} initial={model} />
              </ContainerMain>
            </TabsMainContent>
          )}
          <TabsMainContent view="settings">
            <ModelMetadataForm model={model} />
          </TabsMainContent>
        </>
      )}
    </>
  );
}
