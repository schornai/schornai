import {
  AudioLines,
  Database,
  FolderOpen,
  PackageOpen,
  ToolCase,
} from "lucide-react";
import {
  HeaderMain,
  HeaderMainContent,
} from "@schornio/aibox-package-ui/components/header-main";
import { CircleChevronsRight } from "@/lib/icons/circle-chevrons-right";
import { ContainerMain } from "@schornio/aibox-package-ui/components/container-main";
import { ContainerStyled } from "@schornio/aibox-package-ui/components/container-styled";
import Link from "next/link";
import { canAdministerWorkspaces } from "../../_models/canAdministerWorkspaces";
import { getT } from "next-i18next/server";
import { getWorkspaceClaims } from "../../_models/getWorkspaceClaims";

export default async function Page() {
  const { t: tAutomation } = await getT("automation");
  const { t: tCommon } = await getT("common", {
    keyPrefix: "main._components.Sidebar",
  });
  const { t: tDocumentRepository } = await getT("documentRepository", {
    keyPrefix: "apps",
  });
  const { t: tDatabase } = await getT("database");
  const { t: tTranscriber } = await getT("transcriber", {
    keyPrefix: "apps",
  });

  const workspaceClaims = await getWorkspaceClaims();
  const canUseXRAG = canAdministerWorkspaces(workspaceClaims);
  const { t: tXRAG } = await getT("common", {
    keyPrefix: "_components.XRAGTransfer",
  });

  return (
    <>
      <HeaderMain>
        <HeaderMainContent>
          <ToolCase />
          {tCommon("mainLabelApps")}
        </HeaderMainContent>
      </HeaderMain>

      <ContainerMain className="flex flex-wrap justify-around gap-3">
        <div className="w-96">
          <ContainerStyled
            className="flex aspect-video flex-col items-center"
            render={<Link href="/app/documents" />}
            variant="card"
          >
            <div className="bg-muted my-auto flex aspect-square w-36 items-center justify-center rounded-full">
              <FolderOpen className="size-10" />
            </div>
            <div className="mt-auto text-sm font-medium">
              {tDocumentRepository("labelTitle")}
            </div>
          </ContainerStyled>

          <div className="p-3 text-sm">
            {tDocumentRepository("description")}
          </div>
        </div>

        <div className="w-96">
          <ContainerStyled
            className="flex aspect-video flex-col items-center"
            render={<Link href="/app/databases" />}
            variant="card"
          >
            <div className="bg-muted my-auto flex aspect-square w-36 items-center justify-center rounded-full">
              <Database className="size-10" />
            </div>
            <div className="mt-auto text-sm font-medium">
              {tDatabase("labelTitle")}
            </div>
          </ContainerStyled>
          <div className="p-3 text-sm">{tDatabase("descriptionApp")}</div>
        </div>

        <div className="w-96">
          <ContainerStyled
            className="flex aspect-video flex-col items-center"
            render={<Link href="/app/transcribe" />}
            variant="card"
          >
            <div className="bg-muted my-auto flex aspect-square w-36 items-center justify-center rounded-full">
              <AudioLines className="size-10" />
            </div>
            <div className="mt-auto text-sm font-medium">
              {tTranscriber("labelTitle")}
            </div>
          </ContainerStyled>

          <div className="p-3 text-sm">{tTranscriber("description")}</div>
        </div>
        <div className="w-96">
          <ContainerStyled
            className="flex aspect-video flex-col items-center"
            render={<Link href="/app/automation" />}
            variant="card"
          >
            <div className="bg-muted my-auto flex aspect-square w-36 items-center justify-center rounded-full">
              <CircleChevronsRight className="size-10" />
            </div>
            <div className="mt-auto text-sm font-medium">
              {tAutomation("labelTitle")}
            </div>
          </ContainerStyled>
          <div className="p-3 text-sm">{tAutomation("descriptionApp")}</div>
        </div>
        {canUseXRAG && (
          <div className="w-96">
            <ContainerStyled
              className="flex aspect-video flex-col items-center"
              render={<Link href="/app/xrag/import" />}
              variant="card"
            >
              <div className="bg-muted my-auto flex aspect-square w-36 items-center justify-center rounded-full">
                <PackageOpen className="size-10" />
              </div>
              <div className="mt-auto text-sm font-medium">
                {tXRAG("labelTitle")}
              </div>
            </ContainerStyled>
            <div className="p-3 text-sm">{tXRAG("description")}</div>
          </div>
        )}
      </ContainerMain>
    </>
  );
}
