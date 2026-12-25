// ============================================================================
// CloudWise — Top navigation bar (shared across all pages)
// ============================================================================

"use client";

import Container from "react-bootstrap/Container";
import Nav from "react-bootstrap/Nav";
import Navbar from "react-bootstrap/Navbar";
import Link from "next/link";

export default function AppNavbar() {
  return (
    <Navbar expand="lg" className="cw-navbar" variant="dark" sticky="top">
      <Container>
        <Navbar.Brand as={Link} href="/">
          ☁️ CloudWise
        </Navbar.Brand>
        <span className="cw-phase-badge ms-2">Phase 1</span>

        <Navbar.Toggle aria-controls="cw-navbar-nav" />
        <Navbar.Collapse id="cw-navbar-nav">
          <Nav className="ms-auto">
            <Nav.Link as={Link} href="/">
              Home
            </Nav.Link>
            <Nav.Link as={Link} href="/dashboard">
              Dashboard
            </Nav.Link>
            <Nav.Link as={Link} href="/api/health">
              API Health
            </Nav.Link>
          </Nav>
        </Navbar.Collapse>
      </Container>
    </Navbar>
  );
}
