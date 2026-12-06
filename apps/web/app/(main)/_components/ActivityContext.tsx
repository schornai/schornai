import { ActivityContextProvider } from "./ActivityContextProvider";
import type { ReactNode } from "react";
import { RealtimeRoom } from "@/lib/RealtimeRoom";
import { getActivityContext } from "../_models/getActivityContext";

export async function ActivityContext({ children }: { children: ReactNode }) {
  const { documentName, typeInfos } = await getActivityContext();

  return (
    <RealtimeRoom name={documentName}>
      <ActivityContextProvider typeInfos={typeInfos}>
        {children}
      </ActivityContextProvider>
    </RealtimeRoom>
  );
}
