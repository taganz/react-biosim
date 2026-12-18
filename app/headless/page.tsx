import { Metadata } from "next";
import HeadlessHeader from "@/components/headless/HeadlessHeader";
import HeadlessLauncher from "@/components/headless/HeadlessLauncherClient";

export const metadata: Metadata = {
  title: "Headless launcher · react-biosim",
  description: "Runs several seeds of a simulation at once in the browser, without drawing, until a target or a limit.",
};

export default function HeadlessPage() {
  return (
    <main className="min-h-screen bg-grey-dark text-white">
      <div className="section-container flex flex-col gap-6 pt-6 pb-24">
        <HeadlessHeader />
        <HeadlessLauncher />
      </div>
    </main>
  );
}
