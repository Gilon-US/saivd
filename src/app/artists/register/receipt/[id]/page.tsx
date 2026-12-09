// Dated registration receipt: /artists/register/receipt/[id]
import ReceiptScreen from "../../../_components/saivd-for-artists/screens/ReceiptScreen";

export default async function Page(props: { params: Promise<{ id: string }> | { id: string } }) {
  const { id } = await props.params;
  return <ReceiptScreen id={id} />;
}
