import {Metadata} from "next";
import {ReactNode} from "react";

export const metadata: Metadata = {
  title: "Binding Studio | Saivd for Artists",
  description: "Bind and store your originals.",
};

export default function VideosLayout({children}: {children: ReactNode}) {
  return <>{children}</>;
}
