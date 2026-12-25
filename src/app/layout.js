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
  title: "CloudWise — Cloud Workload Analysis & Cost Optimization",
  description:
    "Analyze your application workload, discover suitable cloud deployment options, compare infrastructure costs, and understand how elastic scaling can improve resource utilization.",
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
