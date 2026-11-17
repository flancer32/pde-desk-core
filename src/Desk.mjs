// @ts-check
/** @namespace Pde_Desk_Core_Desk
 * @description Portable Desk attachment, trust, enrollment, Policy and execution decisions. */
/** @param {string} value @returns {boolean} */
const route = value => typeof value === 'string' && /^[a-z][a-z0-9_]{0,31}$/.test(value);
/** @param {string} value @returns {boolean} */
const identifier = value => typeof value === 'string' && value.length > 0 && value.length <= 256;
/** @param {any} context @returns {string} */
const keyOf = context => JSON.stringify([context.gate, context.account, context.consumerAccess, context.office]);
/** @param {any} value @returns {any} */
const detach = value => structuredClone(value);

/** @param {object} deps
 * @param {Pde_Wire_Service} deps.wire
 * @param {Pde_Desk_Core_Identity} deps.identity
 * @param {Pde_Desk_Core_Adapters} deps.adapters
 * @param {Pde_Desk_Core_Codes} [deps.defaultExposition]
 * @param {any} [deps.state]
 * @param {Pde_Desk_Core_Save} [deps.save]
 * @returns {Pde_Desk_Core_Service} */
function createDeskRuntime({wire, identity, adapters, defaultExposition = [], state = null,
    save = async () => {}}) {
    if (!identifier(identity?.deskId) || !identity.privateKey || identity.publicJwk?.kty !== 'OKP' ||
        identity.publicJwk?.crv !== 'Ed25519' || typeof identity.publicJwk.x !== 'string' ||
        identity.publicJwk.d !== undefined || !wire) throw Error('Invalid Desk capabilities');
    const operations = new Map();
    for (const adapter of adapters) for (const operation of adapter.operations) {
        if (!route(operation.code) || operations.has(operation.code) || typeof operation.execute !== 'function' ||
            operation.definition?.format !== 'urn:pde:definition:json-schema:1' ||
            typeof operation.definition.document?.description !== 'string' ||
            !operation.definition.document?.inputSchema || typeof operation.definition.document.inputSchema !== 'object')
            throw Error('Invalid Resource Operation');
        operations.set(operation.code, {...operation, definition: detach(operation.definition)});
    }
    /** @param {Pde_Desk_Core_Codes} value @returns {Pde_Desk_Core_Codes} */
    const codes = value => {
        if (!Array.isArray(value) || value.length > operations.size || new Set(value).size !== value.length ||
            value.some(code => !operations.has(code))) throw Error('Invalid local Policy');
        return [...value].sort();
    };
    let current = state === null ? {version: 3, deskId: identity.deskId, attachments: [], gates: [], gateOrigins: [], accesses: []} : detach(state);
    if (current.version !== 3 || current.deskId !== identity.deskId ||
        !['attachments', 'gates', 'accesses'].every(name => Array.isArray(current[name]))) throw Error('Invalid Desk state');
    if (current.attachmentRevision === undefined) current.attachmentRevision = 0;
    if (!Number.isSafeInteger(current.attachmentRevision) || current.attachmentRevision < 0) throw Error('Invalid attachment revision');
    // Stored records are local authority, never transport assertions; reject malformed records.
    for (const attachment of current.attachments) {
        if (!identifier(attachment.office) || !route(attachment.desk) || !identifier(attachment.label)) throw Error('Invalid attachment');
        if (attachment.officePublicJwk !== undefined && (attachment.officePublicJwk?.kty !== 'OKP' ||
            attachment.officePublicJwk?.crv !== 'Ed25519' || typeof attachment.officePublicJwk.x !== 'string' ||
            attachment.officePublicJwk.d !== undefined)) throw Error('Invalid Office attachment key');
        if (attachment.relationshipRevision === undefined) attachment.relationshipRevision = 0;
        if (!Number.isSafeInteger(attachment.relationshipRevision) || attachment.relationshipRevision < 0 ||
            attachment.relationshipRevision > current.attachmentRevision) throw Error('Invalid relationship revision');
        attachment.defaultExposition = codes(attachment.defaultExposition);
    }
    if (new Set(current.attachments.map((/** @type {any} */ a) => a.office)).size !== current.attachments.length ||
        new Set(current.gates.map((/** @type {any} */ g) => g.gate)).size !== current.gates.length ||
        new Set(current.accesses.map(keyOf)).size !== current.accesses.length) throw Error('Duplicate Desk state');
    for (const gate of current.gates) if (!identifier(gate.gate) || gate.publicJwk?.crv !== 'Ed25519' ||
        gate.publicJwk?.kty !== 'OKP' || typeof gate.publicJwk.x !== 'string') throw Error('Invalid trusted Gate');
    if (current.gateOrigins !== undefined) {
        if (!Array.isArray(current.gateOrigins)) throw Error('Invalid Gate origin mappings');
        const mappedOrigins = new Set();
        for (const mapping of current.gateOrigins) {
            let url;
            try {url = new URL(mapping.origin);} catch {throw Error('Invalid Gate origin mapping');}
            if (url.protocol !== 'https:' || url.origin !== mapping.origin || url.pathname !== '/' || url.search || url.hash ||
        !identifier(mapping.gate) || !current.gates.some((/** @type {any} */ gate) => gate.gate === mapping.gate) || mappedOrigins.has(mapping.origin))
                throw Error('Invalid Gate origin mapping');
            mappedOrigins.add(mapping.origin);
        }
    }
    for (const access of current.accesses) {
        if (!['gate','account','consumerAccess','office','desk','attempt'].every(name => identifier(access[name])) ||
        typeof access.removed !== 'boolean' || !access.removed && !current.attachments.some((/** @type {any} */ a) => a.office === access.office && a.desk === access.desk))
            throw Error('Invalid Consumer Access');
        access.policy = codes(access.policy);
    }
    const initial = codes(defaultExposition);
    const channels = new Map();
    const invocations = new Set();
    let writing = Promise.resolve();
    /** @param {Pde_Desk_Core_Action} action @returns {Promise<any>} */
    const commit = action => {
        const work = writing.then(async () => {
            const candidate = detach(current);
            const result = action(candidate);
            await save(detach(candidate));
            current = candidate;
            return result;
        });
        writing = work.then(() => {}, () => {});
        return work;
    };
    /** @param {Pde_Desk_Core_Delivery} delivery @returns {any} */
    const attachmentAt = delivery => current.attachments.find((/** @type {any} */ a) => a.office === delivery.office && a.desk === delivery.desk);
    /** @param {Pde_Desk_Core_Delivery} delivery @returns {Pde_Desk_Core_Channel} */
    const channelAt = delivery => {
        const channel = channels.get(delivery.office);
        if (!attachmentAt(delivery) || !channel || channel.communication !== delivery.communication || channel.desk !== delivery.desk)
            throw Error('Stale or unauthenticated attachment channel');
        return channel;
    };
    /** @param {Pde_Wire_Message} message @param {string} operation @returns {boolean} */
    const policyAllows = (message, operation) => {
        const access = current.accesses.find((/** @type {any} */ a) => keyOf(a) === keyOf(message.context));
        return access && !access.removed && access.desk === message.context.desk && access.policy.includes(operation);
    };
    /** @param {Pde_Wire_Message} request @param {string} type @param {any} body @returns {Promise<string>} */
    const response = (request, type, body) => wire.sign(wire.message(type, request.context, body, request.id), identity);
    /** @param {Pde_Wire_Message} request @param {string} reason @returns {Promise<string>} */
    const refused = (request, reason) => response(request, 'invocation.result', {invocation: request.body.invocation,
        outcome: 'not_executed', source: 'desk', reason});
    /** @param {Pde_Wire_Message} request @param {Pde_Desk_Core_Channel} channel @param {Pde_Desk_Core_Delivery} delivery @param {any} verifiedState @returns {Promise<string>} */
    const process = async (request, channel, delivery, verifiedState) => {
        const c = request.context;
        if (c.office !== delivery.office || c.desk !== undefined && c.desk !== delivery.desk) throw Error('Wrong Desk attachment');
        if (request.type === 'access.enroll') {
            if (request.body.deskId !== identity.deskId) throw Error('Wrong Desk identity');
            const approved = await commit(next => {
                // A write queued after signature verification may have revoked/replaced
                // this Gate while this enrollment waited for serialized persistence.
                if (current !== verifiedState || !next.gates.some((/** @type {any} */ g) => g.gate === c.gate)) return false;
                const attachment = next.attachments.find((/** @type {any} */ a) => a.office === c.office && a.desk === c.desk);
                if (!attachment) return false;
                const existing = next.accesses.find((/** @type {any} */ a) => keyOf(a) === keyOf(c));
                if (existing) return !existing.removed && existing.attempt === request.body.attempt && existing.desk === c.desk;
                next.accesses.push({...c, attempt: request.body.attempt, policy: [...attachment.defaultExposition], removed: false});
                return true;
            });
            return response(request, 'access.enrolled', {attempt: request.body.attempt, deskId: identity.deskId,
                enrolled: approved, source: 'desk', ...approved ? {} : {reason: 'Enrollment refused'}});
        }
        if (request.type === 'discovery.request') {
            const access = current.accesses.find((/** @type {any} */ a) => keyOf(a) === keyOf(c));
            const ok = !!access && !access.removed && access.desk === delivery.desk;
            return response(request, 'discovery.result', {desk: delivery.desk, deskId: identity.deskId, ok,
                operations: ok ? access.policy.map((/** @type {string} */ code) => ({code, definition: detach(operations.get(code).definition)})) : [],
                ...ok ? {} : {reason: 'Consumer Access is not enrolled'}});
        }
        if (request.type !== 'invocation.request') throw Error('Unsupported Desk request');
        const invocation = JSON.stringify([c.gate, c.account, c.consumerAccess, request.body.invocation]);
        if (invocations.has(invocation)) throw Error('Duplicate Invocation');
        if (invocations.size >= 4096) throw Error('Desk replay capacity exhausted');
        invocations.add(invocation);
        const operation = operations.get(request.body.operation);
        if (!operation || !policyAllows(request, operation.code)) return refused(request, 'Desk Policy refused the Operation');
        // Recheck the current channel, Policy and Gate trust after any persistence already in flight.
        await writing;
        channelAt(delivery);
        if (current !== verifiedState || channels.get(delivery.office) !== channel || !current.gates.some((/** @type {any} */ g) => g.gate === c.gate) ||
            !policyAllows(request, operation.code)) return refused(request, 'Desk authority changed before execution');
        let execution;
        try {
            // No asynchronous gap between the final local Policy decision and Resource initiation.
            const consumer = Object.freeze({gateId: c.gate, accountId: c.account, consumerAccessId: c.consumerAccess});
            const executionContext = Object.freeze({invocationId: request.body.invocation, consumer});
            const returned = await operation.execute(detach(request.body.arguments), executionContext);
            const report = returned?.evidence;
            if (!['execution-success', 'execution-error', 'not-executed', 'unknown-outcome'].includes(returned?.outcome) ||
                !report || !['desk','resource','unknown'].includes(report.origin) || typeof report.reason !== 'string' || !report.reason.trim() ||
                !['none','possible','confirmed','unknown'].includes(report.effects) ||
                returned.outcome === 'execution-success' && (!Object.hasOwn(returned, 'data') || report.origin !== 'desk') ||
                returned.outcome === 'not-executed' && (report.origin !== 'desk' || report.effects !== 'none') ||
                returned.outcome === 'unknown-outcome' && report.effects === 'none') throw Error('Invalid Resource result');
            execution = {outcome: (/** @type {Record<string,string>} */ ({'execution-success': 'success', 'execution-error': 'execution_error',
                'not-executed': 'not_executed', 'unknown-outcome': 'unknown'}))[returned.outcome],
                source: 'desk', reason: report.reason, ...Object.hasOwn(returned, 'data') ? {result: detach(returned.data)} : {}};
        } catch {
            execution = {outcome: 'unknown', source: 'desk', reason: 'Resource execution did not supply valid final evidence'};
        }
        return response(request, 'invocation.result', {invocation: request.body.invocation, ...execution});
    };
    return Object.freeze({
        deskId: identity.deskId, publicJwk: identity.publicJwk,
        snapshot() {return detach(current);},
        listAccessPolicies() {
            return current.accesses.filter((/** @type {any} */ access) => !access.removed).map((/** @type {any} */ access) => {
                const attachment = current.attachments.find((/** @type {any} */ a) => a.office === access.office && a.desk === access.desk);
                return {context:{deskId:identity.deskId, gate:access.gate, account:access.account,
                    consumerAccess:access.consumerAccess, office:access.office, desk:access.desk},
                officeLabel:attachment.label, enrollmentStatus:'enrolled', gateOAuthStatus:'unknown', policy:[...access.policy]};
            });
        },
        /** @param {any} input */
        async attach({office, desk, label, officePublicJwk, expectedAttachmentRevision, defaultExposition: exposition = initial}) {
            if (!identifier(office) || !route(desk) || !identifier(label)) throw Error('Invalid attachment');
            if (expectedAttachmentRevision !== undefined && (!Number.isSafeInteger(expectedAttachmentRevision) || expectedAttachmentRevision < 0))
                throw Error('Invalid expected attachment revision');
            if (officePublicJwk !== undefined && (officePublicJwk?.kty !== 'OKP' || officePublicJwk?.crv !== 'Ed25519' ||
                typeof officePublicJwk.x !== 'string' || officePublicJwk.d !== undefined)) throw Error('Invalid Office attachment key');
            const policy = codes(exposition);
            return commit(next => {
                if (expectedAttachmentRevision !== undefined && next.attachmentRevision !== expectedAttachmentRevision)
                    throw Error('Office attachment state changed');
                if (next.attachments.some((/** @type {any} */ a) => a.office === office)) throw Error('Office already attached');
                if (next.attachmentRevision === Number.MAX_SAFE_INTEGER) throw Error('Attachment revision exhausted');
                next.attachmentRevision++;
                next.attachments.push({office, desk, label, relationshipRevision:next.attachmentRevision,
                    ...(officePublicJwk ? {officePublicJwk:detach(officePublicJwk)} : {}), defaultExposition: policy});
                return next.attachmentRevision;
            });
        },
        /** @param {string} office @param {JsonWebKey} officePublicJwk @param {number} relationshipRevision */
        async bindOfficeKey(office, officePublicJwk, relationshipRevision) {
            if (officePublicJwk?.kty !== 'OKP' || officePublicJwk?.crv !== 'Ed25519' ||
                typeof officePublicJwk.x !== 'string' || officePublicJwk.d !== undefined ||
                !Number.isSafeInteger(relationshipRevision) || relationshipRevision < 0)
                throw Error('Invalid Office attachment key or revision');
            return commit(next => {
                const attachment = next.attachments.find((/** @type {any} */ a) => a.office === office);
                if (!attachment) throw Error('Unknown attachment');
                if (attachment.relationshipRevision !== relationshipRevision)
                    throw Error('Office attachment relationship changed');
                if (attachment.officePublicJwk && (attachment.officePublicJwk.x !== officePublicJwk.x ||
                    attachment.officePublicJwk.crv !== officePublicJwk.crv || attachment.officePublicJwk.kty !== officePublicJwk.kty))
                    throw Error('Office attachment key replacement requires a new relationship');
                attachment.officePublicJwk = detach(officePublicJwk);
                return attachment.relationshipRevision;
            });
        },
        /** @param {string} office */
        async detach(office) {
            // Stop new traffic before durable removal; retain removed identities as tombstones.
            channels.delete(office);
            return commit(next => {
                next.attachments = next.attachments.filter((/** @type {any} */ a) => a.office !== office);
                for (const access of next.accesses) if (access.office === office) access.removed = true;
            });
        },
        /** @param {JsonWebKey} publicJwk @param {Pde_Desk_Core_GateTrustOptions} [options] @returns {Promise<string>} */
        async trustGate(publicJwk, options = undefined) {
            const gate = await wire.thumbprint(publicJwk);
            const origin = options?.origin;
            const expectedAttachment = options?.expectedAttachment;
            if (origin !== undefined) {
                let url;
                try {url = new URL(origin);} catch {throw Error('Invalid Gate origin');}
                if (url.protocol !== 'https:' || url.origin !== origin || url.pathname !== '/' || url.search || url.hash)
                    throw Error('Invalid Gate origin');
            }
            if (expectedAttachment !== undefined && (!identifier(expectedAttachment?.office) || !route(expectedAttachment?.desk) ||
                !Number.isSafeInteger(expectedAttachment?.relationshipRevision) || expectedAttachment.relationshipRevision < 0))
                throw Error('Invalid expected Desk attachment');
            await commit(next => {
                if (expectedAttachment && !next.attachments.some((/** @type {any} */ record) => record.office === expectedAttachment.office &&
                    record.desk === expectedAttachment.desk && record.relationshipRevision === expectedAttachment.relationshipRevision))
                    throw Error('Desk attachment changed');
                if (origin !== undefined) {
                    next.gateOrigins ??= [];
                    const mapped = next.gateOrigins.find((/** @type {any} */ record) => record.origin === origin);
                    if (mapped && mapped.gate !== gate) throw Error('Gate origin identity changed');
                }
                const existing = next.gates.find((/** @type {any} */ g) => g.gate === gate);
                if (!existing) next.gates.push({gate, publicJwk: detach(publicJwk)});
                if (origin !== undefined && !next.gateOrigins.some((/** @type {any} */ record) => record.origin === origin))
                    next.gateOrigins.push({origin,gate});
            });
            return gate;
        },
        /** @param {string} gate */
        async removeGate(gate) {return commit(next => {
            next.gates = next.gates.filter((/** @type {any} */ g) => g.gate !== gate);
            if (next.gateOrigins) next.gateOrigins = next.gateOrigins.filter((/** @type {any} */ record) => record.gate !== gate);
            // A later trust of this key must not restore Consumer Access enrolled under it.
            for (const access of next.accesses) if (access.gate === gate) access.removed = true;
        });},
        /** @param {string} office @param {Pde_Desk_Core_Codes} value */
        async setDefaultExposition(office, value) {
            const policy = codes(value);
            return commit(next => {
                const attachment = next.attachments.find((/** @type {any} */ a) => a.office === office);
                if (!attachment) throw Error('Unknown attachment');
                attachment.defaultExposition = policy;
            });
        },
        /** @param {any} context @param {Pde_Desk_Core_Codes} value */
        async setPolicy(context, value) {
            const policy = codes(value);
            return commit(next => {
                const access = next.accesses.find((/** @type {any} */ a) => keyOf(a) === keyOf(context));
                if (!access || access.removed) throw Error('Unknown Consumer Access');
                access.policy = policy;
            });
        },
        /** @param {Pde_Desk_Core_PolicyContext} context @param {Pde_Desk_Core_Codes} expected @param {Pde_Desk_Core_Codes} value */
        async updateAccessPolicy(context, expected, value) {
            const target = {...context};
            const previous = codes(expected);
            const policy = codes(value);
            return commit(next => {
                const access = next.accesses.find((/** @type {any} */ a) => keyOf(a) === keyOf(target));
                if (target.deskId !== identity.deskId || !access || access.removed || access.desk !== target.desk ||
                    !next.attachments.some((/** @type {any} */ a) => a.office === target.office && a.desk === target.desk) ||
                    !next.gates.some((/** @type {any} */ gate) => gate.gate === target.gate))
                    throw Error('Unknown or inactive Consumer Access');
                if (access.policy.length !== previous.length || access.policy.some((/** @type {string} */ code, /** @type {number} */ i) => code !== previous[i]))
                    throw Error('Consumer Access Policy changed');
                access.policy = policy;
                return [...policy];
            });
        },
        /** @param {any} context */
        async removeAccess(context) {return commit(next => {
            const access = next.accesses.find((/** @type {any} */ a) => keyOf(a) === keyOf(context));
            if (access) access.removed = true;
        });},
        /** @param {Pde_Desk_Core_Delivery} delivery */
        openCommunication({office, desk, communication}) {
            if (!identifier(communication) || !attachmentAt({office, desk, communication})) throw Error('Attachment approval required');
            channels.set(office, {communication, desk, seen: new Map()});
        },
        /** @param {{office:string;communication:string}} delivery */
        closeCommunication({office, communication}) {
            if (channels.get(office)?.communication === communication) channels.delete(office);
        },
        /** @param {string} compact @param {Pde_Desk_Core_Delivery} delivery */
        async receive(compact, delivery) {
            const channel = channelAt(delivery);
            const candidate = wire.inspect(compact);
            const verifiedState = current;
            const gate = verifiedState.gates.find((/** @type {any} */ g) => g.gate === candidate.context.gate);
            if (!gate || gate.gate !== await wire.thumbprint(gate.publicJwk)) throw Error('Untrusted Gate');
            const request = await wire.verify(compact, gate.publicJwk);
            // State commits replace the immutable snapshot. Requiring the same snapshot
            // binds this proof to the trust state inspected before asynchronous verification.
            if (current !== verifiedState || channelAt(delivery) !== channel) throw Error('Attachment or trust changed');
            const duplicate = channel.seen.get(request.id);
            if (duplicate) {
                if (duplicate.compact !== compact || request.type !== 'access.enroll') throw Error('Duplicate or conflicting request');
                const access = current.accesses.find((/** @type {any} */ a) => keyOf(a) === keyOf(request.context));
                if (!access || access.removed || access.desk !== delivery.desk)
                    return response(request, 'access.enrolled', {attempt: request.body.attempt, deskId: identity.deskId,
                        enrolled: false, source: 'desk', reason: 'Enrollment refused'});
                return duplicate.result;
            }
            if (channel.seen.size >= 1024) throw Error('Attachment replay capacity exhausted');
            const result = process(request, channel, delivery, verifiedState);
            channel.seen.set(request.id, {compact, result});
            return result;
        },
    });
}

/** @param {object} deps @param {Pde_Wire_Service} deps.wire @returns {Pde_Desk_Core_CreateDesk} */
export function createDesk({wire}) {return options => createDeskRuntime({...options,wire});}
/** @param {object} deps @param {Pde_Wire_Service} deps.wire @returns {Pde_Desk_Core_CreateDesk} */
export default function Desk({wire}) {return options => createDeskRuntime({...options,wire});}
export const __deps__ = Object.freeze({default:Object.freeze({wire:'Pde_Wire_Wire$'}), createDesk:Object.freeze({wire:'Pde_Wire_Wire$'})});
