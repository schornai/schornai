import type { ReactNode } from "react";

export function TranscriberListCardsContainer({
  children,
}: {
  children: ReactNode;
}) {
  return <div className="card-app-grid px-3">{children}</div>;
}
