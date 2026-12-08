import { Separator } from "@schornio/aibox-package-ui/components/separator";
import { DocumentRepositoryEditorFeaturesIndex } from "./DocumentRepositoryEditorFeaturesIndex";
import { DocumentRepositoryEditorFeaturesTranscriber } from "./DocumentRepositoryEditorFeaturesTranscriber";

export function DocumentRepositoryEditorFeatures() {
  return (
    <>
      <DocumentRepositoryEditorFeaturesIndex />

      <Separator className="my-10" />

      <DocumentRepositoryEditorFeaturesTranscriber />
    </>
  );
}
