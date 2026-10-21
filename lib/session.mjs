// One browser-lifetime key and one bounded, explicitly approved development transcript.
// Security/Rules are injected unchanged installed Wire implementations in both runtimes.
export async function deskHandshake({security, checkHandshakeContext, limits, tuple, sample,
    applicable = () => true, maxAgeMs = 120000, rules, bounds = null, identity, adapters, initialGrants}) {
    const {key, publicJwk} = identity;
    if (!key || !publicJwk) throw Error('Desk capabilities required');
    // Capture the static configuration before any asynchronous initialization.
    const catalog = new Map();
    const validCode = code => typeof code === 'string' && /^[a-z][a-z0-9_]{0,31}$/.test(code);
    if (!Array.isArray(adapters)) throw Error('Resource adapters required');
    for (const adapter of adapters) {
        if (!adapter || !Array.isArray(adapter.operations)) throw Error('Invalid Resource adapter');
        for (const operation of adapter.operations) {
            if (!operation || !validCode(operation.code) || typeof operation.execute !== 'function' ||
                !operation.definition || typeof operation.definition.format !== 'string' ||
                !URL.canParse(operation.definition.format) || !Object.hasOwn(operation.definition, 'document') ||
                operation.definition.document === undefined ||
                operation.timeoutMs !== undefined && (!Number.isSafeInteger(operation.timeoutMs) || operation.timeoutMs < 0))
                throw Error('Invalid Resource Operation');
            if (catalog.has(operation.code)) throw Error('Duplicate Operation Code');
            catalog.set(operation.code, Object.freeze({code: operation.code,
                definition: structuredClone(operation.definition), execute: operation.execute.bind(operation),
                ...(operation.timeoutMs === undefined ? {} : {timeoutMs: operation.timeoutMs})}));
        }
    }
    if (!Array.isArray(initialGrants) || initialGrants.some(code => !validCode(code) || !catalog.has(code)) ||
        new Set(initialGrants).size !== initialGrants.length) throw Error('Invalid initial Grants');
    const approvedCodes = Object.freeze([...initialGrants].sort());
    const grants = new Set();
    // Reuse Wire's complete Definition/I-JSON checks, including ungranted Operations.
    // Configuration has already been captured; later caller mutations cannot change it.
    for (const {code, definition, timeoutMs} of catalog.values()) {
        try {
            await security.snapshotDigest({snapshot: {operations: [{code, definition,
                ...(timeoutMs === undefined ? {} : {timeoutMs})}]}, limits});
        } catch (cause) {
            throw new Error('Invalid Resource Operation Definition: ' + code, {cause});
        }
    }
    const thumbprint = await security.thumbprint({publicJwk});
    let verified = null, approval = null;
    let incoming = {top: -1n, bitmap: 0n}, outgoing = {next: 0n};
    let executions = 0, evidence = null;
    const sequence = () => {
        const allocation = rules.allocateSequence({state: outgoing}); outgoing = allocation.state;
        return allocation.sequence;
    };
    let pending = null, phase = 'idle', last = -1, epoch = null;
    const fail = () => { throw Error('Desk handshake rejected'); };
    const time = () => {
        const reading = sample();
        if (!reading || reading.continuous !== true || !reading.epoch || epoch && epoch !== reading.epoch ||
            !Number.isSafeInteger(reading.ms) || reading.ms < 0 || reading.ms < last) {
            phase = 'invalid'; pending = null; fail();
        }
        epoch = reading.epoch; last = reading.ms; return last;
    };
    const live = p => {
        if (!p || pending !== p || phase === 'invalid' || !applicable() || time() - p.d2Ms >= maxAgeMs) {
            phase = 'invalid'; pending = null; fail();
        }
    };
    const context = (p, stage) => ({phase: stage, handshakeMode: 'new', signer: 'gate',
        gate: p.gate, gateKey: p.gate, account: tuple.account, desk: tuple.desk, office: tuple.office,
        deskKey: stage === 'hello' ? null : thumbprint, attempt: p.attempt,
        transcript: stage === 'hello' ? {} : {helloHash: p.helloHash, challengeHash: p.challengeHash},
        approval: {establishment: p.establishment, priorAuthorization: null}});
    return Object.freeze({publicJwk, thumbprint, privateExtractable: key.extractable,
        get phase() {return phase;},
        get executionCount() {return executions;},
        get evidence() {return evidence;},
        revokeOperation(code) {grants.delete(code);},
        async invocation(compact) {
            const selected = verified, facts = approval;
            if (!rules || !selected || !facts || phase !== 'published' || !applicable()) fail();
            const record = await security.verifySignature({compact, publicJwk: selected.gateJwk, limits});
            const session = {gate: selected.gate, gateKey: selected.gate, ...tuple, deskKey: thumbprint,
                authorization: facts.authorization, session: selected.session, sessionMode: 'new',
                signer: 'gate', allowedKinds: ['invocation.request'], expected: {}};
            rules.checkSessionContext({record, session, delivery: tuple});
            // No await between current authority, replay reservation, Admission and executor invocation.
            if (verified !== selected || approval !== facts || phase !== 'published' || !applicable()) fail();
            incoming = rules.advanceReplay({state: incoming, sequence: record.message.seq});
            const m = record.message;
            let execution = {outcome: 'not-executed', evidence: {origin: 'desk', effects: 'none',
                reason: 'Desk refused before executor invocation'}};
            const operation = catalog.get(m.operation);
            let admitted = false;
            try {
                const ms = time();
                const decision = rules.deskTime({readings: {...selected.readings, deskEpoch: epoch}, bounds,
                    sample: {ms, epoch, continuous: true}, startMs: m.startMs, timeoutMs: m.timeoutMs});
                admitted = decision.withinBudget;
            } catch { /* Pre-invocation Admission failure positively establishes nonexecution. */ }
            if (operation && grants.has(m.operation) && admitted &&
                verified === selected && approval === facts && phase === 'published' && applicable()) {
                // Promise compatibility does not authorize delayed external effects after revocation.
                try {
                    executions++;
                    const returned = await operation.execute(m.arguments, Object.freeze({invocationId: m.invocation}));
                    const {outcome, evidence: report} = returned;
                    if (!['execution-success', 'execution-error', 'not-executed', 'unknown-outcome'].includes(outcome) ||
                        !report || !['desk', 'resource', 'unknown'].includes(report.origin) ||
                        typeof report.reason !== 'string' || !report.reason.trim() ||
                        !['none', 'possible', 'confirmed', 'unknown'].includes(report.effects) ||
                        outcome === 'execution-success' && (report.origin !== 'desk' || !Object.hasOwn(returned, 'data')) ||
                        outcome === 'not-executed' && (report.origin !== 'desk' || report.effects !== 'none') ||
                        outcome === 'unknown-outcome' && report.effects === 'none' ||
                        outcome === 'execution-error' && report.effects === 'none' && report.origin !== 'desk')
                        throw Error('Invalid executor result');
                    execution = {outcome, evidence: {origin: report.origin, effects: report.effects, reason: report.reason},
                        ...(Object.hasOwn(returned, 'data') ? {data: returned.data} : {})};
                } catch {
                    execution = {outcome: 'unknown-outcome', evidence: {origin: 'desk', effects: 'unknown',
                        reason: 'Executor did not provide a valid final result; Resource effects are unknown'}};
                }
            }
            const result = await security.signLogical({message: {kind: 'invocation.result', lv: 1,
                gate: m.gate, account: m.account, desk: m.desk, authorization: m.authorization, session: m.session,
                seq: sequence(), invocation: m.invocation, route: m.route, requestHash: record.messageHash,
                ...execution},
                key: key, publicJwk, limits});
            if (verified !== selected || approval !== facts || phase !== 'published' || !applicable()) fail();
            const resultHash = await security.compactHash({compact: result, limits});
            if (verified !== selected || approval !== facts || phase !== 'published' || !applicable()) fail();
            evidence = Object.freeze({invocationId: m.invocation, requestHash: record.messageHash, resultHash,
                outcome: execution.outcome, executionCount: executions});
            return result;
        },
        invalidate() {phase = 'invalid'; pending = null; verified = null; approval = null;},
        async hello(compact, selectedGateJwk) {
            if (phase !== 'idle' || !applicable()) fail();
            const d2Ms = time(); phase = 'verifying';
            // The host-provided selection is a proposal. Explicit approval remains a separate action.
            const gateJwk = Object.freeze({...selectedGateJwk});
            try {
                const record = await security.verifySignature({compact, publicJwk: gateJwk, limits});
                const m = record.message;
                const p = {hello: compact, gateJwk, gate: record.signerKey, attempt: m.attempt,
                    establishment: m.establishment, helloHash: record.messageHash, d2Ms};
                if (phase !== 'verifying') fail();
                pending = p; live(p);
                checkHandshakeContext({record, pending: context(p, 'hello'), delivery: tuple});
                phase = 'approval';
                return Object.freeze({gate: p.gate, gateJwk, establishment: p.establishment});
            } catch (error) {phase = 'invalid'; pending = null; throw error;}
        },
        async approve() {
            const p = pending;
            if (phase !== 'approval') fail();
            live(p); phase = 'signing';
            try {
                const deskNonce = await security.nonce(); live(p);
                const d3Ms = time();
                const challenge = await security.signLogical({message: {kind: 'session.challenge', lv: 1,
                    gate: p.gate, account: tuple.account, desk: tuple.desk, attempt: p.attempt,
                    helloHash: p.helloHash, deskKey: publicJwk, deskNonce, d2Ms: p.d2Ms, d3Ms},
                    key: key, publicJwk, limits});
                live(p);
                p.challengeHash = await security.compactHash({compact: challenge, limits}); live(p);
                p.challenge = challenge; phase = 'confirm'; return challenge;
            } catch (error) {phase = 'invalid'; pending = null; throw error;}
        },
        async approveMount() {
            if (phase !== 'verified' || !verified || !applicable()) fail();
            const selected = verified; phase = 'mount-approving';
            const binding = {gate: selected.gate, account: tuple.account, desk: tuple.desk,
                gateKey: selected.gate, deskKey: thumbprint, establishment: selected.establishment,
                authorizationNonce: await security.nonce(), initialGrants: approvedCodes};
            const derived = await security.deriveAuthorization(binding);
            if (verified !== selected || phase !== 'mount-approving' || !applicable()) fail();
            approval = Object.freeze({...binding, ...derived});
            for (const code of approvedCodes) grants.add(code);
            phase = 'mount-approved';
            return approval;
        },
        async acceptance() {
            if (phase !== 'mount-approved' || !verified || !approval || !applicable()) fail();
            const selected = verified, facts = approval; phase = 'acceptance-signing';
            const compact = await security.signLogical({message: {kind: 'trust.acceptance', lv: 1,
                gate: facts.gate, account: tuple.account, desk: tuple.desk, session: selected.session,
                seq: rules ? sequence() : '0', authorization: facts.authorization, establishment: facts.establishment,
                authorizationNonce: facts.authorizationNonce, initialGrants: facts.initialGrants,
                approvalHash: facts.approvalHash, helloHash: selected.helloHash,
                challengeHash: selected.challengeHash, confirmHash: selected.confirmHash},
                key: key, publicJwk, limits});
            if (verified !== selected || phase !== 'acceptance-signing' || !applicable()) fail();
            phase = 'acceptance-sent'; return compact;
        },
        async publication() {
            if (phase !== 'acceptance-sent' || !verified || !approval || !applicable()) fail();
            const selected = verified, facts = approval; phase = 'publication-signing';
            const snapshot = {operations: [...catalog.keys()].sort().filter(code => grants.has(code)).map(code => {
                const {definition, timeoutMs} = catalog.get(code);
                return {code, definition, ...(timeoutMs === undefined ? {} : {timeoutMs})};
            })};
            const stillGranted = () => snapshot.operations.every(operation => grants.has(operation.code));
            const {contentHash} = await security.snapshotDigest({snapshot, limits});
            if (!stillGranted()) fail();
            const compact = await security.signLogical({message: {kind: 'snapshot.publish', lv: 1,
                gate: facts.gate, account: tuple.account, desk: tuple.desk, session: selected.session,
                authorization: facts.authorization, seq: rules ? sequence() : '1', revision: '0', snapshot, contentHash},
                key: key, publicJwk, limits});
            if (verified !== selected || phase !== 'publication-signing' || !applicable()) fail();
            if (!stillGranted()) fail();
            phase = 'published'; return compact;
        },
        async confirm(compact) {
            const p = pending;
            if (phase !== 'confirm') fail();
            live(p); phase = 'confirming';
            try {
                const record = await security.verifySignature({compact, publicJwk: p.gateJwk, limits}); live(p);
                checkHandshakeContext({record, pending: context(p, 'confirm'), delivery: tuple});
                const derived = await security.deriveSession({hello: p.hello, challenge: p.challenge,
                    confirm: compact, gateKey: p.gateJwk, deskKey: publicJwk, limits});
                live(p); verified = {...p, ...derived}; pending = null; phase = 'verified';
                return derived;
            } catch (error) {phase = 'invalid'; pending = null; throw error;}
        },
    });
}
