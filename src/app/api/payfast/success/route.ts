/**
 * Infinity Legal ZA - PayFast Success Return Handler
 * GET /api/payfast/success
 *
 * Handles user returning from a successful PayFast payment.
 * The actual payment confirmation is handled by the ITN notify endpoint.
 * This just shows a success response to the user.
 *
 * Returns a polished, brand-consistent HTML page (mirrors the design of
 * src/components/PaymentSuccess.tsx) with a 5-second meta-refresh redirect
 * to the dashboard as a fallback.
 */

import { NextResponse } from 'next/server';

export async function GET() {
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Payment Successful - Infinity Legal ZA</title>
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
      background: linear-gradient(90deg, #0c1e3c 0%, #c9a84c 50%, #0c1e3c 100%);
    }
    .body { padding: 2rem 1.75rem; text-align: center; }
    @media (min-width: 640px) { .body { padding: 2.5rem 2.25rem; } }
    .icon-wrap {
      width: 5rem; height: 5rem;
      margin: 0 auto 1.5rem;
      border-radius: 9999px;
      background: #ecfdf5;
      display: flex; align-items: center; justify-content: center;
      position: relative;
    }
    .icon-wrap::after {
      content: '';
      position: absolute; inset: 0;
      border-radius: 9999px;
      background: #d1fae5;
      opacity: 0.35;
      animation: ping 1.6s cubic-bezier(0, 0, 0.2, 1) infinite;
    }
    @keyframes ping {
      0% { transform: scale(1); opacity: 0.35; }
      75%, 100% { transform: scale(1.6); opacity: 0; }
    }
    .icon {
      width: 2.5rem; height: 2.5rem;
      color: #10b981;
      position: relative; z-index: 1;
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
    .details {
      background: #f7f8fa;
      border: 1px solid #eef0f3;
      border-radius: 0.75rem;
      padding: 1rem;
      margin: 0 0 1.5rem;
      text-align: left;
    }
    .details-head {
      display: flex; align-items: center; gap: 0.5rem;
      margin-bottom: 0.75rem;
    }
    .badge {
      width: 2rem; height: 2rem;
      border-radius: 0.5rem;
      background: #0c1e3c;
      display: flex; align-items: center; justify-content: center;
    }
    .badge svg { width: 1rem; height: 1rem; color: #c9a84c; }
    .details-title {
      font-size: 0.875rem; font-weight: 600; color: #0c1e3c;
    }
    .details ul { list-style: none; padding: 0; margin: 0; }
    .details li {
      display: flex; align-items: center; gap: 0.5rem;
      font-size: 0.75rem; color: #64748b;
      padding: 0.25rem 0;
    }
    .dot {
      width: 4px; height: 4px; border-radius: 9999px;
      background: #c9a84c; flex-shrink: 0;
    }
    .btn {
      display: inline-flex; align-items: center; justify-content: center; gap: 0.5rem;
      width: 100%;
      padding: 1rem 1.5rem;
      background: #0c1e3c;
      color: #ffffff;
      border: none;
      border-radius: 0.75rem;
      font-size: 0.875rem;
      font-weight: 600;
      text-decoration: none;
      cursor: pointer;
      box-shadow: 0 10px 20px -5px rgba(12, 30, 60, 0.35);
      transition: background 0.2s ease;
    }
    .btn:hover { background: #1a3358; }
    .btn svg { width: 1rem; height: 1rem; }
    .countdown {
      margin-top: 1rem;
      font-size: 0.75rem;
      color: #94a3b8;
    }
    .footer {
      margin-top: 1rem;
      text-align: center;
      font-size: 0.625rem;
      color: #94a3b8;
      line-height: 1.6;
    }
    @media (prefers-reduced-motion: reduce) {
      .icon-wrap::after { animation: none; }
    }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="card">
      <div class="accent"></div>
      <div class="body">
        <div class="icon-wrap" aria-hidden="true">
          <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
            <polyline points="22 4 12 14.01 9 11.01"/>
          </svg>
        </div>
        <h1>Payment Successful!</h1>
        <p class="lead">
          Your subscription is now active. You have full access to all the features included in your plan.
        </p>

        <div class="details">
          <div class="details-head">
            <span class="badge" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="20 6 9 17 4 12"/>
              </svg>
            </span>
            <span class="details-title">Subscription Active</span>
          </div>
          <ul>
            <li><span class="dot"></span>Access to all case management tools</li>
            <li><span class="dot"></span>AI-powered legal analysis</li>
            <li><span class="dot"></span>Secure document management</li>
            <li><span class="dot"></span>POPIA-compliant data protection</li>
          </ul>
        </div>

        <a class="btn" href="/">
          Go to Dashboard
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <line x1="5" y1="12" x2="19" y2="12"/>
            <polyline points="12 5 19 12 12 19"/>
          </svg>
        </a>

        <p class="countdown">Auto-redirecting to your dashboard in 5 seconds&hellip;</p>
      </div>
    </div>
    <p class="footer">
      A confirmation email has been sent to your registered address.<br />
      Powered by <strong>PayFast</strong> &middot; Secure South African Payments
    </p>
  </div>
</body>
</html>`;

  return new NextResponse(html, {
    status: 200,
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });
}
