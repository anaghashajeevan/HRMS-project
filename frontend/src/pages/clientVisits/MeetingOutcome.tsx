import { CircleDot, ExternalLink, FileCheck2, FilePen } from 'lucide-react';
import type { ClientVisit } from '../../api/clientVisits';

export function NotesBadge({ visit }: { visit: ClientVisit }) {
  if (visit.status !== 'APPROVED' || !visit.meeting_outcome) {
    return null;
  }

  if (visit.meeting_outcome.notes_status === 'APPROVED') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
        <FileCheck2 className="h-3 w-3" />
        Notes
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700 ring-1 ring-amber-200">
      <FilePen className="h-3 w-3" />
      Notes: Draft
    </span>
  );
}

export function MeetingOutcomePanel({ visit }: { visit: ClientVisit }) {
  if (visit.status !== 'APPROVED') {
    return null;
  }

  const outcome = visit.meeting_outcome;
  if (!outcome) {
    return <p className="mt-4 text-xs italic text-slate-400">No meeting notes recorded. Notes are optional.</p>;
  }

  const isDraft = outcome.notes_status === 'DRAFT';

  return (
    <div className="mt-4 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h4 className="text-sm font-bold text-slate-900">Meeting outcome</h4>
          {outcome.has_content && (
            <p className="text-xs text-slate-500">
              {outcome.approved_by_name
                ? `Approved in Scribe by ${outcome.approved_by_name}`
                : 'Approved in Scribe'}
              {outcome.approved_at ? ` · ${new Date(outcome.approved_at).toLocaleString()}` : ''}
            </p>
          )}
        </div>
        {outcome.scribe_url && (
          <a
            href={outcome.scribe_url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 hover:underline"
          >
            Open in Scribe
            <ExternalLink className="h-3 w-3" />
          </a>
        )}
      </div>

      {isDraft && !outcome.has_content && (
        <p className="text-sm text-slate-500">Notes are being prepared in Scribe.</p>
      )}

      {isDraft && outcome.has_content && (
        <div className="rounded-lg bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
          Revision in progress in Scribe — showing last approved notes.
        </div>
      )}

      {outcome.has_content && (
        <>
          {outcome.summary && (
            <div>
              <p className="mb-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">Summary</p>
              <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700">{outcome.summary}</p>
            </div>
          )}

          {outcome.decisions && outcome.decisions.length > 0 && (
            <div>
              <p className="mb-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">Decisions</p>
              <ul className="list-disc space-y-1 pl-5 text-sm text-slate-700">
                {outcome.decisions.map((decision, idx) => (
                  <li key={idx}>{decision}</li>
                ))}
              </ul>
            </div>
          )}

          {outcome.action_items && outcome.action_items.length > 0 && (
            <div>
              <p className="mb-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">Action items</p>
              <ul className="space-y-1.5">
                {outcome.action_items.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2 text-sm text-slate-700">
                    <CircleDot className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-500" />
                    <span>
                      {item.text}
                      {item.owner && <span className="text-xs text-slate-500"> · {item.owner}</span>}
                      {item.due && (
                        <span className="ml-1 rounded bg-white px-1.5 py-0.5 text-[11px] text-slate-600 ring-1 ring-slate-200">
                          Due {item.due}
                        </span>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {outcome.attendees_present && outcome.attendees_present.length > 0 && (
            <div>
              <p className="mb-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">Attendees present</p>
              <div className="flex flex-wrap gap-1.5">
                {outcome.attendees_present.map((name, idx) => (
                  <span
                    key={idx}
                    className="rounded-full bg-white px-2.5 py-1 text-xs text-slate-700 ring-1 ring-slate-200"
                  >
                    {name}
                  </span>
                ))}
              </div>
            </div>
          )}

          {outcome.narrative && (
            <details>
              <summary className="cursor-pointer text-xs font-semibold text-indigo-700">Read full notes</summary>
              <div className="mt-2 max-h-80 overflow-y-auto whitespace-pre-line text-sm text-slate-700">
                {outcome.narrative}
              </div>
            </details>
          )}
        </>
      )}
    </div>
  );
}
