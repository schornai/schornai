import { getServiceFixture } from "../../service-fixtures";
import { databaseCatalog } from "../../agent-database-fixtures";
export const getDatabaseCatalog = async () =>
  getServiceFixture("getDatabaseCatalog", databaseCatalog);
