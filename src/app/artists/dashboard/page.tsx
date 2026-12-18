// Artist studio (formerly dashboard): /artists/dashboard — address unchanged.
import type {Metadata} from "next";
import DashboardScreen from "../_components/saivd-for-artists/screens/DashboardScreen";

export const metadata: Metadata = {
  title: "Binding Studio | Saivd for Artists",
  description: "SAIVD Artists",
};

export default function Page() {
  return <DashboardScreen />;
}
