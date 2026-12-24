"use client";
export default function ErrorPage({ retry }: { error: Error; retry: () => void }) {
  return <main className="lone"><h1>This page didn’t load</h1><p>Nothing you saved is lost. Try loading it again.</p><button className="btn" onClick={retry}>Try again</button></main>;
}
