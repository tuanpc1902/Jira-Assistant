import assert from 'node:assert/strict';
import test from 'node:test';
import { parseHandoverDraft, exportHandoverMarkdown } from '../shared/handoverDraft.ts';
test('reject fabricated source IDs and unsourced facts; escape exported Markdown', () => {
 const sources = [{ id: 'S1', text: 'requested change' }];
 const draft = { sections: [{ title: 'Changes', items: [{ text: '<script>\n# title', kind: 'fact', sources: ['S1'] }] }] };
 assert.ok(parseHandoverDraft(JSON.stringify(draft), sources));
 assert.match(exportHandoverMarkdown(draft as never), /\\<script\\>/);
 draft.sections[0].items[0].sources = ['FAKE'];
 assert.equal(parseHandoverDraft(JSON.stringify(draft), sources), undefined);
 draft.sections[0].items[0].sources = [];
 assert.equal(parseHandoverDraft(JSON.stringify(draft), sources), undefined);
 assert.equal(parseHandoverDraft('{', sources), undefined);
});
