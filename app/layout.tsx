import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "IDOLAB — Create. Launch. Earn.",
  description: "Create virtual personalities and launch their tokens on Solana.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
