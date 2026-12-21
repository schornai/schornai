import { getServiceFixture } from "../../service-fixtures";
import { adaptFixture, scenarioState } from "../../scenario";
export const getDocumentContent = async () =>
  getServiceFixture(
    "getDocumentContent",
    adaptFixture(
      {
        type: "markdown",
        current: "Beispiel",
      },
      scenarioState.current,
    ),
  );
