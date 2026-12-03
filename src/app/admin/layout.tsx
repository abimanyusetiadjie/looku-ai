import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Portal Eksekutif BI & Admin | look.u",
  description:
    "Dashboard eksekutif Business Intelligence khusus manajemen look.u: multi-chart ML, stok vs permintaan, segmentasi K-Means, serta pusat laporan riset.",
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
