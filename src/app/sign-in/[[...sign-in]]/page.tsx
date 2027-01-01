import { redirect } from 'next/navigation';

/**
 * Legacy route guard — /sign-in was a Clerk-hosted sign-in form; the platform
 * now uses local JWT auth via LoginScreen on the landing page. Redirect
 * direct URL entries there instead of rendering the removed Clerk component.
 */
export default function SignInPage() {
  redirect('/?auth=login');
}
