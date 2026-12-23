import "./copyable-text.css";
import { Check, CircleAlert, Copy } from "lucide-react";
import { language, tr } from "./i18n";
import { codingPrompt } from "./codingPrompt";
import { gitBranchName, gitCommitMessage } from "./gitNaming";
import { ticketMarkdownLink } from "./ticketSnippets";
import { useCopyFeedback } from "./useCopyFeedback";

function SnippetButton({ label, value, hint = value }: { label: string; value: string; hint?: string }) {
  const feedback = useCopyFeedback(value);
  const Icon = feedback.status === "copied" ? Check : feedback.status === "error" ? CircleAlert : Copy;
  const state = feedback.status === "copied" ? tr("common:copied") : feedback.status === "error" ? tr("common:clipboard") : "";
  return (
    <span className="ticket-copy-item">
      <button type="button" className="ticket-copy-button" title={hint} data-copy-state={feedback.status} onClick={() => void feedback.copy()}>
        <Icon aria-hidden="true" />
        {label}
      </button>
      <span className="copy-announcement" role="status" aria-live="polite">{state}</span>
    </span>
  );
}

export function TicketCopyActions({ ticket, site, comments }: {
  ticket: { key: string; title: string; kind?: string; status?: string; description?: unknown };
  site?: string;
  comments: number;
}) {
  const branch = gitBranchName(ticket);
  const commit = gitCommitMessage(ticket);
  const markdown = ticketMarkdownLink(ticket, site ?? "");
  return (
    <div className="ticket-copy" role="group" aria-label={tr("ticket:copyGroup")}>
      <SnippetButton label={tr("ticket:copyKey")} value={ticket.key} />
      {branch && <SnippetButton label={tr("ticket:copyBranch")} value={branch} />}
      {commit && <SnippetButton label={tr("ticket:copyCommit")} value={commit} />}
      {markdown && <SnippetButton label={tr("ticket:copyMarkdown")} value={markdown} />}
      <SnippetButton label={tr("ticket:copyPrompt")} hint={tr("ticket:copyPromptHint")}
        value={codingPrompt(ticket, { site, language, comments })} />
    </div>
  );
}
