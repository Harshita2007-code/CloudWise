"use client";

import { useState } from "react";
import Link from "next/link";
import Alert from "react-bootstrap/Alert";
import Button from "react-bootstrap/Button";
import Col from "react-bootstrap/Col";
import Container from "react-bootstrap/Container";
import Form from "react-bootstrap/Form";
import InputGroup from "react-bootstrap/InputGroup";
import Row from "react-bootstrap/Row";
import Spinner from "react-bootstrap/Spinner";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [loading, setLoading] = useState(false);

  const clearFieldError = (field) => {
    setErrors((current) => {
      const next = { ...current };
      delete next[field];
      return next;
    });
    setFormError("");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (loading) return;

    const normalizedEmail = email.trim();
    const nextErrors = {};

    if (!normalizedEmail) {
      nextErrors.email = "Email is required.";
    } else if (!EMAIL_PATTERN.test(normalizedEmail)) {
      nextErrors.email = "Enter a valid email address.";
    }

    if (!password) {
      nextErrors.password = "Password is required.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setFormError("");
      return;
    }

    setErrors({});
    setFormError("");
    setLoading(true);

    let redirecting = false;

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        cache: "no-store",
        body: JSON.stringify({
          email: normalizedEmail,
          password,
        }),
      });

      const body = await response.json().catch(() => null);

      if (!response.ok) {
        setErrors(body?.errors ?? {});
        setFormError(
          body?.error || "Invalid email or password. Please try again."
        );
        return;
      }

      if (
        body?.success !== true ||
        body?.data?.authenticated !== true
      ) {
        setFormError(
          "Login did not return an authenticated session."
        );
        return;
      }

      // Full navigation ensures the browser sends the newly set HTTP-only
      // session cookie to middleware and Server Components immediately.
      redirecting = true;
      window.location.replace("/workspace");
    } catch {
      setFormError(
        "Could not reach the login service. Please try again."
      );
    } finally {
      if (!redirecting) {
        setLoading(false);
      }
    }
  };

  return (
    <section className="cw-login-section">
      <Container>
        <Row className="justify-content-center">
          <Col xs={12} sm={10} md={7} lg={5} xl={5}>
            <div className="cw-login-card">
              <div className="cw-login-brand">
                <div className="cw-login-icon" aria-hidden="true">
                  <svg
                    width="24"
                    height="24"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" />
                  </svg>
                </div>
                <span className="cw-login-brand-name">CloudWise</span>
              </div>

              <h1 className="cw-login-heading">Sign in to your workspace</h1>
              <p className="cw-login-subtitle">
                Enter your demo evaluator credentials to access the Cloud
                Analysis Workspace and saved scenarios.
              </p>

              {formError && (
                <Alert
                  variant="danger"
                  className="cw-login-alert"
                  dismissible
                  onClose={() => setFormError("")}
                >
                  {formError}
                </Alert>
              )}

              <Form onSubmit={handleSubmit} noValidate>
                <Form.Group className="mb-3" controlId="loginEmail">
                  <Form.Label className="cw-login-label">
                    Email address
                  </Form.Label>
                  <Form.Control
                    type="email"
                    name="email"
                    className="cw-login-input"
                    value={email}
                    onChange={(event) => {
                      setEmail(event.target.value);
                      clearFieldError("email");
                    }}
                    placeholder="name@company.com"
                    autoComplete="email"
                    autoCapitalize="none"
                    spellCheck={false}
                    maxLength={254}
                    required
                    disabled={loading}
                    isInvalid={Boolean(errors.email)}
                  />
                  {errors.email && (
                    <div className="cw-field-error" role="alert">
                      {errors.email}
                    </div>
                  )}
                </Form.Group>

                <Form.Group className="mb-4" controlId="loginPassword">
                  <Form.Label className="cw-login-label">
                    Password
                  </Form.Label>
                  <InputGroup className="cw-login-password-group">
                    <Form.Control
                      type={showPassword ? "text" : "password"}
                      name="password"
                      className="cw-login-input"
                      value={password}
                      onChange={(event) => {
                        setPassword(event.target.value);
                        clearFieldError("password");
                      }}
                      placeholder="Enter your password"
                      autoComplete="current-password"
                      required
                      disabled={loading}
                      isInvalid={Boolean(errors.password)}
                    />
                    <Button
                      type="button"
                      variant="outline-secondary"
                      className="cw-login-toggle"
                      onClick={() => setShowPassword((visible) => !visible)}
                      disabled={loading}
                      aria-label={
                        showPassword ? "Hide password" : "Show password"
                      }
                      aria-pressed={showPassword}
                    >
                      {showPassword ? "Hide" : "Show"}
                    </Button>
                  </InputGroup>
                  {errors.password && (
                    <div className="cw-field-error" role="alert">
                      {errors.password}
                    </div>
                  )}
                </Form.Group>

                <Button
                  type="submit"
                  className="cw-btn-primary cw-login-submit w-100"
                  disabled={loading}
                >
                  {loading ? (
                    <>
                      <Spinner
                        animation="border"
                        size="sm"
                        className="me-2"
                        aria-hidden="true"
                      />
                      Signing in…
                    </>
                  ) : (
                    "Sign in"
                  )}
                </Button>
              </Form>

              <div className="cw-login-divider" />

              <p className="cw-login-note">
                Demo evaluator access only. Public registration and password
                reset are disabled.
              </p>

              <div className="text-center">
                <Link href="/" className="cw-login-back">
                  ← Back to CloudWise
                </Link>
              </div>
            </div>
          </Col>
        </Row>
      </Container>
    </section>
  );
}