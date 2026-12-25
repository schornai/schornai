import { getServiceFixture } from "../../service-fixtures";
import { journal } from "../../../stories/(main)/app/databases/[databaseId]/fixtures";
export const getDatabase = async () =>
  getServiceFixture("getDatabase", journal);
