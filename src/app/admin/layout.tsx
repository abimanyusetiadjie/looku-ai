import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Atelier Admin Portal | look.u",
  description: "Panel internal kurasi editorial dan audit lookbook look.u.",
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
    },
  },
};

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
