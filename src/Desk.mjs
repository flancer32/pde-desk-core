// @ts-check
/** @namespace Pde_Desk_Core_Desk
 * @description Portable Desk attachment, trust, Consumer Policy and execution decisions. */
/** @param {string} value @returns {boolean} */
const route = value => typeof value === 'string' && /^[a-z][a-z0-9_]{0,31}$/.test(value);
/** @param {any} value @returns {boolean} */
const operationCode = value => typeof value === 'string' && value.length > 0 && value.isWellFormed();
/** @param {string} value @returns {boolean} */
const identifier = value => typeof value === 'string' && value.length > 0 && value.length <= 256;
/** @param {string} value @returns {boolean} */
const uuid = value => typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
/** @param {string} value @returns {boolean} */
const gateId = value => typeof value === 'string' && /^[A-Za-z0-9_-]{43}$/.test(value);
/** @param {any} context @returns {string} */
const keyOf = context => JSON.stringify([context.gate, context.account, context.consumer, context.office, context.desk]);
/** @param {any} value @returns {any} */
const detach = value => structuredClone(value);

/** @param {object} deps
 * @param {Pde_Wire_Service} deps.wire
 * @param {Pde_Desk_Core_Identity} deps.identity
 * @param {Pde_Desk_Core_Adapters} deps.adapters
 * @param {Pde_Desk_Core_Codes} [deps.defaultExposition]
 * @param {any} [deps.state]
 * @param {string} [deps.historyMode]
 * @param {Pde_Desk_Core_Save} [deps.save]
 * @param {any} [deps.logger]
 * @param {Pde_Desk_Core_DispatchOperation} [deps.dispatchOperation]
 * @returns {Pde_Desk_Core_Service} */
function createDeskRuntime({wire, identity, adapters, defaultExposition = [], state = null, historyMode,
    save = async () => {}, dispatchOperation, logger}) {
    if (!uuid(identity?.deskId) || !identity.privateKey || identity.publicJwk?.kty !== 'OKP' ||
        identity.publicJwk?.crv !== 'Ed25519' || typeof identity.publicJwk.x !== 'string' ||
        identity.publicJwk.d !== undefined || !wire || dispatchOperation !== undefined && typeof dispatchOperation !== 'function')
        throw Error('Invalid Desk capabilities');
    /** @param {Pde_Desk_Core_Adapters} value @returns {any} */
    const buildOperations = value => {
    const operations = new Map();
    for (const adapter of value) for (const operation of adapter.operations) {
        if (!operationCode(operation.code) || operations.has(operation.code) || typeof operation.execute !== 'function' ||
            operation.definition?.format !== 'urn:pde:definition:json-schema:1' ||
            typeof operation.definition.document?.description !== 'string')
            throw Error('Invalid Resource Operation');
        operations.set(operation.code, {...operation, definition: detach(operation.definition)});
    }
    return operations;
    };
    let operations = buildOperations(adapters);
    /** @param {Pde_Desk_Core_Codes} value @returns {Pde_Desk_Core_Codes} */
    const codes = value => {
        if (!Array.isArray(value) || new Set(value).size !== value.length ||
            value.some(code => !operationCode(code))) throw Error('Invalid local Policy');
        return [...value].sort();
    };
    let current = state === null ? {version:5,deskId:identity.deskId,historyMode:historyMode??'complete',attachmentHistory:[],gateHistory:[],
        attachments:[],gates:[],gateOrigins:[],consumers:[]} : detach(state);
    if (current.version===4) current={...current,version:5,historyMode:'legacy-unknown',attachmentHistory:[],gateHistory:[],
        // v4 did not require the optional origin index.  Materialize the
        // empty index during the upgrade so snapshots can safely cross the
        // serialized trust-commit guard.
        gateOrigins:current.gateOrigins===undefined ? [] : current.gateOrigins};
    if (current.version !== 5 || !['complete','legacy-unknown'].includes(current.historyMode) ||
        !Array.isArray(current.attachmentHistory)||!Array.isArray(current.gateHistory)||current.deskId !== identity.deskId ||
        !['attachments', 'gates', 'consumers'].every(name => Array.isArray(current[name]))) throw Error('Invalid Desk state');
    /** @param {any} rows @param {any} match @returns {any} */
    const latestHistory=(rows,match)=>rows.filter(match).sort((/** @type {any} */ a,/** @type {any} */ b)=>b.generation-a.generation)[0];
    /** @param {any} rows @param {any} match @returns {number} */
    const nextHistoryGeneration=(rows,match)=>Math.max(0,...rows.filter(match).map((/** @type {any} */ a)=>a.generation))+1;
    /**
     * Return the Gate-owned state which an approval must not silently cross.
     * The projection deliberately includes the exact origin binding and the
     * relevant tombstone generations; a matching key alone is not continuity.
     * @param {any} state @param {string} gate @param {string} [origin]
     * @returns {any}
     */
    const gateState = (state, gate, origin) => {
        const exactOrigin = origin ?? null;
        const record = state.gates?.find((/** @type {any} */ item) => item.gate === gate);
        const mapping = origin === undefined ? undefined : state.gateOrigins?.find((/** @type {any} */ item) => item.origin === origin);
        const exactHistory = /** @type {any} */ (latestHistory(state.gateHistory ?? [], (/** @type {any} */ item) => item.gate === gate && item.origin === exactOrigin));
        const identityHistory = /** @type {any} */ (latestHistory(state.gateHistory ?? [], (/** @type {any} */ item) => item.gate === gate));
        const originHistory = origin === undefined ? undefined : /** @type {any} */ (latestHistory(state.gateHistory ?? [], (/** @type {any} */ item) => item.origin === origin));
        return {
            gate, origin: exactOrigin, publicJwk: record?.publicJwk ?? null, mappedGate: mapping?.gate ?? null,
            exactHistory: exactHistory ? {generation:exactHistory.generation,state:exactHistory.state} : null,
            identityHistory: identityHistory ? {generation:identityHistory.generation,state:identityHistory.state} : null,
            originHistory: originHistory ? {generation:originHistory.generation,state:originHistory.state} : null,
        };
    };
    for(const item of current.attachmentHistory)if(!uuid(item.office)||!route(item.desk)||!Number.isSafeInteger(item.generation)||item.generation<1||
        !['active','removed'].includes(item.state))throw Error('Invalid Office attachment history');
    for(const item of current.gateHistory)if(!gateId(item.gate)||item.origin!==null&&typeof item.origin!=='string'||
        !Number.isSafeInteger(item.generation)||item.generation<1||!['active','removed'].includes(item.state))
        throw Error('Invalid Gate trust history');
    if (current.attachmentRevision === undefined) current.attachmentRevision = 0;
    if (!Number.isSafeInteger(current.attachmentRevision) || current.attachmentRevision < 0) throw Error('Invalid attachment revision');
    // Stored records are local authority, never transport assertions; reject malformed records.
    for (const attachment of current.attachments) {
        if (!uuid(attachment.office) || !route(attachment.desk) || !identifier(attachment.label)) throw Error('Invalid attachment');
        if (attachment.origin !== undefined && (typeof attachment.origin !== 'string' || (()=>{try {const url=new URL(attachment.origin); return url.protocol!=='https:' || url.origin!==attachment.origin || url.pathname!=='/' || url.search!=='' || url.hash!=='';} catch {return true;}})())) throw Error('Invalid attachment origin');
        if (attachment.officePublicJwk !== undefined && (attachment.officePublicJwk?.kty !== 'OKP' ||
            attachment.officePublicJwk?.crv !== 'Ed25519' || typeof attachment.officePublicJwk.x !== 'string' ||
            attachment.officePublicJwk.d !== undefined)) throw Error('Invalid Office attachment key');
        if (attachment.officeFingerprint !== undefined && (typeof attachment.officeFingerprint !== 'string' || !attachment.officeFingerprint))
            throw Error('Invalid Office attachment fingerprint');
        if (attachment.relationshipRevision === undefined) attachment.relationshipRevision = 0;
        if (!Number.isSafeInteger(attachment.relationshipRevision) || attachment.relationshipRevision < 0 ||
            attachment.relationshipRevision > current.attachmentRevision) throw Error('Invalid relationship revision');
        if(attachment.officeMetadata!==undefined&&(!Array.isArray(attachment.officeMetadata)||attachment.officeMetadata.some((/** @type {any} */ metadata)=>
            !gateId(metadata?.gate)||!uuid(metadata?.account)||metadata.office!==attachment.office||!route(metadata?.officeCode)||
            !current.gates.some((/** @type {any} */ gate)=>gate.gate===metadata.gate)||metadata.source!=='office-channel'||
            !Number.isSafeInteger(metadata.observedAt)||metadata.observedAt<0)||
            new Set(attachment.officeMetadata.map((/** @type {any} */ metadata)=>JSON.stringify([metadata.gate,metadata.account]))).size!==attachment.officeMetadata.length))
            throw Error('Invalid Office display metadata');
        attachment.defaultExposition = codes(attachment.defaultExposition);
    }
    if (new Set(current.attachments.map((/** @type {any} */ a) => a.office)).size !== current.attachments.length ||
        new Set(current.gates.map((/** @type {any} */ g) => g.gate)).size !== current.gates.length ||
        new Set(current.consumers.map(keyOf)).size !== current.consumers.length) throw Error('Duplicate Desk state');
    for (const gate of current.gates) if (!gateId(gate.gate) || gate.publicJwk?.crv !== 'Ed25519' ||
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
    for (const consumer of current.consumers) {
        if (!gateId(consumer.gate) || !uuid(consumer.account) || !uuid(consumer.consumer) || !uuid(consumer.office) ||
        !route(consumer.desk) ||
        typeof consumer.removed !== 'boolean' || typeof consumer.detached !== 'boolean' ||
        !consumer.removed && !current.attachments.some((/** @type {any} */ a) => a.office === consumer.office && a.desk === consumer.desk))
            throw Error('Invalid local Consumer relationship');
        for(const metadata of [consumer.officeMetadata,consumer.consumerMetadata])if(metadata!==undefined&&metadata!==null&&
            (!metadata||metadata.source!=='office-channel'||!Number.isSafeInteger(metadata.observedAt)||metadata.observedAt<0))
            throw Error('Invalid Consumer display metadata');
        if(consumer.officeMetadata!==undefined&&consumer.officeMetadata!==null&&
            (typeof consumer.officeMetadata.officeCode!=='string'||!route(consumer.officeMetadata.officeCode)))
            throw Error('Invalid Office display metadata');
        if(consumer.consumerMetadata!==undefined&&consumer.consumerMetadata!==null&&
            consumer.consumerMetadata.name!==null&&(typeof consumer.consumerMetadata.name!=='string'||
                consumer.consumerMetadata.name!==consumer.consumerMetadata.name.normalize('NFC').trim()||
                [...consumer.consumerMetadata.name].length>120||/[\u0000-\u001f\u007f-\u009f]/u.test(consumer.consumerMetadata.name)))
            throw Error('Invalid Consumer display metadata');
        consumer.policy = codes(consumer.policy);
    }
    const initial = codes(defaultExposition);
    if (initial.some(code => !operations.has(code))) throw Error('Invalid local Policy');
    const log=logger?.forSource('Pde_Desk_Core_Desk')??Object.freeze({debug(){},info(){},warn(){},error(){}});
    /** @param {string} level @param {string} message @param {Record<string, any>} data */
    const diagnostic = (level,message,data) => {try {log[level](message,data);} catch {}};
    diagnostic('info','Desk Runtime initialized',{stage:'runtime.initialize'});
    const channels = new Map();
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
        if (!attachmentAt(delivery) || !channel || channel.state !== 'open' || channel.communication !== delivery.communication || channel.desk !== delivery.desk)
            throw Error('Stale or unauthenticated attachment channel');
        return channel;
    };
    /** @param {Pde_Wire_Message} message @param {string} operation @returns {boolean} */
    const policyAllows = (message, operation) => {
        const consumer = current.consumers.find((/** @type {any} */ a) => keyOf(a) === keyOf(message.context));
        return consumer && !consumer.removed && consumer.policy.includes(operation);
    };
    /** @param {Pde_Wire_Message} request @param {string} type @param {any} body @returns {Promise<string>} */
    const response = (request, type, body) => wire.sign(wire.message(type, request.context, body, request.id), identity);
    /** @param {Pde_Wire_Message} request @param {any} body @param {string} diagnosticId @returns {Promise<string>} */
    const invocationResponse = async (request,body,diagnosticId) => {
        try {return await response(request,'invocation.result',body);}
        catch {
            diagnostic('error','Invocation response signing failed',{stage:'invocation.response',diagnosticId,
                invocationId:request.body.invocation,outcome:'unknown',causeCode:'RESPONSE_SIGNING_FAILED'});
            throw Error('Desk response signing failed');
        }
    };
    /** @param {Pde_Wire_Message} request @param {string} reason @param {string} diagnosticId @returns {Promise<string>} */
    const refused = (request, reason,diagnosticId) => invocationResponse(request,{deskId: identity.deskId, invocation: request.body.invocation,
        outcome: 'not_executed', source: 'desk', reason},diagnosticId);
    /** @param {Pde_Wire_Message} request @param {Pde_Desk_Core_Channel} channel @param {Pde_Desk_Core_Delivery} delivery @param {any} verifiedState @returns {Promise<string>} */
    const process = async (request, channel, delivery, verifiedState) => {
        const c = request.context;
        const diagnosticId=crypto.randomUUID();
        if (c.office !== delivery.office || c.desk !== undefined && c.desk !== delivery.desk) throw Error('Wrong Desk attachment');
        if (request.body.deskId !== identity.deskId) throw Error('Wrong Desk identity');
        /** Initialize a missing relationship only after request provenance and attachment verification. @returns {Promise<boolean>} */
        const initialize = async () => {
            const existing = current.consumers.find((/** @type {any} */ consumer) => keyOf(consumer) === keyOf(c));
            if (existing) return !existing.removed;
            const initialized = await commit(next => {
                if (channels.get(delivery.office) !== channel ||
                    !next.gates.some((/** @type {any} */ gate) => gate.gate === c.gate &&
                        JSON.stringify(gate.publicJwk) === JSON.stringify(verifiedState.gates.find((/** @type {any} */ item) => item.gate === c.gate)?.publicJwk)))
                    return false;
                const attachment = next.attachments.find((/** @type {any} */ item) => item.office === c.office && item.desk === c.desk);
                if (!attachment) return false;
                const currentConsumer = next.consumers.find((/** @type {any} */ consumer) => keyOf(consumer) === keyOf(c));
                if (currentConsumer) return !currentConsumer.removed;
                next.consumers.push({...c, policy:[...attachment.defaultExposition], removed:false, detached:false});
                return true;
            });
            return initialized;
        };
        if (request.type === 'discovery.request') {
            const started = Date.now();
            const active = await initialize();
            const consumer = current.consumers.find((/** @type {any} */ a) => keyOf(a) === keyOf(c));
            const ok = active && !!consumer && !consumer.removed;
            diagnostic('debug','Discovery admission completed',{stage:'discovery.admission',diagnosticId,office:c.office,desk:c.desk,
                ...(uuid(request.id)?{messageId:request.id}:{}),outcome:ok?'accepted':'refused'});
            const permitted=ok?consumer.policy.filter((/** @type {string} */ code) => operations.has(code)):[];
            const wireCodes = ['WIRE_INVALID_CONTENT','WIRE_JSON_TOO_LARGE','WIRE_COMPACT_TOO_LARGE',
                'WIRE_OPERATION_COUNT_LIMIT','WIRE_TOKEN_LIMIT','WIRE_DEPTH_LIMIT'];
            /** @param {unknown} error @param {string} stage @returns {never} */
            const failDiscovery = (error,stage) => {
                const code = error instanceof Error && 'code' in error && typeof error.code === 'string' && wireCodes.includes(error.code)
                    ? error.code : 'DISCOVERY_RESPONSE_FAILED';
                const source=/** @type {any} */ (error);
                const measurements=Object.fromEntries(['actualBytes','limitBytes','jsonBytes','actualCount','limitCount','actualDepth','limitDepth']
                    .filter(key=>Number.isSafeInteger(source?.[key])&&source[key]>=0&&source[key]<=1000000000).map(key=>[key,source[key]]));
                const details = {stage,causeCode:code,operationCount:permitted.length,durationMs:Date.now()-started,...measurements};
                diagnostic('error','Discovery response failed',{...details,diagnosticId,
                    ...(uuid(request.id)?{messageId:request.id}:{}),outcome:'failed'});
                throw Object.assign(Error('Discovery response failed'),details);
            };
            let message;
            try {
                const body={deskId: identity.deskId, ok,
                    operations:permitted.map((/** @type {string} */ code)=>({code,definition:detach(operations.get(code).definition)})),
                    ...ok ? {} : {reason: 'Consumer is not authorized'}};
                message=wire.message('discovery.result', request.context, body, request.id);
            }
            catch (error) {return failDiscovery(error,'discovery.response.validation');}
            try {
                const compact=await wire.sign(message,identity);
                const first=compact.indexOf('.'),second=compact.indexOf('.',first+1);
                diagnostic('info','Discovery response signed',{stage:'discovery.response',diagnosticId,
                    ...(uuid(request.id)?{messageId:request.id}:{}),outcome:'succeeded',
                    operationCount:permitted.length,durationMs:Date.now()-started,compactBytes:compact.length,
                    ...(first>=0&&second>first?{jsonBytes:Math.floor((second-first-1)*3/4)}:{})});
                return compact;
            } catch (error) {return failDiscovery(error,'discovery.response.signing');}
        }
        if (request.type !== 'invocation.request') throw Error('Unsupported Desk request');
        const invocationId=request.body.invocation;
        const active = await initialize();
        const operation = operations.get(request.body.operation);
        if (!active || !operation || !policyAllows(request, operation.code)) {
            const reason='Desk Policy refused the Operation';
            diagnostic('warn','Invocation refused by local Policy',{stage:'invocation.admission',diagnosticId,
                invocationId,...(operation?{operation:operation.code}:{}),outcome:'not_executed',causeCode:'DESK_POLICY_REFUSED',reason});
            return refused(request,reason,diagnosticId);
        }
        // Recheck the current channel, Policy and Gate trust after any persistence already in flight.
        await writing;
        /** @returns {boolean} */
        const authorityCurrent=()=>channels.get(delivery.office)===channel&&channel.state==='open'&&channel.communication===delivery.communication&&
            channel.desk===delivery.desk&&!!attachmentAt(delivery)&&current.gates.some((/** @type {any} */ g) => g.gate === c.gate)&&
            !!policyAllows(request, operation.code);
        if (!authorityCurrent()) {
            diagnostic('warn','Invocation authority changed before Resource dispatch',{stage:'invocation.admission',diagnosticId,
                invocationId,operation:operation.code,outcome:'not_executed',causeCode:'DESK_AUTHORITY_CHANGED'});
            return refused(request, 'Desk authority changed before execution',diagnosticId);
        }
        const correlation={diagnosticId,invocationId};
        diagnostic('info','Invocation admitted at Desk',{stage:'invocation.admission',...correlation,operation:operation.code,outcome:'accepted'});
        let execution;
        try {
            // No asynchronous gap between the final local Policy decision and Resource initiation.
            const consumer = Object.freeze({gateId: c.gate, accountId: c.account, consumerId: c.consumer});
            const executionContext = Object.freeze({invocationId: request.body.invocation, consumer});
            diagnostic('info','Resource dispatch started',{stage:'resource.dispatch',...correlation,operation:operation.code});
            const returned = dispatchOperation
                ? await dispatchOperation({operation, arguments:detach(request.body.arguments), executionContext, delivery})
                : await operation.execute(detach(request.body.arguments), executionContext);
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
            diagnostic('info','Resource result validated',{stage:'resource.result',...correlation,
                operation:operation.code,resourceOutcome:returned.outcome,resourceOrigin:report.origin,effects:report.effects,
                causeCode:returned.outcome==='execution-success'?'RESOURCE_COMPLETED':`RESOURCE_${returned.outcome.replaceAll('-','_').toUpperCase()}`});
        } catch (error) {
            let invalidEvidence=false;
            try {invalidEvidence=error instanceof Error&&Object.getOwnPropertyDescriptor(error,'message')?.value==='Invalid Resource result';} catch {}
            const causeCode=invalidEvidence?'RESOURCE_EVIDENCE_INVALID':'RESOURCE_EXECUTION_FAILED';
            diagnostic('error','Resource did not provide valid final execution evidence',{stage:'resource.result',...correlation,
                operation:operation.code,outcome:'unknown',causeCode,err:Error(causeCode)});
            execution = {outcome: 'unknown', source: 'desk', reason: 'Resource execution did not supply valid final evidence'};
        }
        const signedResponse=await invocationResponse(request,{deskId: identity.deskId, invocation: invocationId, ...execution},diagnosticId);
        diagnostic('info','Invocation response signed at Desk',{stage:'invocation.response',...correlation,
            operation:operation.code,outcome:execution.outcome,source:execution.source});
        return signedResponse;
    };
    return Object.freeze({
        deskId: identity.deskId, publicJwk: identity.publicJwk,
        /** @param {Pde_Desk_Core_Adapters} value */
        replaceAdapters(value) {operations = buildOperations(value);},
        snapshot() {return detach(current);},
        listConsumerPolicies() {
            return current.consumers.filter((/** @type {any} */ consumer) => !consumer.removed).map((/** @type {any} */ consumer) => {
                const attachment = current.attachments.find((/** @type {any} */ a) => a.office === consumer.office && a.desk === consumer.desk);
                const officeMetadata=attachment.officeMetadata?.find((/** @type {any} */ item)=>item.gate===consumer.gate&&item.account===consumer.account);
                return {context:{deskId:identity.deskId, gate:consumer.gate, account:consumer.account,
                    consumer:consumer.consumer, office:consumer.office, desk:consumer.desk},
                deskLabel:attachment.label, officeName:officeMetadata?.officeCode,
                consumerName:consumer.consumerMetadata?.name, officeMetadata:officeMetadata?detach(officeMetadata):undefined,
                consumerMetadata:consumer.consumerMetadata?detach(consumer.consumerMetadata):undefined,
                gateOAuthStatus:'unknown', policy:[...consumer.policy]};
            });
        },
        /** @param {any} input */
        async attach({office, desk, label, origin, officePublicJwk, expectedAttachmentRevision, confirmed = false, validateCurrent,
            defaultExposition: exposition = initial}) {
            if (!identifier(office) || !route(desk) || !identifier(label)) throw Error('Invalid attachment');
            if (origin !== undefined && (typeof origin !== 'string' || (()=>{try {const url=new URL(origin); return url.protocol!=='https:' || url.origin!==origin || url.pathname!=='/' || url.search!=='' || url.hash!=='';} catch {return true;}})())) throw Error('Invalid attachment origin');
            if(validateCurrent!==undefined&&typeof validateCurrent!=='function')throw Error('Invalid Desk attachment guard');
            if (expectedAttachmentRevision !== undefined && (!Number.isSafeInteger(expectedAttachmentRevision) || expectedAttachmentRevision < 0))
                throw Error('Invalid expected attachment revision');
            if (officePublicJwk !== undefined && (officePublicJwk?.kty !== 'OKP' || officePublicJwk?.crv !== 'Ed25519' ||
                typeof officePublicJwk.x !== 'string' || officePublicJwk.d !== undefined)) throw Error('Invalid Office attachment key');
            const policy = codes(exposition);
            if (policy.some(code => !operations.has(code))) throw Error('Invalid local Policy');
            const officeFingerprint = officePublicJwk ? await wire.thumbprint(officePublicJwk) : undefined;
            return commit(next => {
                if(validateCurrent&&validateCurrent()!==true)throw Error('Desk attachment attempt is no longer current');
                if (expectedAttachmentRevision !== undefined && next.attachmentRevision !== expectedAttachmentRevision)
                    throw Error('Office attachment state changed');
                if (next.attachments.some((/** @type {any} */ a) => a.office === office)) throw Error('Office already attached');
                const history=latestHistory(next.attachmentHistory,(/** @type {any} */ item)=>item.office===office);
                if (history?.state==='removed' && confirmed!==true) throw Error('Office relationship requires explicit reenrollment');
                if (history?.state==='active') throw Error('Office relationship history is inconsistent');
                if (next.attachmentRevision === Number.MAX_SAFE_INTEGER) throw Error('Attachment revision exhausted');
                next.attachmentRevision++;
                next.consumers = next.consumers.filter((/** @type {any} */ consumer) =>
                    !(consumer.office === office && consumer.detached));
                next.attachments.push({office, desk, label, ...(origin!==undefined ? {origin} : {}), relationshipRevision:next.attachmentRevision,
                    ...(officePublicJwk ? {officePublicJwk:detach(officePublicJwk),officeFingerprint} : {}), defaultExposition: policy});
                next.attachmentHistory.push({office,desk,generation:nextHistoryGeneration(next.attachmentHistory,
                    (/** @type {any} */ item)=>item.office===office),state:'active'});
                return next.attachmentRevision;
            });
        },
        /** Replace an existing Office attachment after fresh deliberate Add and mutual proof.
         * Consumer policies are owner state and remain unchanged; the fresh relation revision invalidates stale channels.
         * @param {{office:string;desk:string;label:string;origin:string;officePublicJwk:JsonWebKey;expectedRelationshipRevision:number;confirmed?:boolean;validateCurrent?:()=>boolean}} input
         */
        async replaceAttachment({office,desk,label,origin,officePublicJwk,expectedRelationshipRevision,confirmed=false,validateCurrent}) {
            if(!identifier(office)||!route(desk)||!identifier(label)||typeof origin!=='string'||
                (()=>{try {const url=new URL(origin);return url.protocol!=='https:'||url.origin!==origin||url.pathname!=='/'||url.search!==''||url.hash!=='';}catch{return true;}})()||
                officePublicJwk?.kty!=='OKP'||officePublicJwk?.crv!=='Ed25519'||typeof officePublicJwk.x!=='string'||
                officePublicJwk.d!==undefined||!Number.isSafeInteger(expectedRelationshipRevision)||expectedRelationshipRevision<0||
                validateCurrent!==undefined&&typeof validateCurrent!=='function') throw Error('Invalid attachment replacement');
            const officeFingerprint=await wire.thumbprint(officePublicJwk);
            /** @type {any} */ let previousChannel;
            try {
                const revision=await commit(next=>{
                    if(validateCurrent&&validateCurrent()!==true)throw Error('Desk attachment attempt is no longer current');
                    const attachment=next.attachments.find((/** @type {any} */ item)=>item.office===office),
                        history=latestHistory(next.attachmentHistory,(/** @type {any} */ item)=>item.office===office),
                        legacyUntracked=next.historyMode==='legacy-unknown'&&
                            !next.attachmentHistory.some((/** @type {any} */ item)=>item.office===office);
                    if(!attachment||attachment.desk!==desk||attachment.relationshipRevision!==expectedRelationshipRevision||
                        !legacyUntracked&&(history?.state!=='active'||history.desk!==desk)) throw Error('Office attachment relationship changed');
                    if(attachment.officePublicJwk&&(attachment.officePublicJwk.kty!=='OKP'||attachment.officePublicJwk.crv!=='Ed25519'||
                        attachment.officePublicJwk.x!==officePublicJwk.x)) throw Error('Office attachment key changed');
                    if(!attachment.officePublicJwk&&confirmed!==true)throw Error('Office attachment key requires explicit confirmation');
                    if(attachment.origin!==undefined&&attachment.origin!==origin) throw Error('Office attachment origin changed');
                    if(next.attachmentRevision===Number.MAX_SAFE_INTEGER)throw Error('Attachment revision exhausted');
                    previousChannel=channels.get(office);
                    if(previousChannel)previousChannel.state='replacing';
                    next.attachmentRevision++;
                    attachment.label=label;attachment.origin=origin;attachment.officePublicJwk=detach(officePublicJwk);
                    attachment.officeFingerprint=officeFingerprint;attachment.relationshipRevision=next.attachmentRevision;
                    next.attachmentHistory.push({office,desk,generation:nextHistoryGeneration(next.attachmentHistory,
                        (/** @type {any} */ item)=>item.office===office),state:'active'});
                    return attachment.relationshipRevision;
                });
                if(previousChannel&&channels.get(office)===previousChannel)channels.delete(office);
                return revision;
            } catch(error) {
                if(previousChannel&&previousChannel.state==='replacing'){
                    previousChannel.state='open';
                    if(!channels.has(office))channels.set(office,previousChannel);
                }
                throw error;
            }
        },
        /** @param {string} office @param {JsonWebKey} officePublicJwk @param {number} relationshipRevision @param {()=>boolean} [validateCurrent] */
        async bindOfficeKey(office, officePublicJwk, relationshipRevision, validateCurrent) {
            if (officePublicJwk?.kty !== 'OKP' || officePublicJwk?.crv !== 'Ed25519' ||
                typeof officePublicJwk.x !== 'string' || officePublicJwk.d !== undefined ||
                !Number.isSafeInteger(relationshipRevision) || relationshipRevision < 0)
                throw Error('Invalid Office attachment key or revision');
            const officeFingerprint=await wire.thumbprint(officePublicJwk);
            return commit(next => {
                if(validateCurrent&&validateCurrent()!==true)throw Error('Desk Office binding attempt is no longer current');
                const attachment = next.attachments.find((/** @type {any} */ a) => a.office === office);
                if (!attachment) throw Error('Unknown attachment');
                if (attachment.relationshipRevision !== relationshipRevision)
                    throw Error('Office attachment relationship changed');
                if (attachment.officePublicJwk && (attachment.officePublicJwk.x !== officePublicJwk.x ||
                    attachment.officePublicJwk.crv !== officePublicJwk.crv || attachment.officePublicJwk.kty !== officePublicJwk.kty))
                    throw Error('Office attachment key replacement requires a new relationship');
                attachment.officePublicJwk = detach(officePublicJwk);
                attachment.officeFingerprint = officeFingerprint;
                if(!next.attachmentHistory.some((/** @type {any} */ item)=>item.office===office&&item.state==='active'))
                    next.attachmentHistory.push({office,desk:attachment.desk,generation:nextHistoryGeneration(next.attachmentHistory,
                        (/** @type {any} */ item)=>item.office===office),state:'active'});
                return attachment.relationshipRevision;
            });
        },
        /** @param {string} office @param {{expectedRelationshipRevision?:number}} [options] */
        async detach(office, options = {}) {
            if (options.expectedRelationshipRevision !== undefined &&
                (!Number.isSafeInteger(options.expectedRelationshipRevision) || options.expectedRelationshipRevision < 0))
                throw Error('Invalid expected relationship revision');
            // The channel is closed only after the conditional revision check
            // inside the serialized commit. A stale revoke must not tear down
            // a newer attachment's live channel.
            /** @type {Pde_Desk_Core_Channel|undefined} */ let removedChannel;
            try {
                const result = await commit(next => {
                const attachment=next.attachments.find((/** @type {any} */ item)=>item.office===office);
                if (options.expectedRelationshipRevision !== undefined &&
                    (!attachment || attachment.relationshipRevision !== options.expectedRelationshipRevision))
                    throw Error('Office attachment relationship changed');
                removedChannel=channels.get(office);
                if (removedChannel) removedChannel.state='detaching';
                if(attachment)next.attachmentHistory.push({office,desk:attachment.desk,generation:nextHistoryGeneration(next.attachmentHistory,
                    (/** @type {any} */ item)=>item.office===office),state:'removed'});
                next.attachments = next.attachments.filter((/** @type {any} */ a) => a.office !== office);
                for (const consumer of next.consumers) if (consumer.office === office) {
                    consumer.removed = true;
                    consumer.detached = true;
                }
                return removedChannel;
                });
                if (removedChannel && channels.get(office) === removedChannel) channels.delete(office);
                return result;
            } catch (error) {
                // Persistence failure leaves the old durable attachment in
                // place. Restore its channel only when its lifecycle was not
                // explicitly closed while the save was pending and nobody
                // replaced it.
                if (removedChannel && removedChannel.state === 'detaching' && !channels.has(office)) {
                    removedChannel.state='open';channels.set(office, removedChannel);
                }
                throw error;
            }
        },
        /** @param {JsonWebKey} publicJwk @param {Pde_Desk_Core_GateTrustOptions} [options] @returns {Promise<string>} */
        async trustGate(publicJwk, options = undefined) {
            const gate = await wire.thumbprint(publicJwk);
            const origin = options?.origin;
            const expectedAttachment = options?.expectedAttachment;
            const expectedGateState = options?.expectedGateState;
            const validateCurrent=options?.validateCurrent;
            if(validateCurrent!==undefined&&typeof validateCurrent!=='function')throw Error('Invalid Desk Gate trust guard');
            if (origin !== undefined) {
                let url;
                try {url = new URL(origin);} catch {throw Error('Invalid Gate origin');}
                if (url.protocol !== 'https:' || url.origin !== origin || url.pathname !== '/' || url.search || url.hash)
                    throw Error('Invalid Gate origin');
            }
            if (expectedAttachment !== undefined && (!identifier(expectedAttachment?.office) || !route(expectedAttachment?.desk) ||
                !Number.isSafeInteger(expectedAttachment?.relationshipRevision) || expectedAttachment.relationshipRevision < 0))
                throw Error('Invalid expected Desk attachment');
            if (expectedGateState !== undefined && (!Array.isArray(expectedGateState?.gates) ||
                !Array.isArray(expectedGateState?.gateHistory) || !Array.isArray(expectedGateState?.gateOrigins)))
                throw Error('Invalid expected Desk Gate state');
            await commit(next => {
                if(validateCurrent&&validateCurrent()!==true)throw Error('Desk Gate trust attempt is no longer current');
                if (expectedGateState && JSON.stringify(gateState(next,gate,origin)) !==
                    JSON.stringify(gateState(expectedGateState,gate,origin)))
                    throw Error('Desk Gate state changed before trust commit');
                if (expectedAttachment && !next.attachments.some((/** @type {any} */ record) => record.office === expectedAttachment.office &&
                    record.desk === expectedAttachment.desk && record.relationshipRevision === expectedAttachment.relationshipRevision))
                    throw Error('Desk attachment changed');
                if (origin !== undefined) {
                    next.gateOrigins ??= [];
                    const mapped = next.gateOrigins.find((/** @type {any} */ record) => record.origin === origin);
                    if (mapped && mapped.gate !== gate) throw Error('Gate origin identity changed');
                }
                const history=latestHistory(next.gateHistory,(/** @type {any} */ item)=>item.gate===gate&&item.origin===(origin??null));
                const exactHistoryExists=next.gateHistory.some((/** @type {any} */ item)=>item.gate===gate&&item.origin===(origin??null));
                const gateIdentityKnown=next.gateHistory.some((/** @type {any} */ item)=>item.gate===gate);
                const gateOriginKnown=origin!==undefined&&next.gateHistory.some((/** @type {any} */ item)=>item.origin===origin);
                if((history?.state==='removed'||(!exactHistoryExists&&(gateIdentityKnown||gateOriginKnown)))&&options?.confirmed!==true)
                    throw Error('Gate relationship requires explicit reenrollment');
                if(history?.state==='active'&&!next.gates.some((/** @type {any} */ item)=>item.gate===gate))
                    throw Error('Gate relationship history is inconsistent');
                const existing = next.gates.find((/** @type {any} */ g) => g.gate === gate);
                if (existing && (existing.publicJwk?.kty!==publicJwk.kty || existing.publicJwk?.crv!==publicJwk.crv ||
                    existing.publicJwk?.x!==publicJwk.x))
                    throw Error('Gate identity key changed');
                if (!existing) next.gates.push({gate, publicJwk: detach(publicJwk)});
                if (origin !== undefined && !next.gateOrigins.some((/** @type {any} */ record) => record.origin === origin))
                    next.gateOrigins.push({origin,gate});
                if(history?.state!=='active')next.gateHistory.push({gate,origin:origin??null,generation:nextHistoryGeneration(next.gateHistory,
                    (/** @type {any} */ item)=>item.gate===gate&&item.origin===(origin??null)),state:'active'});
            });
            return gate;
        },
        /** @param {string} gate */
        async removeGate(gate) {return commit(next => {
            const origins=next.gateOrigins?.filter((/** @type {any} */ record)=>record.gate===gate).map((/** @type {any} */ record)=>record.origin)??[];
            if(!origins.length)origins.push(null);
            for(const origin of origins)next.gateHistory.push({gate,origin,generation:nextHistoryGeneration(next.gateHistory,
                (/** @type {any} */ item)=>item.gate===gate&&item.origin===origin),state:'removed'});
            next.gates = next.gates.filter((/** @type {any} */ g) => g.gate !== gate);
            if (next.gateOrigins) next.gateOrigins = next.gateOrigins.filter((/** @type {any} */ record) => record.gate !== gate);
            for(const attachment of next.attachments)if(attachment.officeMetadata)
                attachment.officeMetadata=attachment.officeMetadata.filter((/** @type {any} */ item)=>item.gate!==gate);
            // A later trust of this key must not restore Consumer Access enrolled under it.
            for (const consumer of next.consumers) if (consumer.gate === gate) consumer.removed = true;
        });},
        /** @param {string} office @param {Pde_Desk_Core_Codes} value
         * @param {{expectedRelationshipRevision:number;expectedDefaultExposition:Pde_Desk_Core_Codes}} guard */
        async setDefaultExposition(office, value, guard) {
            const policy = codes(value);
            if(!guard||!Number.isSafeInteger(guard.expectedRelationshipRevision)||guard.expectedRelationshipRevision<1)
                throw Error('Current attachment revision is required');
            const expected = codes(guard.expectedDefaultExposition);
            return commit(next => {
                const attachment = next.attachments.find((/** @type {any} */ a) => a.office === office);
                if (!attachment) throw Error('Unknown attachment');
                if(attachment.relationshipRevision!==guard.expectedRelationshipRevision)throw Error('Office attachment changed');
                const current=codes(attachment.defaultExposition);
                if (policy.some(code => !operations.has(code) && !current.includes(code))) throw Error('Invalid local Policy');
                if(current.length!==expected.length||current.some((/** @type {string} */ code,/** @type {number} */ index)=>code!==expected[index]))
                    throw Error('Default Exposition changed');
                attachment.defaultExposition = policy;
            });
        },
        /** @param {Pde_Desk_Core_PolicyContext} context @param {Pde_Desk_Core_Codes} expected @param {Pde_Desk_Core_Codes} value
         * @param {number} [expectedRelationshipRevision]
         */
        async updateConsumerPolicy(context, expected, value, expectedRelationshipRevision) {
            const target = {...context};
            const previous = codes(expected);
            const policy = codes(value);
            if(expectedRelationshipRevision!==undefined&&(!Number.isSafeInteger(expectedRelationshipRevision)||expectedRelationshipRevision<0))
                throw Error('Invalid Consumer attachment revision');
            return commit(next => {
                    const consumer = next.consumers.find((/** @type {any} */ a) => keyOf(a) === keyOf(target));
                    const attachment=next.attachments.find((/** @type {any} */ a)=>a.office===target.office&&a.desk===target.desk);
                    if (target.deskId !== identity.deskId || !consumer || consumer.removed || consumer.desk !== target.desk ||
                        !attachment||expectedRelationshipRevision!==undefined&&attachment.relationshipRevision!==expectedRelationshipRevision||
                        !next.gates.some((/** @type {any} */ gate) => gate.gate === target.gate))
                        throw Error('Unknown or inactive Consumer');
                    if (consumer.policy.length !== previous.length || consumer.policy.some((/** @type {string} */ code, /** @type {number} */ i) => code !== previous[i]))
                        throw Error('Consumer Policy changed');
                    if (policy.some(code => !operations.has(code) && !consumer.policy.includes(code))) throw Error('Invalid local Policy');
                    consumer.policy = policy;
                });
        },
        /** Apply descriptive observations only to existing local relationships over their current authenticated Office channel.
         * @param {{delivery:Pde_Desk_Core_Delivery;gate:string;account:string;office:string;desk:string;deskId:string;
         * officeCode?:string;officeObservedAt?:number;consumers?:{consumer:string;name:string|null;observedAt:number}[]}} input
         */
        async updateRelationshipMetadata(input) {
            const {delivery,gate,account,office,desk,deskId,officeCode,officeObservedAt,consumers=[]}=input??{};
            if(!delivery||delivery.office!==office||delivery.desk!==desk||deskId!==identity.deskId||!gateId(gate)||!uuid(account)||
                !uuid(office)||!route(desk)||officeCode!==undefined&&(!route(officeCode)||typeof officeObservedAt!=='number'||
                    !Number.isSafeInteger(officeObservedAt)||officeObservedAt<0)||
                !Array.isArray(consumers)||consumers.some(item=>!uuid(item?.consumer)||item.name!==null&&
                    (typeof item.name!=='string'||item.name!==item.name.normalize('NFC').trim()||[...item.name].length>120||/[\u0000-\u001f\u007f-\u009f]/u.test(item.name))||
                    !Number.isSafeInteger(item.observedAt)||item.observedAt<0)||new Set(consumers.map(item=>item.consumer)).size!==consumers.length)
                throw Error('Invalid Office display metadata');
            const channel=channelAt(delivery);
            return commit(next=>{
                if(channels.get(office)!==channel||channel.state!=='open'||channel.communication!==delivery.communication||channel.desk!==desk)
                    throw Error('Office channel changed before metadata commit');
                const attachment=next.attachments.find((/** @type {any} */ item)=>item.office===office&&item.desk===desk);
                if(!attachment)throw Error('Office attachment changed before metadata commit');
                /** @type {any[]} */ const known=next.consumers.filter((/** @type {any} */ item)=>!item.removed&&!item.detached&&item.gate===gate&&item.account===account&&item.office===office&&
                    item.desk===desk&&item.desk===delivery.desk);
                const trusted=next.gates.some((/** @type {any} */ item)=>item.gate===gate);
                if(!trusted)throw Error('Office metadata Gate is not trusted by this Desk');
                if(officeCode!==undefined){
                    attachment.officeMetadata??=[];
                    const metadata=attachment.officeMetadata.find((/** @type {any} */ item)=>item.gate===gate&&item.account===account),
                        observation={gate,account,office,officeCode,source:'office-channel',observedAt:officeObservedAt};
                    if(metadata)Object.assign(metadata,observation);else attachment.officeMetadata.push(observation);
                }
                for(const observation of consumers){
                    const item=known.find((/** @type {any} */ value)=>value.consumer===observation.consumer);
                    if(item)item.consumerMetadata={name:observation.name,source:'office-channel',observedAt:observation.observedAt};
                }
                return {updatedConsumers:consumers.filter((/** @type {any} */ item)=>known.some((/** @type {any} */ value)=>value.consumer===item.consumer)).length,
                    updatedOffice:officeCode!==undefined&&trusted};
            });
        },
        /** @param {any} context */
        async removeConsumer(context) {return commit(next => {
            next.consumers = next.consumers.filter((/** @type {any} */ a) => keyOf(a) !== keyOf(context));
        });},
        /** @param {Pde_Desk_Core_Delivery} delivery */
        openCommunication({office, desk, communication}) {
            if (!identifier(communication) || !attachmentAt({office, desk, communication})) throw Error('Attachment approval required');
            const previous=channels.get(office);
            if (previous) previous.state='replaced';
            channels.set(office, {communication, desk, state:'open'});
        },
        /** Recheck and activate an existing attachment in the serialized owner turn.
         * `publish` must synchronously install the browser binding and report ready; no persistence write occurs.
         * @param {Pde_Desk_Core_Delivery} delivery
         * @param {{expectedRelationshipRevision:number;validateCurrent?:()=>boolean;publish:()=>any}} options
         * @returns {Promise<any>}
         */
        activateCommunication(delivery,{expectedRelationshipRevision,validateCurrent,publish}) {
            if(!identifier(delivery?.office)||!route(delivery?.desk)||!identifier(delivery?.communication)||
                !Number.isSafeInteger(expectedRelationshipRevision)||expectedRelationshipRevision<1||typeof publish!=='function'||
                validateCurrent!==undefined&&typeof validateCurrent!=='function')throw Error('Invalid offline attachment activation');
            const work=writing.then(()=>{
                if(validateCurrent&&validateCurrent()!==true)throw Error('Offline attachment attempt is no longer current');
                const attachment=current.attachments.find((/** @type {any} */ item)=>item.office===delivery.office&&item.desk===delivery.desk),
                    history=latestHistory(current.attachmentHistory,(/** @type {any} */ item)=>item.office===delivery.office);
                if(!attachment||attachment.relationshipRevision!==expectedRelationshipRevision||
                    history?.state!=='active'||history.desk!==delivery.desk)throw Error('Saved Desk attachment changed before activation');
                const previous=channels.get(delivery.office),next={communication:delivery.communication,desk:delivery.desk,state:'open'};
                channels.set(delivery.office,next);
                try {
                    const result=publish();
                    if(result&&typeof result.then==='function')throw Error('Offline attachment publication must be synchronous');
                    if(previous)previous.state='replaced';
                    return result;
                } catch(error) {
                    if(channels.get(delivery.office)===next){if(previous)channels.set(delivery.office,previous);else channels.delete(delivery.office);}
                    throw error;
                }
            });
            writing=work.then(()=>{},()=>{});
            return work;
        },
        /** @param {{office:string;communication:string}} delivery */
        closeCommunication({office, communication}) {
            const channel=channels.get(office);
            if (channel?.communication === communication) {channel.state='closed';channels.delete(office);}
        },
        /** @param {string} compact @param {Pde_Desk_Core_Delivery} delivery @returns {Pde_Desk_Core_MessagePromise} */
        async receive(compact, delivery) {
            const channel = channelAt(delivery);
            const candidate = wire.inspect(compact);
            const verifiedState = current;
            const gate = verifiedState.gates.find((/** @type {any} */ g) => g.gate === candidate.context.gate);
            if (!gate || gate.gate !== await wire.thumbprint(gate.publicJwk)) throw Error('Untrusted Gate');
            const request = await wire.verify(compact, gate.publicJwk);
            // State commits replace the immutable snapshot. Requiring the same snapshot
            // binds this proof to the trust state inspected before asynchronous verification.
            const trustedBefore = verifiedState.gates.find((/** @type {any} */ item) => item.gate === candidate.context.gate),
                trustedNow = current.gates.find((/** @type {any} */ item) => item.gate === candidate.context.gate),
                attachmentBefore = verifiedState.attachments.find((/** @type {any} */ item) => item.office === delivery.office && item.desk === delivery.desk),
                attachmentNow = current.attachments.find((/** @type {any} */ item) => item.office === delivery.office && item.desk === delivery.desk);
            if (channelAt(delivery) !== channel || !trustedBefore || !trustedNow ||
                JSON.stringify(trustedBefore.publicJwk) !== JSON.stringify(trustedNow.publicJwk) ||
                !attachmentBefore || !attachmentNow || attachmentBefore.relationshipRevision !== attachmentNow.relationshipRevision)
                throw Error('Attachment or trust changed');
            let result;
            if (request.type === 'consumer.deleted') {
                if (request.body.deskId !== identity.deskId) throw Error('Wrong Desk identity');
                result = commit(next => {
                    if (current !== verifiedState || channels.get(delivery.office) !== channel ||
                        !next.gates.some((/** @type {any} */ gate) => gate.gate === request.context.gate) ||
                        !next.attachments.some((/** @type {any} */ item) => item.office === request.context.office &&
                            item.desk === request.context.desk)) return;
                    next.consumers = next.consumers.filter((/** @type {any} */ item) => keyOf(item) !== keyOf(request.context));
                }).then(() => undefined);
            } else if (['discovery.request', 'invocation.request'].includes(request.type))
                result = process(request, channel, delivery, verifiedState);
            else throw Error('Unsupported Desk request');
            return result;
        },
    });
}

/** @param {object} deps @param {Pde_Wire_Service} deps.wire @returns {Pde_Desk_Core_CreateDesk} */
export function createDesk({wire}) {return options => createDeskRuntime({...options,wire});}
/** @param {object} deps @param {Pde_Wire_Service} deps.wire @returns {Pde_Desk_Core_CreateDesk} */
export default function Desk({wire}) {return options => createDeskRuntime({...options,wire});}
export const __deps__ = Object.freeze({default:Object.freeze({wire:'Pde_Wire_Wire$'}), createDesk:Object.freeze({wire:'Pde_Wire_Wire$'})});
