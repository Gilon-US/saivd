import WorkPieceScreen from "../../../_components/saivd-for-artists/screens/WorkPieceScreen";

export default async function Page(props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params;
  return <WorkPieceScreen kind="image" id={id} />;
}
