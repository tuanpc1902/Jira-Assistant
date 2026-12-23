import assert from 'node:assert/strict';
import test from 'node:test';
import {
  defaultCommentReviewOptions, prepareCommentReview, reviewAiComment, resolveCommentCommands,
  parseCommentReviewResult, validateCommentReviewResult, type CommentReviewRequest, type CommentReviewResult,
} from '../shared/aiCommentReview.ts';

function request(content: string, options = defaultCommentReviewOptions): CommentReviewRequest {
  const value = prepareCommentReview('jira', content, options);
  assert.ok(!('error' in value));
  return value;
}
function response(text: string, overrides: Partial<CommentReviewResult> = {}): CommentReviewResult {
  return {
    status: 'improvement', detectedLanguage: 'en', outputLanguage: 'en',
    variants: [{ id: 'recommended', type: 'recommended', text }], recommendedVariantId: 'recommended',
    findings: [], warnings: [], clarificationQuestions: [],
    translation: { variantId: 'recommended', language: 'vi', text }, ...overrides,
  };
}

test('structured English review sends only the approved masked draft and settings', async t => {
  const draft = 'I tested on https://internal.example.test/users. Please confirm.';
  const text = 'I tested it on https://[HOST]/users. Please confirm.';
  let message = JSON.stringify(response(text));
  const fetch = t.mock.method(globalThis, 'fetch', async (_url: string, _init: RequestInit) =>
    Response.json({ stop_reason: 'end_turn', content: [{ type: 'text', text: message }] }));
  const result = await reviewAiComment('claude', 'test-key', 'claude-example', 'confirmation', draft);
  assert.deepEqual(result, { text, review: response(text) });
  const [url, options] = fetch.mock.calls[0].arguments;
  assert.equal(url, 'https://api.anthropic.com/v1/messages');
  assert.equal(options.credentials, 'omit');
  const body = JSON.parse(String(options.body));
  assert.match(body.system, /Preserve exactly what is or is not confirmed/);
  assert.match(body.system, /Do not add evidence, commitments, approvals/);
  assert.deepEqual(JSON.parse(body.messages[0].content), {
    context: 'confirmation', content: 'I tested on https://[HOST]/users. Please confirm.', options: defaultCommentReviewOptions,
  });
  assert.equal(body.tools, undefined);
  message = '';
  assert.deepEqual(await reviewAiComment('claude', 'test-key', 'claude-example', 'jira', draft), { error: 'aiProvider:noReview' });
  assert.deepEqual(await reviewAiComment('claude', 'test-key', 'claude-example', 'slack', '  '), { error: 'aiProvider:invalidContent' });
  assert.equal(fetch.mock.callCount(), 2);
});

test('grammar errors and optional alternatives are represented independently', () => {
  const draft = 'It somethime happen.';
  const value = response('The issue occurs intermittently.', {
    status: 'correction',
    variants: [
      { id: 'recommended', type: 'recommended', text: 'The issue occurs intermittently.' },
      { id: 'correction', type: 'correction', text: 'It sometimes happens.' },
    ],
    findings: [
      { category: 'spelling', severity: 'error', original: 'somethime', suggestion: 'sometimes', explanation: 'Sai chính tả.' },
      { category: 'grammar', severity: 'error', original: 'happen', suggestion: 'happens', explanation: 'Chia động từ.' },
    ],
    translation: { variantId: 'recommended', language: 'vi', text: 'Sự cố xảy ra không liên tục.' },
  });
  assert.deepEqual(parseCommentReviewResult(JSON.stringify(value), request(draft)), value);
  const single = parseCommentReviewResult(JSON.stringify(value), request(draft, { ...defaultCommentReviewOptions, includeAlternatives: false }));
  assert.equal(single?.variants.length, 1);
  assert.ok(single?.notices?.includes('alternativesDiscarded'));
});

test('command resolution consumes recognized leading commands only and uses explicit settings', () => {
  const result = resolveCommentCommands('slack', '/worklog /short /formal /2lang\nCompleted the task.', defaultCommentReviewOptions);
  assert.equal(result.context, 'worklog');
  assert.equal(result.content, 'Completed the task.');
  assert.equal(result.options.mode, 'shorten');
  assert.equal(result.options.tone, 'formal');
  assert.equal(result.options.includeTranslation, true);
  assert.equal(resolveCommentCommands('jira', '/api/health check', defaultCommentReviewOptions).content, '/api/health check');
  assert.equal(resolveCommentCommands('jira', 'Run /fix command', defaultCommentReviewOptions).content, 'Run /fix command');
  assert.equal(resolveCommentCommands('jira', '/vi The issue persists.', defaultCommentReviewOptions).options.targetLanguage, 'vi');
  assert.equal(resolveCommentCommands('jira', '/natural It sometimes happens.', defaultCommentReviewOptions).options.tone, 'natural');
});

test('correct and explain modes do not request stylistic variants; invalid input is never truncated', () => {
  for (const mode of ['correct', 'explain'] as const) {
    const value = request('The issue persists.', { ...defaultCommentReviewOptions, mode });
    assert.equal(value.options.includeAlternatives, false);
  }
  assert.deepEqual(prepareCommentReview('jira', 'a'.repeat(4001)), { error: 'aiProvider:invalidContent' });
  assert.deepEqual(prepareCommentReview('invalid', 'hello'), { error: 'aiProvider:invalidContent' });
  assert.deepEqual(prepareCommentReview('jira', 'hello', { ...defaultCommentReviewOptions, mode: 'invalid' }), { error: 'aiProvider:invalidContent' });
  assert.deepEqual(prepareCommentReview('jira', 'hello', { ...defaultCommentReviewOptions, mode: 'refine' }), { error: 'aiProvider:invalidContent' });
});

test('already correct text and explain-only drafts cannot be silently changed', () => {
  const source = 'The issue is under investigation.';
  const correct = response(source, { status: 'correct' });
  assert.ok(parseCommentReviewResult(JSON.stringify(correct), request(source)));
  const preserved = parseCommentReviewResult(JSON.stringify(response('The issue is resolved.', { status: 'correct' })), request(source));
  assert.equal(preserved?.variants[0].text, source);
  assert.equal(preserved?.translation, undefined);
  assert.ok(preserved?.notices?.includes('originalPreserved'));
  const explain = request(source, { ...defaultCommentReviewOptions, mode: 'explain' });
  assert.equal(parseCommentReviewResult(JSON.stringify(response('The issue is resolved.')), explain), null);
});

test('translated output language, original findings and selected recommendation are validated', () => {
  const source = 'Vấn đề vẫn còn tồn tại.';
  const value = response('The issue persists.', { detectedLanguage: 'vi', outputLanguage: 'en', translation: { variantId: 'recommended', language: 'vi', text: source } });
  assert.ok(parseCommentReviewResult(JSON.stringify(value), request(source)));
  assert.equal(parseCommentReviewResult(JSON.stringify({ ...value, outputLanguage: 'vi' }), request(source)), null);
  const missingRef = parseCommentReviewResult(JSON.stringify({ ...value, recommendedVariantId: 'missing' }), request(source));
  assert.equal(missingRef?.recommendedVariantId, 'recommended');
  const missingFinding = parseCommentReviewResult(JSON.stringify({ ...value, findings: [{ category: 'grammar', severity: 'error', original: 'invented', explanation: 'Invalid' }] }), request(source));
  assert.deepEqual(missingFinding?.findings, []);
  assert.ok(missingFinding?.notices?.includes('findingsDiscarded'));
  assert.equal(parseCommentReviewResult(JSON.stringify({ ...value, status: 'ambiguous' }), request(source)), null);
});

test('malformed JSON is rejected while duplicate alternatives and missing translation are omitted', () => {
  const req = request('There is an issue.');
  assert.equal(parseCommentReviewResult('The issue persists.', req), null);
  const missing = parseCommentReviewResult(JSON.stringify(response('There is an issue.', { translation: undefined })), req);
  assert.ok(missing?.notices?.includes('translationUnavailable'));
  const duplicate = parseCommentReviewResult(JSON.stringify(response('There is an issue.', { variants: [
    { id: 'recommended', type: 'recommended', text: 'There is an issue.' },
    { id: 'recommended', type: 'alternative', text: 'An issue exists.' },
  ] })), req);
  assert.equal(duplicate?.variants.length, 1);
  assert.ok(duplicate?.notices?.includes('alternativesDiscarded'));
});

test('masked host placeholders, ticket IDs, environment labels, code and error strings cannot disappear', () => {
  const source = 'I saw ABC-123 in STG, HTTP 400 Bad Request. Check `myFunction()` at https://internal.example.test/path';
  const req = request(source);
  const good = response(req.content);
  assert.ok(parseCommentReviewResult(JSON.stringify(good), req));
  for (const token of ['ABC-123', 'STG', '400 Bad Request', '`myFunction()`', 'https://[HOST]/path']) {
    assert.equal(parseCommentReviewResult(JSON.stringify(response(req.content.replace(token, 'other'))), req), null, token);
  }
  assert.equal(parseCommentReviewResult(JSON.stringify(response(req.content + ' [HOST]')), req), null);
});

test('refinement sends only explicitly approved prior result and instruction, with hostname masking', () => {
  const review = prepareCommentReview('jira', 'Check STG and https://server.example.test/a', {
    ...defaultCommentReviewOptions, mode: 'refine',
    previousResult: 'Please check STG and https://server.example.test/a',
    instruction: 'Mention https://other.example.test/b only if needed.',
  });
  assert.ok(!('error' in review));
  assert.equal(review.options.previousResult, 'Please check STG and https://[HOST]/a');
  assert.equal(review.options.instruction, 'Mention https://[HOST]/b only if needed.');
  assert.ok(!JSON.stringify(review).includes('example.test'));
  assert.ok(parseCommentReviewResult(JSON.stringify(response('Please investigate STG and https://[HOST]/a')), review));
});

test('credential-like input is blocked before provider contact, including refinement text', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => { throw new Error('must not call provider'); });
  assert.deepEqual(await reviewAiComment('claude', 'test-key', 'claude-example', 'jira', 'password=not-a-real-secret'), { error: 'aiProvider:commentSecretDetected' });
  assert.deepEqual(prepareCommentReview('jira', 'Check this issue', {
    ...defaultCommentReviewOptions, mode: 'refine', previousResult: 'Check this issue', instruction: 'api_key=example-only-key',
  }), { error: 'aiProvider:commentSecretDetected' });
  assert.ok(!('error' in prepareCommentReview('jira', 'password=[REDACTED]')));
  assert.equal(fetch.mock.callCount(), 0);
});

test('web adapter passes reviewed options and rejects an invalid refinement before network', async t => {
  const { generateAiCommentReview } = await import('../server/aiProviders.ts');
  const key = process.env.OPENAI_API_KEY, model = process.env.CODEX_MODEL;
  process.env.OPENAI_API_KEY = 'mock-key'; process.env.CODEX_MODEL = 'gpt-default';
  t.after(() => {
    if (key === undefined) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY = key;
    if (model === undefined) delete process.env.CODEX_MODEL; else process.env.CODEX_MODEL = model;
  });
  const review = response('The issue persists.', { translation: undefined });
  const fetch = t.mock.method(globalThis, 'fetch', async (_url: string, _init: RequestInit) =>
    Response.json({ status: 'completed', output: [{ type: 'message', content: [{ type: 'output_text', text: JSON.stringify(review) }] }] }));
  const options = { ...defaultCommentReviewOptions, mode: 'shorten', includeTranslation: false, includeAlternatives: false } as const;
  assert.deepEqual(await generateAiCommentReview('codex', 'gpt-default', 'jira', 'The same issue still persists.', 'gpt-default', options), { text: 'The issue persists.', review: JSON.parse(JSON.stringify(review)) });
  const body = JSON.parse(String(fetch.mock.calls[0].arguments[1].body));
  assert.equal(JSON.parse(body.input).options.mode, 'shorten');
  assert.equal(body.store, false);
  await assert.rejects(generateAiCommentReview('codex', 'gpt-default', 'jira', 'Check this.', 'gpt-default', { ...options, mode: 'refine' }), { message: 'aiProvider:invalidContent' });
  assert.equal(fetch.mock.callCount(), 1);
});


const nicknameDraft = 'Allow users in the login state STEP_CONFIGURE_NICKNAME to configure a nickname.';
const nicknameTranslation = 'Cho phép người dùng ở trạng thái đăng nhập STEP_CONFIGURE_NICKNAME thiết lập biệt danh.';
function nicknameRequest(content = nicknameDraft) {
  const req = prepareCommentReview('slack', content, defaultCommentReviewOptions);
  assert.ok(!('error' in req));
  return req;
}

test('reported Slack draft accepts a correct response even if the provider wraps JSON and formats the identifier', async t => {
  const formatted = nicknameDraft.replace('STEP_CONFIGURE_NICKNAME', '`STEP_CONFIGURE_NICKNAME`');
  const value = response(formatted, {
    status: 'correct',
    variants: [
      { id: 'recommended', type: 'recommended', text: formatted },
      { id: 'alternative', type: 'alternative', text: nicknameDraft },
    ],
    translation: { variantId: 'recommended', language: 'vi', text: nicknameTranslation },
  });
  const modelText = '```json\n' + JSON.stringify(value) + '\n```';
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ stop_reason: 'end_turn', content: [{ type: 'text', text: modelText }] }));
  const result = await reviewAiComment('claude', 'test-key', 'claude-example', 'slack', nicknameDraft, defaultCommentReviewOptions);
  assert.ok('review' in result && result.review);
  assert.equal(result.text, nicknameDraft);
  assert.equal(result.review.variants.length, 1);
  assert.equal(result.review.translation?.text, nicknameTranslation);
  assert.ok(result.review.notices?.includes('originalPreserved'));
  assert.ok(result.review.notices?.includes('alternativesDiscarded'));
  assert.deepEqual(parseCommentReviewResult(JSON.stringify(result.review), nicknameRequest()), result.review);
});

test('a valid Slack recommendation remains available if optional model output is malformed', () => {
  const source = nicknameRequest();
  const improved = 'Allow users to configure a nickname when their login state is STEP_CONFIGURE_NICKNAME.';
  const value = response(improved, {
    translation: { variantId: 'recommended', language: 'vi', text: 'Cho phép người dùng thiết lập biệt danh.' },
    variants: [
      { id: 'recommended', type: 'recommended', text: improved },
      { id: 'same', type: 'alternative', text: improved },
      { id: 'bad', type: 'alternative', text: 'Allow users to configure a nickname.' },
    ],
    findings: [{ category: 'grammar', severity: 'suggestion', original: 'missing text', explanation: 'Unsupported finding' }],
  });
  const review = parseCommentReviewResult(JSON.stringify(value), source);
  assert.equal(review?.variants[0].text, improved);
  assert.deepEqual(review?.findings, []);
  assert.equal(review?.translation, undefined);
  assert.deepEqual(review?.notices, ['alternativesDiscarded', 'findingsDiscarded', 'translationUnavailable']);
});

test('the recommendation must preserve the full state identifier, allowing Markdown underscore escapes', () => {
  const escaped = nicknameDraft.replaceAll('_', '\\_');
  const request = nicknameRequest(escaped);
  const valid = response(nicknameDraft, { translation: { variantId: 'recommended', language: 'vi', text: nicknameTranslation } });
  assert.ok(parseCommentReviewResult(JSON.stringify(valid), request));
  for (const invalid of [
    nicknameDraft.replace('STEP_CONFIGURE_NICKNAME', 'STEP_CONFIGURE_NAME'),
    nicknameDraft.replace('STEP_CONFIGURE_NICKNAME', 'STEP_CONFIGURE_NICKNAME_OLD'),
    nicknameDraft.replace('STEP_CONFIGURE_NICKNAME', 'configure nickname'),
  ]) assert.deepEqual(validateCommentReviewResult(JSON.stringify(response(invalid)), request), { error: 'aiProvider:commentReviewInvalidSource' });
});

test('hard failures identify format, primary, source and language separately', () => {
  const req = nicknameRequest();
  assert.deepEqual(validateCommentReviewResult('not JSON', req), { error: 'aiProvider:commentReviewInvalidFormat' });
  const value = response(nicknameDraft);
  assert.deepEqual(validateCommentReviewResult(JSON.stringify({ ...value, variants: [] }), req), { error: 'aiProvider:commentReviewInvalidFormat' });
  assert.deepEqual(validateCommentReviewResult(JSON.stringify({ ...value, recommendedVariantId: 'alternative', variants: [
    ...value.variants, { id: 'alternative', type: 'alternative', text: nicknameDraft + ' ' },
  ] }), req), { error: 'aiProvider:commentReviewInvalidPrimary' });
  assert.deepEqual(validateCommentReviewResult(JSON.stringify({ ...value, outputLanguage: 'vi' }), req), { error: 'aiProvider:commentReviewInvalidLanguage' });
  assert.deepEqual(validateCommentReviewResult('Here is JSON: ' + JSON.stringify(value), req), { error: 'aiProvider:commentReviewInvalidFormat' });
});
