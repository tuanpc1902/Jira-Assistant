import type { ReactNode } from "react";
import type { Field } from "../shared/tickets";
import { tr } from "./i18n";
import { fmt } from "./model";
import { JiraContent } from "./ticketFields";
import type { Detail } from "./ticketTypes";

const hours = (value?: number) => (value == null ? "-" : fmt(value));

export function TicketOverview({
  data,
  activity,
  renderField,
  fields,
  extra,
}: {
  data: Detail;
  activity: ReactNode;
  fields: Field[];
  renderField: (field: Field) => ReactNode;
  extra?: ReactNode;
}) {
  return (
    <div className="ticket-overview">
      <div className="ticket-overview-main">
        <section className="ticket-overview-description">
          <h2>{tr("ticket:description")}</h2>
          {fields.some((field) => field.id === "description") ? (
            renderField(fields.find((field) => field.id === "description")!)
          ) : data.description ? (
            <JiraContent value={data.description} />
          ) : (
            <p>{tr("ticket:empty")}</p>
          )}
        </section>
        {activity}
      </div>
      <aside className="ticket-overview-sidebar" aria-labelledby="ticket-details-heading">
        <h2 id="ticket-details-heading">{tr("ticket:details")}</h2>
        <dl className="ticket-info ticket-overview-metadata">
          {[
            ["project", tr("ticket:project"), data.project],
            ["issuetype", tr("ticket:type"), data.kind],
            ["assignee", tr("ticket:assignee"), data.assignee],
            ["reporter", tr("ticket:reporter"), data.reporter],
            ["parent", tr("ticket:parent"), data.parent],
            [
              "timeoriginalestimate",
              tr("ticket:original"),
              hours(data.estimate),
            ],
            ["timespent", tr("ticket:spent"), hours(data.spent)],
            ["timeestimate", tr("ticket:remaining"), hours(data.remaining)],
            [
              "created",
              tr("ticket:created"),
              data.created &&
                new Date(data.created).toLocaleDateString(
                  document.documentElement.lang,
                ),
            ],
            [
              "components",
              tr("ticket:components"),
              data.components?.join(", "),
            ],
            ["labels", tr("ticket:labels"), data.labels?.join(", ")],
            ["fixVersions", tr("ticket:versions"), data.versions?.join(", ")],
            [
              "updated",
              tr("ticket:updated"),
              data.updated &&
                new Date(data.updated).toLocaleString(
                  document.documentElement.lang,
                ),
            ],
          ].map(([id, label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>
                {fields.find((field) => field.id === id)
                  ? renderField(fields.find((field) => field.id === id)!)
                  : value || "-"}
              </dd>
            </div>
          ))}
          {fields
            .filter(
              (field) =>
                ![
                  "summary",
                  "description",
                  "project",
                  "issuetype",
                  "assignee",
                  "reporter",
                  "parent",
                  "timeoriginalestimate",
                  "timespent",
                  "timeestimate",
                  "components",
                  "labels",
                  "fixVersions",
                  "created",
                  "updated",
                ].includes(field.id),
            )
            .map((field) => (
              <div key={field.id}>
                <dt>{field.name}</dt>
                <dd>{renderField(field)}</dd>
              </div>
            ))}
        </dl>
        {extra}
      </aside>
    </div>
  );
}
