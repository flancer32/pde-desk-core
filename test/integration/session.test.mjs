import test from 'node:test';
import assert from 'node:assert/strict';
import {deskHandshake} from '../../lib/session.mjs';
// Controlled cryptographic collaborator rejects forged inputs; genuine Wire signatures are tested by the App group.
/** @param {any} [options] */
async function fixture(options = {}) {
    let now = 10, calls = 0, initialized = false;
    const tuple = {account: 'a', office: 'o', desk: 'd'};
    const security = {thumbprint: async ({publicJwk}) => publicJwk.x === 'public' ? 'desk' : publicJwk.x === 'foreign' ? 'foreign' : 'gate', nonce: async () => 'nonce',
        verifySignature: async ({compact}) => {await options.beforeVerify?.(compact); if (compact === 'forged') throw Error('Bad signature'); return {message: compact, signerKey: 'gate', messageHash: 'hash'};},
        compactHash: async ({compact}) => {await options.beforeHash?.(compact); return 'hash';}, signLogical: async ({message}) => message,
        deriveAuthorization: async () => ({authorization: 'authorization', approvalHash: 'approval'}),
        deriveSession: async () => ({session: 'session', readings: {}}), snapshotDigest: async ({snapshot}) => {if (initialized) await options.beforeDigest?.(); return {contentHash: JSON.stringify(snapshot)};}};
    const rules = {allocateSequence: ({state}) => ({sequence: String(state.next), state: {next: state.next + 1n}}),
        advanceReplay: ({state, sequence}) => {if (BigInt(sequence) <= state.top) throw Error('Replay'); return {top: BigInt(sequence), bitmap: 1n};},
        checkSessionContext: ({record}) => {if (record.message.session !== 'session') throw Error('Wrong session'); if (record.message.route === 'foreign') throw Error('Wrong route');},
        deskTime: ({sample}) => ({withinBudget: sample.ms < 100})};
    const desk = await deskHandshake({security, rules, limits: {}, tuple, sample: () => ({ms: now, epoch: 'desk', continuous: true}),
        checkHandshakeContext: ({record, pending}) => {assert.equal(record.message.kind, pending.phase === 'hello' ? 'session.hello' : 'session.confirm');},
        identity: {key: {extractable: false}, publicJwk: {x: 'public'}},
        adapters: [{operations: [{code: 'call', definition: {format: 'urn:example:definition', document: {}}, execute(input, context) {
            assert.deepEqual(Object.keys(context), ['invocationId']);
            if (!input || typeof input !== 'object' || Array.isArray(input) || typeof input.text !== 'string' || Object.keys(input).length !== 1)
                return {outcome: 'not-executed', evidence: {origin: 'desk', effects: 'none', reason: 'Invalid text'}};
            calls++; return {outcome: 'execution-success', data: input, evidence: {origin: 'desk', effects: 'none', reason: 'Returned text'}};
        }}]}], initialGrants: ['call'], ...options});
    initialized = true;
    const request = {kind: 'invocation.request', session: 'session', seq: '0', operation: 'call', invocation: 'invocation-id', arguments: {text: 'hello'}};
    const ready = async () => {await desk.hello({kind: 'session.hello'}, {kty: 'OKP', crv: 'Ed25519', x: 'gate-public'}); await desk.approve(); await desk.confirm({kind: 'session.confirm'});
        await desk.approveMount(); await desk.acceptance(); await desk.publication();};
    return {desk, request, ready, calls: () => calls, expire: () => {now = 100;}};
}
test('no approval/Grant cannot dispatch; signed lifecycle permits one harmless execution and reserves replay', async () => {
    const f = await fixture(); await assert.rejects(f.desk.invocation(f.request)); assert.equal(f.calls(), 0);
    await f.ready(); const result = await f.desk.invocation(f.request);
    assert.equal(result.outcome, 'execution-success'); assert.equal(f.calls(), 1);
    await assert.rejects(f.desk.invocation(f.request), /Replay/); assert.equal(f.calls(), 1);
    assert.equal(Reflect.get(f.desk, 'privateKey'), undefined); assert.equal(Reflect.get(f.desk, 'sign'), undefined);
});
test('revoked Grant and invalid arguments refuse without execution and consume valid replay', async () => {
    for (const fault of ['grant', 'arguments']) {
        const f = await fixture(); await f.ready();
        if (fault === 'grant') f.desk.revokeOperation('call');
        const request = {...f.request, arguments: fault === 'arguments' ? {extra: true} : f.request.arguments};
        assert.equal((await f.desk.invocation(request)).outcome, 'not-executed'); assert.equal(f.calls(), 0);
        await assert.rejects(f.desk.invocation(f.request), /Replay/);
    }
});
test('a delayed Invocation executes under current authority and still rejects replay', async () => {
    const f = await fixture(); await f.ready(); f.expire();
    assert.equal((await f.desk.invocation(f.request)).outcome, 'execution-success');
    assert.equal(f.calls(), 1);
    await assert.rejects(f.desk.invocation(f.request), /Replay/);
});
test('a v2 Hello produces a v2 Challenge without cross-endpoint clock readings', async () => {
    const f = await fixture();
    await f.desk.hello({kind:'session.hello',lv:2}, {kty:'OKP',crv:'Ed25519',x:'gate-public'});
    const challenge = await f.desk.approve();
    assert.equal(challenge.lv, 2);
    assert.equal(Object.hasOwn(challenge, 'd2Ms'), false);
    assert.equal(Object.hasOwn(challenge, 'd3Ms'), false);
});
test('forged signature, wrong session and invalidation reject before dispatch', async () => {
    const f = await fixture(); await f.ready();
    await assert.rejects(f.desk.invocation('forged'), /signature/);
    await assert.rejects(f.desk.invocation({...f.request, session: 'foreign'}), /session/);
    await assert.rejects(f.desk.invocation({...f.request, route: 'foreign'}), /route/);
    assert.equal((await f.desk.invocation(f.request)).outcome, 'execution-success');
    f.desk.invalidate(); await assert.rejects(f.desk.invocation({...f.request, seq: '1'})); assert.equal(f.calls(), 1);
});

const definition = {format: 'urn:example:definition', document: {input: 'any'}};
const success = data => ({outcome: 'execution-success', data, evidence: {origin: 'desk', effects: 'none', reason: 'Read value'}});
/** @param {string} code @param {Function} [execute] */
const operation = (code, execute = success) => ({code, definition, execute});
test('static catalog composes multiple operations/adapters and publishes only sorted approved definitions', async () => {
    const f = await fixture({adapters: [{operations: [operation('zeta'), {...operation('alpha'), timeoutMs: 0}]},
        {operations: [operation('other')]}], initialGrants: ['zeta', 'alpha']});
    await f.desk.hello({kind: 'session.hello'}, {}); await f.desk.approve(); await f.desk.confirm({kind: 'session.confirm'});
    const approval = await f.desk.approveMount(); assert.deepEqual(approval.initialGrants, ['alpha', 'zeta']);
    await f.desk.acceptance(); const publication = await f.desk.publication();
    assert.equal(publication.revision, '0');
    assert.deepEqual(publication.snapshot.operations, [{code: 'alpha', definition, timeoutMs: 0}, {code: 'zeta', definition}]);
    for (const [index, code] of ['alpha', 'zeta', 'other', 'missing'].entries()) {
        const result = await f.desk.invocation({...f.request, seq: String(index), operation: code, arguments: ['unaltered', null]});
        assert.equal(result.outcome, index < 2 ? 'execution-success' : 'not-executed');
        if (index < 2) assert.deepEqual(result.data, ['unaltered', null]);
    }
    assert.equal(f.desk.executionCount, 2);
});
test('empty grants export an empty authorized surface and never dispatch', async () => {
    const f = await fixture({initialGrants: []});
    await f.desk.hello({kind: 'session.hello'}, {}); await f.desk.approve(); await f.desk.confirm({kind: 'session.confirm'});
    await f.desk.approveMount(); await f.desk.acceptance();
    assert.deepEqual((await f.desk.publication()).snapshot.operations, []);
    assert.equal((await f.desk.invocation(f.request)).outcome, 'not-executed'); assert.equal(f.calls(), 0);
});
test('signed Acceptance commits a Desk relationship without fabricating a Snapshot', async () => {
    const records = [];
    const f = await fixture({onAcceptance: async record => records.push(record)});
    await f.desk.hello({kind:'session.hello'}, {kty:'OKP',crv:'Ed25519',x:'gate-public'});
    await f.desk.approve(); await f.desk.confirm({kind:'session.confirm'});
    await f.desk.approveMount();
    assert.deepEqual(records, []);
    const signed = await f.desk.acceptance();
    assert.equal(signed.kind, 'trust.acceptance');
    assert.equal(records.length, 1);
    assert.equal(records[0].snapshot, null);
    assert.deepEqual(records[0].grants, ['call']);
    assert.deepEqual(f.desk.relationship(), records[0]);
    await assert.rejects(f.desk.invocation(f.request));
    await assert.rejects(fixture({relationship:records[0]}), /Snapshot synchronization pending/);
});
test('failed Desk relationship persistence prevents Trust Acceptance handoff', async () => {
    const f = await fixture({onAcceptance: async () => {throw Error('storage failed');}});
    await f.desk.hello({kind:'session.hello'}, {});
    await f.desk.approve(); await f.desk.confirm({kind:'session.confirm'});
    await f.desk.approveMount();
    await assert.rejects(f.desk.acceptance(), /storage failed/);
    assert.equal(f.desk.phase, 'invalid');
    assert.throws(() => f.desk.relationship());
});
test('invalid and duplicate adapter configuration fails before initialization', async () => {
    for (const adapters of [null, {}, [null], [{}], [{operations: [null]}],
        ...['Upper', '', 'a'.repeat(33), 'two.words'].map(code => [{operations: [operation(code)]}]),
        [{operations: [operation('a'), operation('a')]}], [{operations: [operation('a')]}, {operations: [operation('a')]}],
        [{operations: [{...operation('a'), execute: null}]}], [{operations: [{...operation('a'), definition: {}}]}],
        [{operations: [{...operation('a'), timeoutMs: -1}]}]]) {
        await assert.rejects(fixture({adapters, initialGrants: []}), /adapter|Operation/i);
    }
    for (const initialGrants of [undefined, ['missing'], ['call', 'call'], ['Upper']])
        await assert.rejects(fixture({initialGrants}), /Grants/);
});
test('preserves all explicit outcomes, data and evidence, with invocation-only context and untouched arguments', async () => {
    for (const outcome of ['execution-success', 'execution-error', 'not-executed', 'unknown-outcome']) {
        const expected = {outcome, data: {detail: ['resource', 1]}, evidence: {origin: outcome === 'execution-error' ? 'resource' : 'desk',
            effects: outcome === 'not-executed' ? 'none' : 'possible', reason: 'Resource-specific meaning'}};
        for (const args of [null, true, 42, 'text', ['a'], {nested: [1]}]) {
            const f = await fixture({adapters: [{operations: [operation('call', (input, context) => {
                assert.equal(input, args); assert.deepEqual(context, {invocationId: 'invocation-id'}); return expected;
            })]}]});
            await f.ready(); const result = await f.desk.invocation({...f.request, arguments: args});
            assert.equal(result.outcome, outcome); assert.deepEqual(result.data, expected.data); assert.deepEqual(result.evidence, expected.evidence);
        }
    }
});
test('throws, rejections and contradictory results preserve uncertainty without leaking exception text', async () => {
    for (const execute of [() => {throw Error('SECRET');}, async () => {throw Error('SECRET');}, () => null,
        () => ({outcome: 'execution-success', evidence: {origin: 'desk', effects: 'none', reason: 'Missing data'}}),
        () => ({outcome: 'unknown-outcome', evidence: {origin: 'desk', effects: 'none', reason: 'Contradiction'}}),
        () => ({outcome: 'not-executed', evidence: {origin: 'desk', effects: 'possible', reason: 'Contradiction'}})]) {
        const f = await fixture({adapters: [{operations: [operation('call', execute)]}]}); await f.ready();
        const result = await f.desk.invocation(f.request);
        assert.equal(result.outcome, 'unknown-outcome'); assert.equal(result.evidence.effects, 'unknown');
        assert.doesNotMatch(JSON.stringify(result), /SECRET/); assert.equal(f.desk.executionCount, 1);
        await assert.rejects(f.desk.invocation(f.request), /Replay/);
    }
});
test('harmless Promise executor is supported and reserves replay before awaiting', async () => {
    let finish = value => {};
    const f = await fixture({adapters: [{operations: [operation('call', () => new Promise(resolve => {finish = resolve;}))]}]});
    await f.ready(); const pending = f.desk.invocation(f.request);
    await assert.rejects(f.desk.invocation(f.request), /Replay/);
    f.desk.revokeOperation('call'); finish(success('harmless computed value'));
    assert.equal((await pending).data, 'harmless computed value');
    assert.equal((await f.desk.invocation({...f.request, seq: '1'})).outcome, 'not-executed');
    assert.equal(f.desk.executionCount, 1);
});

test('revocation during initial Snapshot digest prevents stale publication', async () => {
    const f = await fixture({beforeDigest: () => f.desk.revokeOperation('call')});
    await assert.rejects(f.ready(), /rejected/); assert.equal(f.calls(), 0);
});

test('catalog and initial Grants detach from the original configuration before initialization awaits', async () => {
    const selected = {...operation('call'), definition: structuredClone(definition)};
    const adapters = [{operations: [selected]}], initialGrants = ['call'];
    const creating = fixture({adapters, initialGrants});
    selected.code = 'changed'; selected.definition.document.input = 'changed';
    adapters[0].operations.length = 0; initialGrants.length = 0;
    const f = await creating;
    await f.desk.hello({kind: 'session.hello'}, {}); await f.desk.approve(); await f.desk.confirm({kind: 'session.confirm'});
    assert.deepEqual((await f.desk.approveMount()).initialGrants, ['call']);
    await f.desk.acceptance();
    assert.deepEqual((await f.desk.publication()).snapshot.operations, [{code: 'call', definition}]);
    assert.equal((await f.desk.invocation(f.request)).outcome, 'execution-success');
});

test('Grant revocation or Session invalidation during signature verification prevents dispatch', async () => {
    for (const change of ['grant', 'session']) {
        const entered = Promise.withResolvers(), release = Promise.withResolvers();
        const f = await fixture({beforeVerify: async compact => {
            if (compact.kind === 'invocation.request') {entered.resolve(); await release.promise;}
        }});
        await f.ready(); const pending = f.desk.invocation(f.request); await entered.promise;
        if (change === 'grant') f.desk.revokeOperation('call'); else f.desk.invalidate();
        release.resolve();
        if (change === 'grant') assert.equal((await pending).outcome, 'not-executed');
        else await assert.rejects(pending, /rejected/);
        assert.equal(f.desk.executionCount, 0); assert.equal(f.calls(), 0);
    }
});

test('Session invalidation during result hashing cannot return stale signed evidence', async () => {
    const f = await fixture({beforeHash: compact => {
        if (compact.kind === 'invocation.result') f.desk.invalidate();
    }});
    await f.ready();
    await assert.rejects(f.desk.invocation(f.request), /rejected/);
    assert.equal(f.desk.executionCount, 1); assert.equal(f.desk.evidence, null);
});


test('existing relationship uses its pins and approval, fresh sequence zero, no Acceptance or new approval', async () => {
    const first = await fixture(); await first.ready();
    const relationship = first.desk.relationship();
    const f = await fixture({relationship});
    relationship.grants.length = 0; // injected facts have detached ownership
    assert.equal(f.desk.mode, 'existing');
    await f.desk.hello({kind: 'session.hello'}, {x: 'foreign'});
    await assert.rejects(f.desk.approveMount()); await assert.rejects(f.desk.acceptance());
    await f.desk.approve(); await f.desk.confirm({kind: 'session.confirm'});
    assert.equal(f.desk.phase, 'existing-verified');
    await assert.rejects(f.desk.invocation(f.request));
    const publication = await f.desk.publication();
    assert.equal(publication.seq, '0'); assert.equal(publication.authorization, 'authorization');
    assert.equal((await f.desk.invocation(f.request)).outcome, 'execution-success');
    await assert.rejects(f.desk.invocation(f.request), /Replay/);
    await assert.rejects(f.desk.confirm({kind: 'session.confirm'}));
    assert.deepEqual(f.desk.relationship().approval, first.desk.relationship().approval);
});

test('retained relationship rejects unsupported, misbound, expanded or inconsistent authority', async () => {
    const first = await fixture(); await first.ready();
    for (const mutate of [r => {r.formatVersion = 2;}, r => {r.extra = true;},
        r => {r.approval.account = 'other';}, r => {r.approval.desk = 'other';},
        r => {r.approval.deskKey = 'foreign';}, r => {r.gateJwk.x = 'foreign';},
        r => {r.approval.authorization = 'foreign';}, r => {r.approval.approvalHash = 'foreign';},
        r => {r.grants.push('extra');}, r => {r.snapshot.contentHash = 'foreign';},
        r => {r.snapshot.revision = '01';}, r => {r.reconnectable = false;}]) {
        const relationship = first.desk.relationship(); mutate(relationship);
        await assert.rejects(fixture({relationship}), /relationship|Grant/);
    }
});

test('revocation durably disables browser reconnect before success; in-flight handshake cannot complete', async () => {
    const f = await fixture(); await f.ready();
    const relationship = f.desk.relationship();
    let disabled = false;
    const release = Promise.withResolvers();
    const restored = await fixture({relationship, onRevoke: async () => {await release.promise; disabled = true;}});
    await restored.desk.hello({kind: 'session.hello'}, {});
    await restored.desk.approve(); await restored.desk.confirm({kind: 'session.confirm'});
    await restored.desk.publication();
    const revoking = restored.desk.revokeOperation('call');
    await assert.rejects(restored.desk.invocation(restored.request)); assert.equal(disabled, false);
    release.resolve(); await revoking; assert.equal(disabled, true);
    const interrupted = await fixture({relationship});
    await interrupted.desk.hello({kind: 'session.hello'}, {}); await interrupted.desk.approve();
    interrupted.desk.invalidate(); await assert.rejects(interrupted.desk.confirm({kind: 'session.confirm'}));
});

test('repeated revocation waits for the same durable reduction and cannot acknowledge its failure', async () => {
    for (const fails of [false, true]) {
        const entered = Promise.withResolvers(), release = Promise.withResolvers();
        let commits = 0;
        const f = await fixture({onRevoke: async () => {
            commits++; entered.resolve(); await release.promise;
            if (fails) throw Error('Durable reduction failed');
        }});
        await f.ready();
        const first = f.desk.revokeOperation('call');
        const firstOutcome = first.then(() => 'success', () => 'failed');
        await entered.promise;
        let secondSettled = false;
        const secondOutcome = f.desk.revokeOperation('call').then(
            () => {secondSettled = true; return 'success';},
            () => {secondSettled = true; return 'failed';});
        await Promise.resolve(); await Promise.resolve();
        try {
            assert.equal(secondSettled, false, 'No repeated call may acknowledge an uncommitted reduction');
        } finally {release.resolve();}
        assert.deepEqual(await Promise.all([firstOutcome, secondOutcome]), fails ? ['failed', 'failed'] : ['success', 'success']);
        assert.equal(commits, 1);
        await assert.rejects(f.desk.invocation(f.request));
        if (fails) await assert.rejects(f.desk.revokeOperation('call'), /Durable reduction failed/);
        else await f.desk.revokeOperation('call');
    }
});

test('supported reduction commits revision one and preserves the relationship without restoring initial Grants', async () => {
    const records = [];
    const f = await fixture({onSnapshot: async record => {records.push(record);}});
    await f.ready(); const original = f.desk.relationship();
    await f.desk.revokeOperation('call');
    assert.equal(records.length, 1);
    const current = f.desk.relationship();
    assert.deepEqual(current.approval, original.approval);
    assert.deepEqual(current.approval.initialGrants, ['call']);
    assert.deepEqual(current.grants, []);
    assert.equal(current.reconnectable, true);
    assert.equal(current.snapshot.revision, '1');
    assert.deepEqual(current.snapshot.snapshot.operations, []);
    assert.equal((await f.desk.invocation(f.request)).outcome, 'not-executed');
    const publication = await f.desk.publication();
    assert.equal(publication.revision, '1');
    assert.deepEqual(publication.snapshot.operations, []);
    assert.equal(publication.authorization, original.approval.authorization);
    await f.desk.revokeOperation('call');
    assert.equal(records.length, 1);
    await assert.rejects(f.desk.publication(), /unchanged|rejected/);
    const restored = await fixture({relationship: current});
    await restored.desk.hello({kind: 'session.hello'}, {}); await restored.desk.approve();
    await restored.desk.confirm({kind: 'session.confirm'});
    assert.equal((await restored.desk.publication()).revision, '1');
    assert.equal((await restored.desk.invocation(restored.request)).outcome, 'not-executed');
    assert.deepEqual(restored.desk.relationship().grants, []);
});

test('supported reduction storage failure rejects repeated acknowledgments and blocks publication and execution', async () => {
    let commits = 0;
    const f = await fixture({onSnapshot: async () => {commits++; throw Error('Snapshot storage failed');}});
    await f.ready();
    await assert.rejects(f.desk.revokeOperation('call'), /Snapshot storage failed/);
    await assert.rejects(f.desk.revokeOperation('call'), /Snapshot storage failed/);
    await assert.rejects(f.desk.publication());
    await assert.rejects(f.desk.invocation(f.request));
    assert.equal(commits, 1); assert.equal(f.calls(), 0);
});

test('supported reduction duplicates share the commit barrier and deny old-Session execution while storage is pending', async () => {
    const entered = Promise.withResolvers(), release = Promise.withResolvers();
    let commits = 0, acknowledged = 0;
    const f = await fixture({onSnapshot: async () => {commits++; entered.resolve(); await release.promise;}});
    await f.ready();
    const first = f.desk.revokeOperation('call').then(() => {acknowledged++;});
    await entered.promise;
    const second = f.desk.revokeOperation('call').then(() => {acknowledged++;});
    await Promise.resolve();
    assert.equal(acknowledged, 0); assert.equal(commits, 1);
    assert.equal((await f.desk.invocation(f.request)).outcome, 'not-executed');
    await assert.rejects(f.desk.publication());
    assert.throws(() => f.desk.relationship());
    release.resolve(); await Promise.all([first, second]);
    assert.equal(acknowledged, 2);
    assert.equal(f.desk.relationship().snapshot.revision, '1');
});

test('retained revisions use canonical Wire uint64 and exhaustion never wraps or publishes', async () => {
    const first = await fixture(); await first.ready();
    for (const revision of ['', '00', '01', '-1', '+1', '1.0', '1e1', ' 1', '18446744073709551616', 1, null]) {
        const relationship = first.desk.relationship(); relationship.snapshot.revision = revision;
        await assert.rejects(fixture({relationship}), /relationship/);
    }
    const relationship = first.desk.relationship(); relationship.snapshot.revision = '18446744073709551615';
    let commits = 0;
    const f = await fixture({relationship, onSnapshot: async () => {commits++;}});
    await f.desk.hello({kind: 'session.hello'}, {}); await f.desk.approve(); await f.desk.confirm({kind: 'session.confirm'});
    assert.equal((await f.desk.publication()).revision, '18446744073709551615');
    await assert.rejects(f.desk.revokeOperation('call'), /exhausted/);
    await assert.rejects(f.desk.publication());
    await assert.rejects(f.desk.invocation(f.request));
    assert.equal(commits, 0); assert.equal(f.calls(), 0);
});


test('Local Fast: authorized ordinary Desk execution', async () => {
    const f = await fixture(); await f.ready();
    const result = await f.desk.invocation(f.request);
    assert.equal(result.outcome, 'execution-success');
    assert.deepEqual(result.data, {text: 'hello'}); assert.equal(f.calls(), 1);
});
