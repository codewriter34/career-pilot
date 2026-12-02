import type { Metadata } from "next";
import { SearchProfilesView } from "@/components/search/search-profiles-view";

export const metadata: Metadata = { title: "Search profiles" };

export default function SearchProfilesPage() {
  return <SearchProfilesView />;
}
