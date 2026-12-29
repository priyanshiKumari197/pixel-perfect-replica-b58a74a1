import { ACTION_LABELS, formatDateTime } from "@/lib/kyc/labels";
import type { AuditEvent } from "@/lib/kyc/types";

const ACTORS = { customer: "Customer", reviewer: "Reviewer", system: "System" };

export function AuditTimeline({ events }: { events: AuditEvent[] }) {
  if (events.length === 0) return <p className="text-muted-foreground">Nothing has happened yet.</p>;
  return (
    <ol className="space-y-0">
      {events.map((event) => (
        <li key={event.id} className="relative border-l pb-5 pl-5 last:border-transparent last:pb-0">
          <span className="absolute -left-[5px] top-1.5 size-[9px] rounded-full bg-primary ring-4 ring-card" aria-hidden="true" />
          <p className="font-medium leading-snug">{ACTION_LABELS[event.action] ?? event.action}</p>
          <p className="text-sm text-muted-foreground">
            {event.actorLabel ?? ACTORS[event.actorRole]}, {formatDateTime(event.createdAt)}
          </p>
          {event.note && <p className="mt-1.5 rounded-md bg-muted px-3 py-2 text-sm">{event.note}</p>}
        </li>
      ))}
    </ol>
  );
}
