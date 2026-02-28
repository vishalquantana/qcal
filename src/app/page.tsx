import Link from "next/link";
import { Calendar, Users, Clock, ArrowRight } from "lucide-react";

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col">
      {/* Nav */}
      <header className="border-b">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-6">
          <span className="text-xl font-bold tracking-tight">qcal</span>
          <div className="flex items-center gap-4">
            <Link
              href="/login"
              className="text-sm font-medium text-zinc-600 transition-colors hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
            >
              Sign in
            </Link>
            <Link
              href="/login"
              className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              Get Started
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="flex flex-1 flex-col items-center justify-center px-6 py-24 text-center">
        <h1 className="max-w-2xl text-4xl font-bold tracking-tight sm:text-5xl">
          Group scheduling
          <br />
          made simple
        </h1>
        <p className="mt-6 max-w-lg text-lg text-zinc-600 dark:text-zinc-400">
          Create branded booking pages, share your availability, and let clients
          pick a time that works for everyone on your team.
        </p>
        <div className="mt-10 flex gap-4">
          <Link
            href="/login"
            className="inline-flex items-center gap-2 rounded-md bg-zinc-900 px-6 py-3 text-sm font-medium text-white transition-colors hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            Get Started Free
            <ArrowRight className="size-4" />
          </Link>
        </div>
      </section>

      {/* Features */}
      <section className="border-t bg-zinc-50 px-6 py-20 dark:bg-zinc-950">
        <div className="mx-auto max-w-5xl">
          <h2 className="text-center text-2xl font-bold tracking-tight">
            Everything you need
          </h2>
          <p className="mt-3 text-center text-zinc-600 dark:text-zinc-400">
            Set up your booking page in minutes, not hours.
          </p>
          <div className="mt-12 grid gap-8 sm:grid-cols-3">
            <div className="flex flex-col items-center text-center">
              <div className="flex size-12 items-center justify-center rounded-lg bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900">
                <Calendar className="size-6" />
              </div>
              <h3 className="mt-4 text-lg font-semibold">Branded Booking Pages</h3>
              <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
                Customize colors, logos, and welcome text. Your booking page, your
                brand.
              </p>
            </div>
            <div className="flex flex-col items-center text-center">
              <div className="flex size-12 items-center justify-center rounded-lg bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900">
                <Users className="size-6" />
              </div>
              <h3 className="mt-4 text-lg font-semibold">Team Scheduling</h3>
              <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
                Invite team members and find availability across multiple
                calendars automatically.
              </p>
            </div>
            <div className="flex flex-col items-center text-center">
              <div className="flex size-12 items-center justify-center rounded-lg bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900">
                <Clock className="size-6" />
              </div>
              <h3 className="mt-4 text-lg font-semibold">Google Calendar Sync</h3>
              <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
                Connected to Google Calendar. Bookings create events
                automatically with zero double-bookings.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="px-6 py-20">
        <div className="mx-auto max-w-3xl">
          <h2 className="text-center text-2xl font-bold tracking-tight">
            How it works
          </h2>
          <div className="mt-12 space-y-8">
            {[
              {
                step: "1",
                title: "Create a project",
                desc: "Set your durations, timezone, and working hours.",
              },
              {
                step: "2",
                title: "Share your link",
                desc: "Send your branded booking page URL to clients.",
              },
              {
                step: "3",
                title: "Get booked",
                desc: "Clients pick a time, and it appears on your Google Calendar.",
              },
            ].map((item) => (
              <div key={item.step} className="flex gap-4">
                <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-sm font-bold text-white dark:bg-zinc-100 dark:text-zinc-900">
                  {item.step}
                </div>
                <div>
                  <h3 className="font-semibold">{item.title}</h3>
                  <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
                    {item.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="border-t bg-zinc-50 px-6 py-16 text-center dark:bg-zinc-950">
        <h2 className="text-2xl font-bold tracking-tight">
          Ready to simplify your scheduling?
        </h2>
        <p className="mt-3 text-zinc-600 dark:text-zinc-400">
          Free to get started. No credit card required.
        </p>
        <Link
          href="/login"
          className="mt-8 inline-flex items-center gap-2 rounded-md bg-zinc-900 px-6 py-3 text-sm font-medium text-white transition-colors hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
        >
          Get Started
          <ArrowRight className="size-4" />
        </Link>
      </section>

      {/* Footer */}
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
