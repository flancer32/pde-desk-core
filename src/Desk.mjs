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
 * @param {Pde_Desk_Core_ArgumentPolicy} [deps.allowArguments]
 * @returns {Pde_Desk_Core_Service} */
export function createDesk({wire, identity, adapters, defaultExposition = [], state = null,
    save = async () => {}, allowArguments = () => true}) {
    if (!identifier(identity?.deskId) || !identity.privateKey || !identity.publicJwk || !wire) throw Error('Invalid Desk capabilities');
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
    let current = state === null ? {version: 3, deskId: identity.deskId, attachments: [], gates: [], accesses: []} : detach(state);
    if (current.version !== 3 || current.deskId !== identity.deskId ||
        !['attachments', 'gates', 'accesses'].every(name => Array.isArray(current[name]))) throw Error('Invalid Desk state');
    // Stored records are local authority, never transport assertions; reject malformed records.
    for (const attachment of current.attachments) {
        if (!identifier(attachment.office) || !route(attachment.desk) || !identifier(attachment.label)) throw Error('Invalid attachment');
        attachment.defaultExposition = codes(attachment.defaultExposition);
    }
    if (new Set(current.attachments.map(a => a.office)).size !== current.attachments.length ||
        new Set(current.gates.map(g => g.gate)).size !== current.gates.length ||
        new Set(current.accesses.map(keyOf)).size !== current.accesses.length) throw Error('Duplicate Desk state');
    for (const gate of current.gates) if (!identifier(gate.gate) || gate.publicJwk?.crv !== 'Ed25519' ||
        gate.publicJwk?.kty !== 'OKP' || typeof gate.publicJwk.x !== 'string') throw Error('Invalid trusted Gate');
    for (const access of current.accesses) {
        if (!['gate','account','consumerAccess','office','desk','attempt'].every(name => identifier(access[name])) ||
            typeof access.removed !== 'boolean' || !current.attachments.some(a => a.office === access.office && a.desk === access.desk))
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
    const attachmentAt = delivery => current.attachments.find(a => a.office === delivery.office && a.desk === delivery.desk);
    /** @param {Pde_Desk_Core_Delivery} delivery @returns {Pde_Desk_Core_Channel} */
    const channelAt = delivery => {
        const channel = channels.get(delivery.office);
        if (!attachmentAt(delivery) || !channel || channel.communication !== delivery.communication || channel.desk !== delivery.desk)
            throw Error('Stale or unauthenticated attachment channel');
        return channel;
    };
    /** @param {Pde_Wire_Message} message @param {string} operation @returns {boolean} */
    const allowed = (message, operation) => {
        const access = current.accesses.find(a => keyOf(a) === keyOf(message.context));
        return access && !access.removed && access.desk === message.context.desk && access.policy.includes(operation) &&
            allowArguments({context: detach(message.context), operation, arguments: detach(message.body.arguments)}) === true;
    };
    /** @param {Pde_Wire_Message} request @param {string} type @param {any} body @returns {Promise<string>} */
    const response = (request, type, body) => wire.sign(wire.message(type, request.context, body, request.id), identity);
    /** @param {Pde_Wire_Message} request @param {string} reason @returns {Promise<string>} */
    const refused = (request, reason) => response(request, 'invocation.result', {invocation: request.body.invocation,
        outcome: 'not_executed', source: 'desk', reason});
    /** @param {Pde_Wire_Message} request @param {Pde_Desk_Core_Channel} channel @param {Pde_Desk_Core_Delivery} delivery @returns {Promise<string>} */
    const process = async (request, channel, delivery) => {
        const c = request.context;
        if (c.office !== delivery.office || c.desk !== undefined && c.desk !== delivery.desk) throw Error('Wrong Desk attachment');
        if (request.type === 'access.enroll') {
            if (request.body.deskId !== identity.deskId) throw Error('Wrong Desk identity');
            const approved = await commit(next => {
                const attachment = next.attachments.find(a => a.office === c.office && a.desk === c.desk);
                if (!attachment) return false;
                const existing = next.accesses.find(a => keyOf(a) === keyOf(c));
                if (existing) return !existing.removed && existing.attempt === request.body.attempt && existing.desk === c.desk;
                next.accesses.push({...c, attempt: request.body.attempt, policy: [...attachment.defaultExposition], removed: false});
                return true;
            });
            return response(request, 'access.enrolled', {attempt: request.body.attempt, deskId: identity.deskId,
                enrolled: approved, source: 'desk', ...approved ? {} : {reason: 'Enrollment refused'}});
        }
        if (request.type === 'discovery.request') {
            const access = current.accesses.find(a => keyOf(a) === keyOf(c));
            const ok = !!access && !access.removed && access.desk === delivery.desk;
            return response(request, 'discovery.result', {desk: delivery.desk, deskId: identity.deskId, ok,
                operations: ok ? access.policy.map(code => ({code, definition: detach(operations.get(code).definition)})) : [],
                ...ok ? {} : {reason: 'Consumer Access is not enrolled'}});
        }
        if (request.type !== 'invocation.request') throw Error('Unsupported Desk request');
        const invocation = JSON.stringify([c.gate, c.account, c.consumerAccess, request.body.invocation]);
        if (invocations.has(invocation)) throw Error('Duplicate Invocation');
        if (invocations.size >= 4096) throw Error('Desk replay capacity exhausted');
        invocations.add(invocation);
        const operation = operations.get(request.body.operation);
        if (!operation || !allowed(request, operation.code)) return refused(request, 'Desk Policy refused the Operation or arguments');
        // Recheck the current channel, Policy and Gate trust after any persistence already in flight.
        await writing;
        channelAt(delivery);
        if (channels.get(delivery.office) !== channel || !current.gates.some(g => g.gate === c.gate) ||
            !allowed(request, operation.code)) return refused(request, 'Desk authority changed before execution');
        let execution;
        try {
            // No asynchronous gap between the final local Policy decision and Resource initiation.
            const returned = await operation.execute(detach(request.body.arguments), {invocationId: request.body.invocation});
            const report = returned?.evidence;
            if (!['execution-success', 'execution-error', 'not-executed', 'unknown-outcome'].includes(returned?.outcome) ||
                !report || !['desk','resource','unknown'].includes(report.origin) || typeof report.reason !== 'string' || !report.reason.trim() ||
                !['none','possible','confirmed','unknown'].includes(report.effects) ||
                returned.outcome === 'execution-success' && (!Object.hasOwn(returned, 'data') || report.origin !== 'desk') ||
                returned.outcome === 'not-executed' && (report.origin !== 'desk' || report.effects !== 'none') ||
                returned.outcome === 'unknown-outcome' && report.effects === 'none') throw Error('Invalid Resource result');
            execution = {outcome: ({'execution-success': 'success', 'execution-error': 'execution_error',
                'not-executed': 'not_executed', 'unknown-outcome': 'unknown'})[returned.outcome],
                source: 'desk', reason: report.reason, ...Object.hasOwn(returned, 'data') ? {result: detach(returned.data)} : {}};
        } catch {
            execution = {outcome: 'unknown', source: 'desk', reason: 'Resource execution did not supply valid final evidence'};
        }
        return response(request, 'invocation.result', {invocation: request.body.invocation, ...execution});
    };
    return Object.freeze({
        deskId: identity.deskId, publicJwk: identity.publicJwk,
        snapshot() {return detach(current);},
        async attach({office, desk, label, defaultExposition: exposition = initial}) {
            if (!identifier(office) || !route(desk) || !identifier(label)) throw Error('Invalid attachment');
            const policy = codes(exposition);
            return commit(next => {
                if (next.attachments.some(a => a.office === office)) throw Error('Office already attached');
                next.attachments.push({office, desk, label, defaultExposition: policy});
            });
        },
        async detach(office) {
            // Stop new traffic before durable deletion; other attachments remain independent.
            channels.delete(office);
            return commit(next => {
                next.attachments = next.attachments.filter(a => a.office !== office);
                next.accesses = next.accesses.filter(a => a.office !== office);
            });
        },
        async trustGate(publicJwk) {
            const gate = await wire.thumbprint(publicJwk);
            await commit(next => {
                const existing = next.gates.find(g => g.gate === gate);
                if (!existing) next.gates.push({gate, publicJwk: detach(publicJwk)});
            });
            return gate;
        },
        async removeGate(gate) {return commit(next => {next.gates = next.gates.filter(g => g.gate !== gate);});},
        async setDefaultExposition(office, value) {
            const policy = codes(value);
            return commit(next => {
                const attachment = next.attachments.find(a => a.office === office);
                if (!attachment) throw Error('Unknown attachment');
                attachment.defaultExposition = policy;
            });
        },
        async setPolicy(context, value) {
            const policy = codes(value);
            return commit(next => {
                const access = next.accesses.find(a => keyOf(a) === keyOf(context));
                if (!access || access.removed) throw Error('Unknown Consumer Access');
                access.policy = policy;
            });
        },
        async removeAccess(context) {return commit(next => {
            const access = next.accesses.find(a => keyOf(a) === keyOf(context));
            if (access) access.removed = true;
        });},
        openCommunication({office, desk, communication}) {
            if (!identifier(communication) || !attachmentAt({office, desk, communication})) throw Error('Attachment approval required');
            channels.set(office, {communication, desk, seen: new Map()});
        },
        closeCommunication({office, communication}) {
            if (channels.get(office)?.communication === communication) channels.delete(office);
        },
        async receive(compact, delivery) {
            const channel = channelAt(delivery);
            const candidate = wire.inspect(compact);
            const gate = current.gates.find(g => g.gate === candidate.context.gate);
            if (!gate || gate.gate !== await wire.thumbprint(gate.publicJwk)) throw Error('Untrusted Gate');
            const request = await wire.verify(compact, gate.publicJwk);
            if (channelAt(delivery) !== channel || !current.gates.includes(gate)) throw Error('Attachment or trust changed');
            const duplicate = channel.seen.get(request.id);
            if (duplicate) {
                if (duplicate.compact !== compact || request.type !== 'access.enroll') throw Error('Duplicate or conflicting request');
                return duplicate.result;
            }
            if (channel.seen.size >= 1024) throw Error('Attachment replay capacity exhausted');
            const result = process(request, channel, delivery);
            channel.seen.set(request.id, {compact, result});
            return result;
        },
    });
}

/** @param {object} deps
 * @param {Pde_Desk_Core_Options} deps.options
 * @returns {Pde_Desk_Core_Service} */
export default function Desk({options}) {return createDesk(options);}
export const __deps__ = Object.freeze({default:Object.freeze({options:'Pde_Desk_Core_Api_Options$'}), createDesk:Object.freeze({wire:'Pde_Wire_Wire$', identity:'Pde_Desk_Core_Api_Identity', adapters:'Pde_Desk_Core_Api_Adapters'})});
