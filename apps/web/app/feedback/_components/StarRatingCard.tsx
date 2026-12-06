"use client";

import {
  Card,
  CardContent,
  CardFooter,
} from "@schornio/aibox-package-ui/components/card";
import { Button } from "@schornio/aibox-package-ui/components/button";
import { Star } from "lucide-react";
import { cn } from "@schornio/aibox-package-ui/lib/utils";
import { useFeedback } from "./FeedbackContext";
import { useT } from "next-i18next/client";

export function StarRatingCard() {
  const { t } = useT("feedback", { keyPrefix: "_components.StarRatingCard" });

  const {
    feedback: { starsClicked, starsHovered },
    setFeedback,
  } = useFeedback();

  const setStarsHovered = (starsHovered: number | undefined) => {
    setFeedback((prev) => ({ ...prev, starsHovered }));
  };

  const setStarsClicked = (starsClicked: number) => {
    setFeedback((prev) => ({ ...prev, starsClicked }));
  };

  const onStarClicked = (star: number) => {
    setStarsClicked(star === starsClicked ? 0 : star);
  };

  return (
    <Card className="mx-auto my-10 w-fit">
      <CardContent
        className="mx-auto flex"
        onMouseEnter={() => setStarsHovered(starsClicked)}
        onMouseLeave={() => setStarsHovered(undefined)}
      >
        {[1, 2, 3, 4, 5].map((stars) => (
          <Button
            key={stars}
            type="button"
            size="icon-lg"
            variant="ghost"
            aria-label={t("starRating", { stars })}
            aria-pressed={starsClicked === stars}
            onClick={() => onStarClicked(stars)}
            onMouseEnter={() => setStarsHovered(stars)}
          >
            <Star
              className={cn(
                "text-muted-foreground",
                stars <= (starsHovered ?? starsClicked) &&
                  "text-primary dark:text-card-foreground fill-current",
              )}
            />
          </Button>
        ))}
      </CardContent>
      <CardFooter>
        <p className="w-full text-center">
          {starsClicked === 0
            ? t("noStarRating")
            : t("starRating", { stars: starsClicked })}
        </p>
      </CardFooter>
    </Card>
  );
}
