import {redirect} from "next/navigation";

/** The limited artist toggle is replaced by the full staff Users screen. */
export default function ArtistUsersPage() {
  redirect("/artists/settings/users");
}
