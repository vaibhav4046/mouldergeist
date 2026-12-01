import { Banner } from "@/components/banner";

export default function Home() {
  return (
    <main className="mx-auto max-w-2xl space-y-6 p-6">
      <h1 className="text-3xl font-semibold">Mouldergeist</h1>
      <p>Scaffold only. The map, the ghost and the evidence pack arrive in later pull requests.</p>
      <Banner />
    </main>
  );
}
