// Licensing page, opened from "License this clip": /artists/license/[id]
import LicenseScreen from "../../_components/saivd-for-artists/screens/LicenseScreen";

export default async function Page(props: { params: Promise<{ id: string }> | { id: string } }) {
  const { id } = await props.params;
  return <LicenseScreen id={id} />;
}
