// ============================================================================
// CloudWise — Top navigation bar (shared across all pages)
// ============================================================================

"use client";

import Container from "react-bootstrap/Container";
import Nav from "react-bootstrap/Nav";
import Navbar from "react-bootstrap/Navbar";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Home" },
  { href: "/dashboard", label: "Dashboard" },
  { href: "/workload", label: "Workload" },
  { href: "/recommendations", label: "Recommendations" },
  { href: "/cost-comparison", label: "Cost" },
  { href: "/elasticity", label: "Elasticity" },
  { href: "/how-we-decide", label: "How We Decide" },
  { href: "/api/health", label: "API Health" },
];

export default function AppNavbar() {
  const pathname = usePathname();

  return (
    <Navbar expand="lg" className="cw-navbar" variant="dark" sticky="top">
      <Container fluid="xl">
        <Navbar.Brand as={Link} href="/">
          ☁️ CloudWise
        </Navbar.Brand>
        <span className="cw-phase-badge ms-2">Phase 3</span>

        <Navbar.Toggle aria-controls="cw-navbar-nav" />
        <Navbar.Collapse id="cw-navbar-nav">
          <Nav className="ms-auto">
            {LINKS.map((link) => (
              <Nav.Link
                key={link.href}
                as={Link}
                href={link.href}
                active={pathname === link.href}
              >
                {link.label}
              </Nav.Link>
            ))}
          </Nav>
        </Navbar.Collapse>
      </Container>
    </Navbar>
  );
}
