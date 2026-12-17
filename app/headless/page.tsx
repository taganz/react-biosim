import { Metadata } from "next";
import Link from "next/link";
import HeadlessLauncher from "@/components/headless/HeadlessLauncherClient";

export const metadata: Metadata = {
  title: "Headless launcher · react-biosim",
  description: "Runs several seeds of a simulation at once in the browser, without drawing, until a target or a limit.",
};

export default function HeadlessPage() {
  return (
    <main className="min-h-screen bg-grey-dark text-white">
      <div className="section-container flex flex-col gap-6 pt-6 pb-24">
        <header className="flex flex-col gap-2">
          <h1 className="text-3xl font-bold">Headless launcher</h1>
          <p className="max-w-3xl">
            Runs a simulation with several seeds at once, without drawing, as fast as this computer allows: the
            headless runner (<code>npm run sim</code>) in the browser. Each seed runs in its own thread until it
            reaches the target, stalls or uses up its generations. Keep this tab visible while it runs: browsers
            slow down hidden tabs. Then open any result in the <Link href="/" className="underline">simulator</Link> or
            download its files. <a href="https://github.com/taganz/react-biosim/blob/main/docs/user/headless-launcher.md"
              target="_blank" rel="noopener" className="underline">Help</a>
          </p>
        </header>
        <HeadlessLauncher />
      </div>
    </main>
  );
}
