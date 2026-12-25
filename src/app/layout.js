// ============================================================================
// CloudWise — Root layout
// ============================================================================
// Every page in the app is wrapped by this layout: it loads Bootstrap 5,
// our global theme CSS, and renders the shared Navbar + Footer.
// ============================================================================

import "bootstrap/dist/css/bootstrap.min.css";
import "./globals.css";
import AppNavbar from "@/components/Navbar";
import AppFooter from "@/components/Footer";

export const metadata = {
  title: "CloudWise — Intelligent Cloud Service & Cost Advisor",
  description:
    "CloudWise helps you analyze workloads, optimize cloud costs, and simulate elasticity for the ABES Cloud Hackathon 2026 (Problem 2).",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <AppNavbar />
        <main>{children}</main>
        <AppFooter />
      </body>
    </html>
  );
}
