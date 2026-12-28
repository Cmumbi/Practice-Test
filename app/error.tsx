'use client';
export default function Error({ reset }: { reset: () => void }) {
  return <section><p>Something went wrong. Please try again.</p><button onClick={reset}>Retry</button></section>;
}
