import "./copyable-text.css";
import { Check, CircleAlert, Copy } from "lucide-react";
import { tr } from "./i18n";
import { ticketBranchName, ticketCommitMessage, ticketMarkdownLink } from "./ticketSnippets";
import { useCopyFeedback } from "./useCopyFeedback";

function SnippetButton({ label, value }: { label: string; value: string }) {
  const feedback = useCopyFeedback(value);
  const Icon = feedback.status === "copied" ? Check : feedback.status === "error" ? CircleAlert : Copy;
  const state = feedback.status === "copied" ? tr("common:copied") : feedback.status === "error" ? tr("common:clipboard") : "";
  return (
    <span className="ticket-copy-item">
      <button type="button" className="ticket-copy-button" title={value} data-copy-state={feedback.status} onClick={() => void feedback.copy()}>
        <Icon aria-hidden="true" />
        {label}
      </button>
      <span className="copy-announcement" role="status" aria-live="polite">{state}</span>
    </span>
  );
}

export function TicketCopyActions({ ticket, site }: { ticket: { key: string; title: string; kind?: string }; site?: string }) {
  const markdown = ticketMarkdownLink(ticket, site ?? "");
  return (
    <div className="ticket-copy" role="group" aria-label={tr("ticket:copyGroup")}>
      <SnippetButton label={tr("ticket:copyKey")} value={ticket.key} />
      <SnippetButton label={tr("ticket:copyBranch")} value={ticketBranchName(ticket)} />
      <SnippetButton label={tr("ticket:copyCommit")} value={ticketCommitMessage(ticket)} />
      {markdown && <SnippetButton label={tr("ticket:copyMarkdown")} value={markdown} />}
    </div>
  );
}
