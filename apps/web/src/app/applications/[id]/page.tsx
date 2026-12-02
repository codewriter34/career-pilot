import type { Metadata } from "next";
import { Suspense } from "react";
import { ReviewView } from "@/components/applications/review-view";

type ApplicationPageProps = {
  params: Promise<{ id: string }>;
};

export const metadata: Metadata = { title: "Application" };

export default function ReviewPage({ params }: ApplicationPageProps) {
  return (
    <Suspense fallback={<p className="text-base">Loading package…</p>}>
      <ReviewRoute params={params} />
    </Suspense>
  );
}

async function ReviewRoute({ params }: ApplicationPageProps) {
  const { id } = await params;
  return <ReviewView id={id} />;
}
