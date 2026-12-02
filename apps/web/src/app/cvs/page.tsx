import type { Metadata } from "next";
import { CvLibrary } from "@/components/cvs/cv-library";

export const metadata: Metadata = { title: "My CVs" };

export default function CvsPage() {
  return <CvLibrary />;
}
