import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Terms of Service — qcal",
  description: "Terms of service for using qcal.",
};

export default function TermsOfServicePage() {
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
        <h1 className="text-3xl font-bold tracking-tight">Terms of Service</h1>
        <p className="mt-2 text-sm text-zinc-500">
          Last updated: February 27, 2026
        </p>

        <div className="mt-10 space-y-8 text-zinc-700 dark:text-zinc-300">
          <section>
            <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
              What qcal is
            </h2>
            <p className="mt-2 leading-relaxed">
              qcal is a scheduling service that lets you create booking pages,
              share your availability, and let people book meetings with you.
              It connects to your Google Calendar to manage events.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
              Your account
            </h2>
            <p className="mt-2 leading-relaxed">
              You sign in using your Google account. You&apos;re responsible for
              maintaining the security of your account. We&apos;re not liable
              for any loss or damage from your failure to keep your account
              secure.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
              How you can use qcal
            </h2>
            <p className="mt-2 leading-relaxed">You agree to:</p>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              <li>Use qcal only for lawful purposes.</li>
              <li>Not abuse, disrupt, or interfere with the service.</li>
              <li>Not use qcal to send spam or unsolicited messages.</li>
              <li>
                Not attempt to access other users&apos; accounts or data.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
              Your data
            </h2>
            <p className="mt-2 leading-relaxed">
              You own your data. We don&apos;t use it for anything other than
              providing the qcal service. See our{" "}
              <Link
                href="/privacy"
                className="underline underline-offset-2"
              >
                Privacy Policy
              </Link>{" "}
              for details on how we handle your information.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
              Google Calendar access
            </h2>
            <p className="mt-2 leading-relaxed">
              By using qcal, you authorize us to access your Google Calendar to
              read your availability and create or modify events related to
              bookings made through qcal. We only use this access to deliver the
              scheduling service. You can revoke this access at any time through
              your{" "}
              <a
                href="https://myaccount.google.com/permissions"
                className="underline underline-offset-2"
                target="_blank"
                rel="noopener noreferrer"
              >
                Google Account permissions
              </a>
              .
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
              Service availability
            </h2>
            <p className="mt-2 leading-relaxed">
              We do our best to keep qcal running reliably, but we don&apos;t
              guarantee 100% uptime. We&apos;re not liable for any missed
              bookings or scheduling conflicts that may result from service
              interruptions.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
              Limitation of liability
            </h2>
            <p className="mt-2 leading-relaxed">
              qcal is provided &ldquo;as is&rdquo; without warranties of any
              kind. To the fullest extent permitted by law, we are not liable for
              any indirect, incidental, or consequential damages arising from
              your use of the service.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
              Termination
            </h2>
            <p className="mt-2 leading-relaxed">
              You can stop using qcal at any time by revoking Google access and
              requesting data deletion. We may also suspend or terminate accounts
              that violate these terms.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
              Changes to these terms
            </h2>
            <p className="mt-2 leading-relaxed">
              We may update these terms from time to time. If we make meaningful
              changes, we&apos;ll update the date at the top. Continued use of
              qcal after changes constitutes acceptance.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
              Contact
            </h2>
            <p className="mt-2 leading-relaxed">
              Questions? Reach out at{" "}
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
