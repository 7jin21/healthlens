import { AppNav } from "@/components/AppNav";

export default function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-dvh md:flex">
      <AppNav />
      <main className="min-w-0 flex-1 pb-24 md:pb-10">
        <div className="mx-auto w-full max-w-5xl px-4 pt-6 md:px-8 md:pt-8">
          {children}
        </div>
      </main>
    </div>
  );
}
