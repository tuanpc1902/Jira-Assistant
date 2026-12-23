import test from 'node:test';
import assert from 'node:assert/strict';
import { exportSummaryMarkdown, fitSummarySources, parseSummaryDraft, parseSummarySources, summarySources, validateSummary } from '../shared/aiSummary.ts';
const sources = summarySources({key:'A-1',title:'Title',status:'Open'}, [{id:'1',author:'A',created:'2026-12-21',body:'hello'}, {id:'2',author:'B',created:'2026-12-20',body:'secret',visibility:{type:'group',value:'private'}}]);
assert.equal(sources.length,2);
assert.equal(JSON.stringify(sources).includes('secret'), false);
const output = {currentState:[{text:'Open',sources:['ticket']}],timeline:[{text:'hello',sources:['comment-1'],date:'2026-12-21'}],decisions:[],blockers:[],nextActions:[],unknowns:['Owner unknown']};
assert.equal(validateSummary(JSON.stringify(output),JSON.stringify(sources)),true);
output.timeline[0].date='2020-01-01';
assert.equal(validateSummary(JSON.stringify(output),JSON.stringify(sources)),false);
output.timeline=[]; output.currentState[0].sources=['invented'];
assert.equal(validateSummary(JSON.stringify(output),JSON.stringify(sources)),false);
assert.equal(validateSummary('{}','bad'),false);

assert.equal(parseSummarySources('[{"id":"x","content":"ok"},{"id":"x","content":"duplicate"}]'),null);
assert.equal(parseSummarySources('[{"id":"x","content":"ok","date":"invalid"}]'),null);
assert.equal(parseSummarySources('[{"id":"x","content":""}]'),null);
const fitted = fitSummarySources([{id:'ticket', content:'"\\'.repeat(10000)}],1000);
assert.ok(JSON.stringify(fitted).length <= 1000);
assert.ok(parseSummarySources(JSON.stringify(fitted)));
assert.equal(validateSummary('{"currentState":[null]}',JSON.stringify(sources)),false);

const validDraft = parseSummaryDraft(JSON.stringify({currentState:[{text:'<script>',sources:['ticket']}],timeline:[],decisions:[],blockers:[],nextActions:[],unknowns:['Not verified']}),JSON.stringify(sources));
assert.ok(validDraft);
const markdown = exportSummaryMarkdown(validDraft,{currentState:'State',timeline:'Timeline',decisions:'Decisions',blockers:'Blockers',nextActions:'Next',unknowns:'Unknown'});
assert.ok(markdown.includes('\\<script\\>'));
assert.ok(markdown.includes('[ticket]'));
test('a comment without text does not block the other sources', () => {
  const image = { type: 'doc', content: [{ type: 'mediaSingle', content: [{ type: 'media', attrs: { id: 'a' } }] }] };
  const loaded = summarySources({ key: 'A-1', title: 'Title', status: 'Open' }, [{ id: '1', author: 'A', created: '2026-12-21', body: image }, { id: '2', author: 'B', created: '2026-12-20', body: 'hello' }]);
  assert.deepEqual(loaded.map(source => source.id), ['ticket', 'comment-2']);
  assert.ok(parseSummarySources(JSON.stringify(loaded)));
});
