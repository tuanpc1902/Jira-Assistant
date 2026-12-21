import { tr } from "./i18n";
import { CopyableCode } from "./CopyableText";
import { gitBranchName, gitCheckoutCommand, gitCommitMessage, type GitTicket } from "./gitNaming";

export function TicketGitPanel({ ticket }: { ticket: GitTicket }) {
  const rows = [
    ["ticket:gitBranch", gitBranchName(ticket)],
    ["ticket:gitCheckout", gitCheckoutCommand(ticket)],
    ["ticket:gitCommit", gitCommitMessage(ticket)],
  ].filter(([, value]) => value);
  if (!rows.length) return null;
  return (
    <section className="ticket-git" aria-labelledby="ticket-git-heading">
      <h2 id="ticket-git-heading">{tr("ticket:gitTitle")}</h2>
      <dl>
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt>{tr(label)}</dt>
            <dd>
              <CopyableCode block>{value}</CopyableCode>
            </dd>
          </div>
        ))}
      </dl>
      <small>{tr("ticket:gitHint")}</small>
    </section>
  );
}
