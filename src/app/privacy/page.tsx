import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy — qcal",
  description: "How qcal handles your data.",
};

export default function PrivacyPolicyPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b">
        <div className="mx-auto flex h-14 max-w-5xl items-center px-6">
          <Link href="/" className="text-xl font-bold tracking-tight">
            qcal
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-16">
        <h1 className="text-3xl font-bold tracking-tight">Privacy Policy</h1>
        <p className="mt-2 text-sm text-zinc-500">
          Last updated: February 27, 2026
        </p>

        <div className="mt-10 space-y-8 text-zinc-700 dark:text-zinc-300">
          <section>
            <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
              The short version
            </h2>
            <p className="mt-2 leading-relaxed">
              We don&apos;t use your data for anything other than running qcal.
              We don&apos;t sell it, we don&apos;t share it with advertisers, and
              we don&apos;t train AI models on it. Your data is yours.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
              What we collect
            </h2>
            <p className="mt-2 leading-relaxed">
              When you sign in with Google, we receive your name, email address,
              and profile picture. We also request access to your Google Calendar
              so we can check your availability and create booking events on your
              behalf.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
              How we use it
            </h2>
            <p className="mt-2 leading-relaxed">
              We use your information solely to provide the qcal scheduling
              service. Specifically:
            </p>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              <li>
                Your name and email identify your account and appear on your
                booking pages.
              </li>
              <li>
                Your Google Calendar data is read to determine your availability
                and to create events when someone books a meeting with you.
              </li>
              <li>
                OAuth tokens are stored encrypted and are only used to
                communicate with Google&apos;s APIs on your behalf.
              </li>
            </ul>
            <p className="mt-3 leading-relaxed">
              That&apos;s it. No analytics profiling, no ad targeting, no
              secondary use of any kind.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
              Data storage and security
            </h2>
            <p className="mt-2 leading-relaxed">
              Your data is stored securely in our database. OAuth tokens are
              encrypted at rest. All connections to our service use HTTPS. We
              follow industry-standard practices to protect your information.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
              Third-party services
            </h2>
            <p className="mt-2 leading-relaxed">
              We integrate with Google Calendar to provide our core scheduling
              functionality. We do not share your data with any other third
              parties.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
              Data deletion
            </h2>
            <p className="mt-2 leading-relaxed">
              You can revoke qcal&apos;s access to your Google account at any
              time through your{" "}
              <a
                href="https://myaccount.google.com/permissions"
                className="underline underline-offset-2"
                target="_blank"
                rel="noopener noreferrer"
              >
                Google Account permissions
              </a>
              . If you&apos;d like us to delete all of your data, contact us and
              we&apos;ll take care of it promptly.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
              Changes to this policy
            </h2>
            <p className="mt-2 leading-relaxed">
              If we make meaningful changes to this policy, we&apos;ll update
              the date at the top. We encourage you to check back occasionally.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
              Contact
            </h2>
            <p className="mt-2 leading-relaxed">
              Questions about this policy? Reach out at{" "}
              <a
                href="mailto:support@qcal.app"
                className="underline underline-offset-2"
              >
                support@qcal.app
              </a>
              .
            </p>
          </section>
        </div>
      </main>

      <footer className="border-t px-6 py-6">
        <div className="mx-auto flex max-w-5xl items-center justify-between">
          <span className="text-sm text-zinc-500">qcal</span>
          <div className="flex gap-4">
            <Link
              href="/privacy"
              className="text-sm text-zinc-500 underline underline-offset-2"
            >
              Privacy
            </Link>
            <Link
              href="/terms"
              className="text-sm text-zinc-500 underline underline-offset-2"
            >
              Terms
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
