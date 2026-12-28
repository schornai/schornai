import { getServiceFixture } from "../../../service-fixtures";
import { startPageSettings } from "../../../start-page-fixtures";

export const getStartPageSettings = async () =>
  getServiceFixture("getStartPageSettings", startPageSettings);
