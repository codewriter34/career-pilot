import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-lg py-16">
      <p className="text-xs font-medium tracking-[0.16em] text-muted-foreground uppercase">
        Missing
      </p>
      <h1 className="mt-2 text-4xl font-medium">That page is not in the preview</h1>
      <p className="mt-3 text-sm leading-6 text-muted-foreground">
        The sample set has eight jobs and five application packages.
      </p>
      <Link href="/discover" className="mt-6 inline-block text-sm font-medium text-primary">
        Back to Discover
      </Link>
    </div>
  );
}
