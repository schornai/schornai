import { Actions } from "./_components/Actions";
import { ContainerMain } from "@schornio/aibox-package-ui/components/container-main";
import { ErrorLogs } from "./_components/ErrorLogs";
import { FeedbackContext } from "./_components/FeedbackContext";
import { Footer } from "../_components/Footer";
import { StarRatingCard } from "./_components/StarRatingCard";
import { TextFeedback } from "./_components/TextFeedback";
import { getT } from "next-i18next/server";

export default async function Page() {
  const { t } = await getT("feedback", { keyPrefix: "page" });

  return (
    <>
      <div className="flex-1">
        <FeedbackContext>
          <ContainerMain className="p-3">
            <p className="text-center text-lg">
              {t("headingLine1")}
              <br />
              {t("headingLine2")}
            </p>
            <h1 className="my-10 text-center text-3xl font-bold">
              {t("headingMain")}
            </h1>

            <StarRatingCard />

            <TextFeedback />
          </ContainerMain>

          <Actions />

          <ErrorLogs />
        </FeedbackContext>
      </div>

      <Footer />
    </>
  );
}
