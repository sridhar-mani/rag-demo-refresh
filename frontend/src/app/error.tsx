"use client";

import { ErrorScreen, HomeLink, primaryBtn } from "@/components/feedback/ErrorScreen";

export default function RouteError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <ErrorScreen
      title="Something went wrong"
      message="We couldn't load this page. Your documents are safe. Try again, and if it keeps happening, reload the app."
      detail={error.digest ? `Reference: ${error.digest}` : undefined}
      actions={
        <>
          <button onClick={() => retry()} className={primaryBtn}>
            Try again
          </button>
          <HomeLink />
        </>
      }
    />
  );
}
