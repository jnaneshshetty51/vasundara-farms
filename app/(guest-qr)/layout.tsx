import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Order",
  description: "Scan to order",
};

export default function GuestQRLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
