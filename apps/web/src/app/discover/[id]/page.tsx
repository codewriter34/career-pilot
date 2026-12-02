import type { Metadata } from "next";
import { Suspense } from "react";
import { JobDetail } from "@/components/discover/job-detail";

type JobPageProps = {
  params: Promise<{ id: string }>;
};

export const metadata: Metadata = { title: "Role" };

export default function JobPage({ params }: JobPageProps) {
  return (
    <Suspense fallback={<p className="text-base">Loading role…</p>}>
      <JobRoute params={params} />
    </Suspense>
  );
}

async function JobRoute({ params }: JobPageProps) {
  const { id } = await params;
  return <JobDetail id={id} />;
}
