// Public artist page (the link artists share): /artists/by/[handle]
// A clip's QR code opens this page as /artists/by/[handle]?from=[workId], which adds the registration record at the top.
import ArtistScreen from "../../_components/saivd-for-artists/screens/ArtistScreen";

type Params = { handle: string };
type Search = { from?: string | string[] };

export default async function Page(props: { params: Promise<Params> | Params; searchParams?: Promise<Search> | Search }) {
  const { handle } = await props.params;
  const search = (await props.searchParams) ?? {};
  const from = Array.isArray(search.from) ? search.from[0] : search.from;
  return <ArtistScreen handle={handle} fromWorkId={from} />;
}
