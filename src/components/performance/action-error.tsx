import { AlertCircle } from "lucide-react";

export function ActionError({ error }: { error: Error | null }) {
  if (!error) return null;
  return (
    <div role="alert" className="flex items-start gap-3 rounded-lg border border-status-red/40 bg-status-red/10 p-4 text-sm font-medium text-status-red">
      <AlertCircle className="mt-0.5 size-5 shrink-0" />
      <span>{error.message}</span>
    </div>
  );
}
