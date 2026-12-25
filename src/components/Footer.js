// ============================================================================
// CloudWise — Footer (shared across all pages)
// ============================================================================

import Container from "react-bootstrap/Container";

export default function AppFooter() {
  return (
    <footer className="cw-footer mt-auto">
      <Container className="d-flex flex-wrap justify-content-between align-items-center gap-2">
        <span>
          <strong>☁️ CloudWise</strong> — Intelligent Cloud Service &amp; Cost
          Advisor
        </span>
        <span>ABES Cloud Hackathon 2026 · Problem 2 · Phase 1</span>
      </Container>
    </footer>
  );
}
