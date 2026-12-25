// ============================================================================
// CloudWise — Footer (shared across all pages)
// ============================================================================

import Container from "react-bootstrap/Container";
import Link from "next/link";

export default function AppFooter() {
  return (
    <footer className="cw-footer mt-auto">
      <Container>
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
          <div>
            <strong>☁️ CloudWise</strong>
            <span className="d-block small">Cloud Workload Analysis &amp; Cost Optimization</span>
          </div>

          <div className="d-flex flex-wrap gap-3 small">
            <Link href="/dashboard" className="cw-footer-link">
              Dashboard
            </Link>
            <Link href="/workspace" className="cw-footer-link">
              Cloud Analysis
            </Link>
            <Link href="/scenarios" className="cw-footer-link">
              Saved Scenarios
            </Link>
            <Link href="/how-it-works" className="cw-footer-link">
              How It Works
            </Link>
            <Link href="/about" className="cw-footer-link">
              About
            </Link>
          </div>
        </div>

        <p className="small mb-0 mt-3" style={{ color: "#7f93a8" }}>
          Estimates use the CloudWise Reference Pricing Model and are illustrative only — not
          live market prices, provider quotations or actual charges. CloudWise is not
          affiliated with any cloud provider.
        </p>
      </Container>
    </footer>
  );
}
