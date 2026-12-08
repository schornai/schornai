import { ActivityContext } from "./ActivityContext";
import { SidebarActivitesRealtime } from "./SidebarActivitesRealtime";
import { getCurrentUserProfile } from "../../_models/getCurrentUserProfile";
import { notFound } from "next/navigation";

export async function SidebarActivites() {
  const user = await getCurrentUserProfile();

  if (!user) {
    notFound();
  }

  return (
    <ActivityContext>
      <SidebarActivitesRealtime />
    </ActivityContext>
  );
}
