import { getServiceFixture } from "../../service-fixtures";
import { database } from "../../../stories/(main)/app/databases/fixtures";
export const getDatabases = async () =>
  getServiceFixture("getDatabases", [database]);
