import test from 'node:test';
import assert from 'node:assert/strict';
import {deskHandshake} from '../../lib/session.mjs';
// Controlled cryptographic collaborator rejects forged inputs; genuine Wire signatures are tested by the App group.
async function fixture() {
    let now = 10, calls = 0;
    const tuple = {account: 'a', office: 'o', desk: 'd'};
    const security = {thumbprint: async () => 'desk', nonce: async () => 'nonce',
        verifySignature: async ({compact}) => {if (compact === 'forged') throw Error('Bad signature'); return {message: compact, signerKey: 'gate', messageHash: 'hash'};},
        compactHash: async () => 'hash', signLogical: async ({message}) => message,
        deriveAuthorization: async () => ({authorization: 'authorization', approvalHash: 'approval'}),
        deriveSession: async () => ({session: 'session', readings: {}}), snapshotDigest: async () => ({contentHash: 'content'})};
    const rules = {allocateSequence: ({state}) => ({sequence: String(state.next), state: {next: state.next + 1n}}),
        advanceReplay: ({state, sequence}) => {if (BigInt(sequence) <= state.top) throw Error('Replay'); return {top: BigInt(sequence), bitmap: 1n};},
        checkSessionContext: ({record}) => {if (record.message.session !== 'session') throw Error('Wrong session');},
        deskTime: ({sample}) => ({withinBudget: sample.ms < 100})};
    const desk = await deskHandshake({security, rules, limits: {}, tuple, sample: () => ({ms: now, epoch: 'desk', continuous: true}),
        checkHandshakeContext: ({record, pending}) => {assert.equal(record.message.kind, pending.phase === 'hello' ? 'session.hello' : 'session.confirm');},
        identity: {key: {extractable: false}, publicJwk: {x: 'public'}},
        resource: {definition: {format: 'example', document: {}}, execute(input) {assert.deepEqual(Object.keys(input), ['text']); calls++; return input;}}});
    const request = {kind: 'invocation.request', session: 'session', seq: '0', operation: 'call', arguments: {text: 'hello'}};
    const ready = async () => {await desk.hello({kind: 'session.hello'}, {}); await desk.approve(); await desk.confirm({kind: 'session.confirm'});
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
test('revoked Grant, expired budget and invalid arguments refuse without execution and consume valid replay', async () => {
    for (const fault of ['grant', 'time', 'arguments']) {
        const f = await fixture(); await f.ready();
        if (fault === 'grant') f.desk.revokeCall(); if (fault === 'time') f.expire();
        const request = {...f.request, arguments: fault === 'arguments' ? {extra: true} : f.request.arguments};
        assert.equal((await f.desk.invocation(request)).outcome, 'not-executed'); assert.equal(f.calls(), 0);
        await assert.rejects(f.desk.invocation(f.request), /Replay/);
    }
});
test('forged signature, wrong session and invalidation reject before dispatch', async () => {
    const f = await fixture(); await f.ready();
    await assert.rejects(f.desk.invocation('forged'), /signature/);
    await assert.rejects(f.desk.invocation({...f.request, session: 'foreign'}), /session/);
    assert.equal((await f.desk.invocation(f.request)).outcome, 'execution-success');
    f.desk.invalidate(); await assert.rejects(f.desk.invocation({...f.request, seq: '1'})); assert.equal(f.calls(), 1);
});
