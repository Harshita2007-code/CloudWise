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
  { href: "/dashboard", label: "Dashboard" },
  { href: "/workspace", label: "Cloud Analysis" },
  { href: "/scenarios", label: "Saved Scenarios" },
  { href: "/how-it-works", label: "How It Works" },
  { href: "/about", label: "About" },
];

export default function AppNavbar() {
  const pathname = usePathname();

  /** Highlight the item that owns the current route (and its children). */
  const isActive = (href) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <Navbar expand="lg" className="cw-navbar" variant="dark" sticky="top">
      <Container fluid="xl">
        <Navbar.Brand as={Link} href="/">
          ☁️ CloudWise
        </Navbar.Brand>

        <Navbar.Toggle aria-controls="cw-navbar-nav" />
        <Navbar.Collapse id="cw-navbar-nav">
          <Nav className="ms-auto">
            {LINKS.map((link) => (
              <Nav.Link
                key={link.href}
                as={Link}
                href={link.href}
                active={isActive(link.href)}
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
