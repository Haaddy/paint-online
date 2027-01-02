import { useEffect } from "react";
import { StatusPage } from "../components/StatusPage";
import { LinkButton } from "../components/ui/Button";

export function NotFoundPage() {
  useEffect(() => {
    document.title = "Page not found — paint-online";
  }, []);

  return (
    <StatusPage
      title="Page not found"
      message="That link doesn't lead anywhere. Your boards are waiting."
      action={<LinkButton to="/">Back to boards</LinkButton>}
    />
  );
}
