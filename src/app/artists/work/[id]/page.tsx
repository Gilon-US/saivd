// Public work page: /artists/work/[id]
import WorkScreen from "../../_components/saivd-for-artists/screens/WorkScreen";

export default async function Page(props: { params: Promise<{ id: string }> | { id: string } }) {
  const { id } = await props.params;
  return <WorkScreen id={id} />;
}
