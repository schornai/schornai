import { useCallback, useEffect, useState } from "react";
import { Button } from "@schornio/aibox-package-ui/components/button";
import { FindBoxesScreen } from "@/components/FindBoxesScreen";
import { LogoSchornAI } from "@schornio/aibox-package-ui/components/logo-schornai";
import { Unplug } from "lucide-react";
import { createRoot } from "react-dom/client";

function App() {
  const [trustedBoxLoading, setTrustedBoxLoading] = useState(true);
  const [box, setBox] = useState<BoxEndpoint>();

  const clearBox = useCallback(() => {
    setBox(undefined);
  }, []);

  const onBoxSelected = useCallback(
    (box: BoxEndpoint, options?: { persist: boolean }) => {
      setTrustedBoxLoading(true);
      void window.aiboxDesktopAPI.trustBox(box).then(() => {
        setBox(box);
        setTrustedBoxLoading(false);
      });
    },
    [],
  );

  useEffect(() => {
    setTrustedBoxLoading(true);
    void window.aiboxDesktopAPI.getTrustedBox().then((box) => {
      setBox(box);
      setTrustedBoxLoading(false);
    });
  }, []);

  return (
    <div className="flex min-h-screen flex-col">
      <div className="bg-primary text-primary-foreground flex h-9 items-center justify-center gap-2">
        <div className="flex w-full items-center justify-center gap-2 [app-region:drag]">
          <LogoSchornAI variant="mono" className="w-32" />
        </div>
        <Button
          className="mr-1"
          size="icon-sm"
          aria-label="Verbindung trennen"
          onClick={clearBox}
          variant="ghost"
        >
          <Unplug />
        </Button>
      </div>
      {trustedBoxLoading ? (
        <div className="bg-muted flex flex-1 items-center justify-center">
          <LogoSchornAI className="motion-safe:animate-pulse" />
        </div>
      ) : (
        <>
          {box ? (
            <>
              <webview
                className="flex-1"
                partition="persist:schornai"
                src={`https://${box.hostname}`}
              ></webview>
            </>
          ) : (
            <FindBoxesScreen onBoxSelected={onBoxSelected} />
          )}
        </>
      )}
    </div>
  );
}

const root = createRoot(document.body);
root.render(<App />);
