import { redirect } from 'next/navigation';

/**
 * Legacy route guard.
 *
 * /sign-up used to be a Clerk-hosted signup form. The platform now uses local
 * JWT auth (LoginScreen on the landing page); the leftover Clerk page crashed
 * with "useSession can only be used within the <ClerkProvider />" (QA finding).
 * Redirect direct URL entries to the landing page where the real signup
 * funnel (Get Started / Free AI Intake) lives.
 */
export default function SignUpPage() {
  redirect('/?auth=signup');
}
