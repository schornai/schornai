import { getActivitiesDocumentName } from "@schornio/aibox-realtime/documents/activity/_utils";
import { getActivityTypeInfos } from "../../../data/getActivityTypeInfos";
import { getCurrentUser } from "../../../data/getCurrentUser";

export async function getActivityContext() {
  const [user, typeInfos] = await Promise.all([
    getCurrentUser(),
    getActivityTypeInfos(),
  ]);
  return {
    documentName: getActivitiesDocumentName({ userId: user.id }),
    typeInfos,
  };
}
