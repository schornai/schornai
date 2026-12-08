import Loading from "./loading";
import { Footer } from "../_components/Footer";
import { RealtimeProvider } from "@/lib/RealtimeProvider";
import { Sidebar } from "./_components/Sidebar";
import { SidebarProviderPersistent } from "../_components/SidebarProviderPersistent";
import { Suspense } from "react";

export default function Layout(props: LayoutProps<"/">) {
  return (
    <Suspense fallback={<Loading />}>
      <RealtimeProvider url="/v2/realtime">
        <SidebarProviderPersistent>
          <Suspense>
            <Sidebar />
          </Suspense>
          <div className="flex w-full min-w-0 flex-col">
            <main className="flex w-full min-w-0 flex-1 flex-col max-lg:min-h-screen max-lg:has-data-[slot=chat-container]:min-h-dvh max-lg:has-data-[slot=chat-container]:[&+footer]:hidden">
              {props.children}
            </main>
            <Footer />
          </div>
        </SidebarProviderPersistent>
      </RealtimeProvider>
    </Suspense>
  );
}
