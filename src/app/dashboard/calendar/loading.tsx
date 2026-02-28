import { Loader2 } from "lucide-react";

export default function CalendarLoading() {
  return (
    <div className="flex h-[calc(100vh-3.5rem)] items-center justify-center">
      <Loader2 className="size-6 animate-spin text-zinc-400" />
    </div>
  );
}
