import {redirect} from "next/navigation";
import {content} from "../_components/saivd-for-artists/content";

/** Public artist profile lives on the viewer. The editor stays at /artists/profile/edit. */
export default function Page() {
  redirect(content.nav.profileHref);
}
