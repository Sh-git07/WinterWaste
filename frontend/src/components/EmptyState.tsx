import { Inbox } from 'lucide-react';

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-[#D8CCB8] bg-white/70 px-6 py-12 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F1E9DC] text-[#52796F]">
        <Inbox className="h-6 w-6" />
      </div>
      <h3 className="font-display text-lg font-semibold text-[#1A261F]">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-[#5A6760]">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
