"use client";

import { useEffect, useState } from "react";
import Container from "react-bootstrap/Container";
import Nav from "react-bootstrap/Nav";
import Navbar from "react-bootstrap/Navbar";
import Button from "react-bootstrap/Button";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

const LINKS = [
  {
    href: "/dashboard",
    label: "Dashboard",
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="3" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="14" width="7" height="7" rx="1" />
        <rect x="3" y="14" width="7" height="7" rx="1" />
      </svg>
    ),
  },
  {
    href: "/workspace",
    label: "Cloud Analysis",
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 3v18h18" />
        <path d="M7 15v3" />
        <path d="M12 10v8" />
        <path d="M17 6v12" />
      </svg>
    ),
  },
  {
    href: "/scenarios",
    label: "Saved Scenarios",
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2Z" />
        <polyline points="17 21 17 13 7 13 7 21" />
        <polyline points="7 3 7 8 15 8" />
      </svg>
    ),
  },
  {
    href: "/how-it-works",
    label: "How It Works",
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 16v-4" />
        <path d="M12 8h.01" />
      </svg>
    ),
  },
  {
    href: "/about",
    label: "About",
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
    ),
  },
];

export default function AppNavbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [authenticated, setAuthenticated] = useState(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");

  const isActive = (href) =>
    pathname === href || pathname.startsWith(`${href}/`);

  useEffect(() => {
    let active = true;
    setLogoutError("");

    async function checkSession() {
      try {
        const response = await fetch("/api/auth/sessions", {
          cache: "no-store",
          credentials: "same-origin",
        });
        const payload = await response.json();

        if (active) {
          setAuthenticated(
            Boolean(
              response.ok &&
                payload?.success &&
                payload?.data?.authenticated
            )
          );
        }
      } catch {
        if (active) setAuthenticated(false);
      }
    }

    checkSession();

    return () => {
      active = false;
    };
  }, [pathname]);

  const handleLogout = async () => {
    if (loggingOut) return;

    setLoggingOut(true);
    setLogoutError("");

    try {
      const response = await fetch("/api/auth/logout", {
        method: "POST",
        cache: "no-store",
        credentials: "same-origin",
      });
      const payload = await response.json().catch(() => ({}));

      if (!response.ok || !payload?.success) {
        setLogoutError(
          payload?.error || "Could not log out. Please try again."
        );
        return;
      }

      setAuthenticated(false);
      router.replace("/login");
      router.refresh();
    } catch {
      setLogoutError(
        "Could not reach the logout service. Please try again."
      );
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <Navbar
      expand="lg"
      className="cw-navbar"
      variant="dark"
      sticky="top"
    >
      <Container fluid="xl">
        <Navbar.Brand as={Link} href="/" className="d-inline-flex align-items-center gap-2">
          <span className="cw-brand-mark" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" />
            </svg>
          </span>
          <span>CloudWise</span>
        </Navbar.Brand>

        <Navbar.Toggle aria-controls="cw-navbar-nav" />

        <Navbar.Collapse id="cw-navbar-nav">
          <Nav className="ms-auto align-items-lg-center gap-lg-1">
            {LINKS.map((link) => (
              <Nav.Link
                key={link.href}
                as={Link}
                href={link.href}
                active={isActive(link.href)}
                className="d-inline-flex align-items-center gap-2"
              >
                {link.icon}
                <span>{link.label}</span>
              </Nav.Link>
            ))}

            {authenticated === null ? (
              <span className="nav-link disabled small">
                Checking session…
              </span>
            ) : authenticated ? (
              <Button
                type="button"
                variant="outline-light"
                size="sm"
                className="cw-logout-btn ms-lg-2 mt-2 mt-lg-0"
                onClick={handleLogout}
                disabled={loggingOut}
              >
                {loggingOut ? "Logging out…" : "Logout"}
              </Button>
            ) : (
              <Nav.Link
                as={Link}
                href="/login"
                active={isActive("/login")}
              >
                Login
              </Nav.Link>
            )}

            {logoutError && (
              <span
                className="text-warning small ms-2"
                role="alert"
              >
                {logoutError}
              </span>
            )}
          </Nav>
        </Navbar.Collapse>
      </Container>
    </Navbar>
  );
}