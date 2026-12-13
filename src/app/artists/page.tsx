import {Metadata} from "next";
import {redirect} from "next/navigation";

export const metadata: Metadata = {
  title: "Dashboard | SAIVD Artists",
  description: "SAIVD Artists",
};

export default function ArtistsHomePage() {
  redirect("/artists/dashboard");
}
