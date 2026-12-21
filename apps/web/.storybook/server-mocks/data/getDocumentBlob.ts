import { getServiceFixture } from "../../service-fixtures";

export const getDocumentBlob = async () => ({
  text: async () => getServiceFixture("getDocumentBlob", ""),
});
