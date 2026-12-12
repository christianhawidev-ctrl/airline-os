'use client';

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <main className="state-page" role="alert"><h1>This page could not be loaded</h1><p>Your access and saved records have not been changed. Try again, or return to the public home page.</p><div className="state-actions"><button type="button" onClick={() => reset()}>Try again</button><a href="/">Return to home</a></div></main>;
}
