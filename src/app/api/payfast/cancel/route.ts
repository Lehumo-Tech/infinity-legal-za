/**
 * Infinity Legal ZA - PayFast Cancel Return Handler
 * GET /api/payfast/cancel
 *
 * Handles user returning from a cancelled PayFast payment.
 *
 * Returns a polished, brand-consistent HTML page (mirrors the design of
 * src/components/PaymentCancel.tsx) with a 5-second meta-refresh redirect
 * to the dashboard as a fallback.
 */

import { NextResponse } from 'next/server';

export async function GET() {
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Payment Cancelled - Infinity Legal ZA</title>
  <meta http-equiv="refresh" content="5; url=/" />
  <style>
    *, *::before, *::after { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      background: #f7f8fa;
      padding: 1rem;
      color: #0c1e3c;
      -webkit-font-smoothing: antialiased;
    }
    .wrap { width: 100%; max-width: 28rem; }
    .card {
      background: #ffffff;
      border-radius: 1rem;
      box-shadow: 0 20px 35px -10px rgba(12, 30, 60, 0.18), 0 8px 12px -6px rgba(12, 30, 60, 0.08);
      border: 1px solid #eef0f3;
      overflow: hidden;
    }
    .accent {
      height: 6px;
      background: linear-gradient(90deg, #0c1e3c 0%, #f87171 50%, #0c1e3c 100%);
    }
    .body { padding: 2rem 1.75rem; text-align: center; }
    @media (min-width: 640px) { .body { padding: 2.5rem 2.25rem; } }
    .icon-wrap {
      width: 5rem; height: 5rem;
      margin: 0 auto 1.5rem;
      border-radius: 9999px;
      background: #fef2f2;
      display: flex; align-items: center; justify-content: center;
    }
    .icon {
      width: 2.5rem; height: 2.5rem;
      color: #f87171;
    }
    h1 {
      font-size: 1.5rem;
      font-weight: 700;
      color: #0c1e3c;
      margin: 0 0 0.5rem;
      line-height: 1.25;
    }
    .lead {
      font-size: 0.875rem;
      color: #64748b;
      margin: 0 0 1.5rem;
      line-height: 1.5;
    }
    .info {
      background: #f7f8fa;
      border: 1px solid #eef0f3;
      border-radius: 0.75rem;
      padding: 1rem;
      margin: 0 0 1.5rem;
      text-align: left;
    }
    .info-title {
      font-size: 0.875rem; font-weight: 600; color: #0c1e3c;
      margin: 0 0 0.5rem;
    }
    .info p {
      font-size: 0.75rem; color: #64748b;
      line-height: 1.6; margin: 0;
    }
    .actions { display: flex; flex-direction: column; gap: 0.75rem; }
    .btn {
      display: inline-flex; align-items: center; justify-content: center; gap: 0.5rem;
      width: 100%;
      padding: 1rem 1.5rem;
      border: none;
      border-radius: 0.75rem;
      font-size: 0.875rem;
      font-weight: 600;
      text-decoration: none;
      cursor: pointer;
      transition: background 0.2s ease;
    }
    .btn svg { width: 1rem; height: 1rem; }
    .btn-primary {
      background: #0c1e3c;
      color: #ffffff;
      box-shadow: 0 10px 20px -5px rgba(12, 30, 60, 0.35);
    }
    .btn-primary:hover { background: #1a3358; }
    .btn-outline {
      background: #ffffff;
      color: #475569;
      border: 1px solid #e2e8f0;
    }
    .btn-outline:hover { background: #f8fafc; color: #0c1e3c; }
    .countdown {
      margin-top: 1rem;
      font-size: 0.75rem;
      color: #94a3b8;
    }
    .support {
      margin-top: 1.5rem;
      font-size: 0.75rem;
      color: #94a3b8;
      line-height: 1.6;
    }
    .support a {
      color: #a88832;
      text-decoration: underline;
      text-underline-offset: 2px;
    }
    .support a:hover { color: #8a6e28; }
    .footer {
      margin-top: 1rem;
      display: flex; align-items: center; justify-content: center; gap: 0.25rem;
      font-size: 0.625rem;
      color: #94a3b8;
    }
    .footer svg { width: 0.75rem; height: 0.75rem; }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="card">
      <div class="accent"></div>
      <div class="body">
        <div class="icon-wrap" aria-hidden="true">
          <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="10"/>
            <line x1="15" y1="9" x2="9" y2="15"/>
            <line x1="9" y1="9" x2="15" y2="15"/>
          </svg>
        </div>
        <h1>Payment Cancelled</h1>
        <p class="lead">
          Your subscription was not activated. No charges have been made to your account.
        </p>

        <div class="info">
          <p class="info-title">What happened?</p>
          <p>
            The payment process was cancelled before completion. This can happen if you closed the PayFast
            payment window or chose not to proceed. Your account has not been charged.
          </p>
        </div>

        <div class="actions">
          <a class="btn btn-primary" href="/">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="1 4 1 10 7 10"/>
              <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/>
            </svg>
            Try Again
          </a>
          <a class="btn btn-outline" href="/">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
              <polyline points="9 22 9 12 15 12 15 22"/>
            </svg>
            Back to Home
          </a>
        </div>

        <p class="countdown">Auto-redirecting to your dashboard in 5 seconds&hellip;</p>

        <p class="support">
          If you experienced any issues or have questions about your subscription,
          please contact our support team at
          <a href="mailto:info@infinitylegal.org">info@infinitylegal.org</a>
          or call <a href="tel:+27681276038">068 127 6038</a>.
        </p>
      </div>
    </div>
    <div class="footer">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <line x1="19" y1="12" x2="5" y2="12"/>
        <polyline points="12 19 5 12 12 5"/>
      </svg>
      <span>Secure payments powered by <strong>PayFast</strong></span>
    </div>
  </div>
</body>
</html>`;

  return new NextResponse(html, {
    status: 200,
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });
}
