import test from 'node:test';
import assert from 'node:assert/strict';
import {createWire,createDesk} from '../Runtime.mjs';

/** @param {any} options */
async function fixture(options = {}) {
    const originalWire = options.wire ?? createWire({crypto: globalThis.crypto});
    const wire = options.onVerified ? {
        ...originalWire,
        verify: /** @param {any[]} args */ async (...args) => {
            const message = await originalWire.verify(...args);
            options.onVerified(message);
            return message;
        },
    } : originalWire;
    const gate = await wire.createIdentity();
    const identity = {...await wire.createIdentity(), deskId: crypto.randomUUID()};
    let executions = 0;
    /** @type {Pde_Desk_Api_ExecutionContext | undefined} */
    let executionContext;
    const definition = {format:'urn:pde:definition:json-schema:1', document:{description:'Echo',inputSchema:{type:'object'}}};
    const adapters = [{operations:[{code:'call',definition,execute(/** @type {Pde_Desk_Api_JsonValue} */ args,
        /** @type {Pde_Desk_Api_ExecutionContext} */ context) {
        executions++; executionContext = context;
        if (options.execute) return options.execute(args, context);
        return {outcome:'execution-success',data:args,evidence:{origin:'desk',effects:'none',reason:'Echo complete'}};
    }}]}];
    const desk = createDesk({wire,identity,adapters,defaultExposition:['call'],...options});
    await desk.attach({office:'office-one',desk:'echo',label:'Echo'});
    await desk.trustGate(gate.publicJwk);
    const delivery = {office:'office-one',desk:'echo',communication:'port-one'};
    desk.openCommunication(delivery);
    const context = {gate:gate.id,account:'account-one',office:delivery.office,desk:'echo',consumerAccess:'access-one'};
    const send = async (type, body, c = context) => {
        const request = wire.message(type,c,body);
        const compact = await wire.sign(request,gate);
        const result = await desk.receive(compact,delivery);
        const message = await wire.verify(result,identity.publicJwk);
        wire.correlate(message,request); return {request,compact,result,message};
    };
    const enroll = () => send('access.enroll',{attempt:'enrollment-one',deskId:identity.deskId});
    const invoke = () => send('invocation.request',{invocation:crypto.randomUUID(),operation:'call',arguments:{text:'hello'}});
    return {wire,gate,identity,desk,delivery,context,send,enroll,invoke,adapters,get executions(){return executions;},
        get executionContext(){return executionContext;}};
}

test('current Desk enrollment, live Discovery and signed Invocation use local authority', async () => {
    const f = await fixture();
    assert.equal((await f.enroll()).message.body.enrolled,true);
    const {desk: omitted,...officeContext} = f.context;
    const discovery = await f.send('discovery.request',{},officeContext);
    assert.deepEqual(discovery.message.body.operations.map(o => o.code),['call']);
    const execution = await f.invoke();
    assert.equal(execution.message.body.outcome,'success');
    assert.deepEqual(execution.message.body.result,{text:'hello'});
    assert.equal(f.executions,1);
    assert.deepEqual(f.executionContext,{invocationId:execution.request.body.invocation,consumer:{gateId:f.gate.id,
        accountId:'account-one',consumerAccessId:'access-one'}});
    assert.equal(Object.isFrozen(f.executionContext),true);
    assert.equal(Object.isFrozen(f.executionContext.consumer),true);
    await f.desk.setPolicy(f.context,[]);
    assert.equal((await f.invoke()).message.body.outcome,'not_executed');
    assert.equal(f.executions,1);
});

test('unenrolled and untrusted Consumer Access never reaches Resource execution', async () => {
    const f = await fixture();
    const unenrolled = await f.invoke();
    assert.equal(unenrolled.message.body.outcome,'not_executed');
    assert.equal(f.executions,0);

    const untrustedGate = await f.wire.createIdentity();
    const context = {...f.context,gate:untrustedGate.id};
    const request = f.wire.message('invocation.request',context,
        {invocation:crypto.randomUUID(),operation:'call',arguments:{text:'must not execute'}});
    await assert.rejects(f.desk.receive(await f.wire.sign(request,untrustedGate),f.delivery),/Untrusted Gate/);
    assert.equal(f.executions,0);
});

test('Gate origin trust commits the key and immutable origin mapping atomically',async()=>{
    let persisted;
    const f=await fixture({save:async state=>{persisted=structuredClone(state);}}),
        attachment=f.desk.snapshot().attachments[0], origin='https://gate.example';
    await f.enroll();
    await f.desk.trustGate(f.gate.publicJwk,{origin,expectedAttachment:{office:attachment.office,desk:attachment.desk,
        relationshipRevision:attachment.relationshipRevision}});
    assert.deepEqual(f.desk.snapshot().gateOrigins,[{origin,gate:f.gate.id}]);
    assert.deepEqual(persisted.gateOrigins,[{origin,gate:f.gate.id}]);
    const other=await f.wire.createIdentity();
    await assert.rejects(f.desk.trustGate(other.publicJwk,{origin}),/Gate origin identity changed/);
    await f.desk.removeGate(f.gate.id);
    assert.deepEqual(f.desk.snapshot().gateOrigins,[]);
    assert.equal(f.desk.snapshot().accesses.find(access=>access.gate===f.gate.id)?.removed,true);
    const restored=createDesk({wire:f.wire,identity:f.identity,adapters:f.adapters,state:f.desk.snapshot()});
    assert.deepEqual(restored.snapshot().gateOrigins,[]);
});

test('Gate origin trust rejects stale attachments and does not publish after failed save',async()=>{
    let rejectSaves=false;
    const f=await fixture({save:async()=>{if (rejectSaves) throw Error('save failed');}}),
        attachment=f.desk.snapshot().attachments[0], expectedAttachment={office:attachment.office,desk:attachment.desk,
            relationshipRevision:attachment.relationshipRevision};
    await f.desk.detach(attachment.office);
    await assert.rejects(f.desk.trustGate(f.gate.publicJwk,{origin:'https://gate.example',expectedAttachment}),/Desk attachment changed/);
    await f.desk.attach({office:'office-two',desk:'echo',label:'Echo'});
    const other=await f.wire.createIdentity();
    rejectSaves=true;
    await assert.rejects(f.desk.trustGate(other.publicJwk,{origin:'https://gate.example'}),/save failed/);
    assert.equal(f.desk.snapshot().gates.some(gate=>gate.gate===other.id),false);
    assert.deepEqual(f.desk.snapshot().gateOrigins,[]);
});

test('authenticated Office key binding survives reload and cannot silently replace an existing pin', async () => {
    let persisted;
    const f = await fixture({save:async state=>{persisted=structuredClone(state);}});
    const office = await f.wire.createIdentity();
    const relationshipRevision=f.desk.snapshot().attachments[0].relationshipRevision;
    await f.desk.bindOfficeKey(f.delivery.office,office.publicJwk,relationshipRevision);
    assert.equal(f.desk.snapshot().attachments[0].officePublicJwk.x,office.publicJwk.x);
    assert.equal(persisted.attachments[0].officePublicJwk.x,office.publicJwk.x);
    const restored = createDesk({wire:f.wire,identity:f.identity,adapters:f.adapters,defaultExposition:['call'],state:persisted});
    assert.equal(restored.snapshot().attachments[0].officePublicJwk.x,office.publicJwk.x);
    const replacement = await f.wire.createIdentity();
    await assert.rejects(restored.bindOfficeKey(f.delivery.office,replacement.publicJwk,
        restored.snapshot().attachments[0].relationshipRevision),/replacement requires a new relationship/);

    const legacy = await fixture();
    const staleAttachmentRevision = legacy.desk.snapshot().attachmentRevision;
    const staleRevision = legacy.desk.snapshot().attachments[0].relationshipRevision;
    await legacy.desk.detach(legacy.delivery.office);
    await legacy.desk.attach({office:legacy.delivery.office,desk:legacy.delivery.desk,label:'Reapproved'});
    assert.notEqual(legacy.desk.snapshot().attachments[0].relationshipRevision,staleRevision);
    await assert.rejects(legacy.desk.bindOfficeKey(legacy.delivery.office,office.publicJwk,staleRevision),/relationship changed/);
    await assert.rejects(legacy.desk.attach({office:'office-two',desk:'echo',label:'Stale',
        officePublicJwk:office.publicJwk,expectedAttachmentRevision:staleAttachmentRevision}),/state changed/);
});

test('forgery, duplicate Invocation and stale communication never execute', async () => {
    const f = await fixture(); await f.enroll();
    const request = f.wire.message('invocation.request',f.context,{invocation:crypto.randomUUID(),operation:'call',arguments:{text:'x'}});
    const attacker = await f.wire.createIdentity();
    await assert.rejects(f.desk.receive(await f.wire.sign(request,attacker),f.delivery));
    const compact = await f.wire.sign(request,f.gate);
    await f.desk.receive(compact,f.delivery);
    await assert.rejects(f.desk.receive(compact,f.delivery));
    f.desk.openCommunication({...f.delivery,communication:'port-two'});
    await assert.rejects(f.desk.receive(compact,f.delivery));
    await assert.rejects(f.desk.receive(compact,{...f.delivery,communication:'port-two'}));
    assert.equal(f.executions,1);
});

test('enrollment retries are content-bound and Default Exposition changes do not widen old Policies', async () => {
    const f = await fixture();
    const first = await f.enroll();
    assert.equal(await f.desk.receive(first.compact,f.delivery),first.result);
    const conflict = {...first.request, body:{...first.request.body,attempt:'different'}};
    await assert.rejects(f.desk.receive(await f.wire.sign(conflict,f.gate),f.delivery));
    await f.desk.setDefaultExposition(f.delivery.office,[]);
    assert.equal((await f.invoke()).message.body.outcome,'success');
    await f.desk.removeAccess(f.context);
    assert.equal((await f.enroll()).message.body.enrolled,false);
});

test('removing Gate trust tombstones its enrollments and reapproval cannot restore them', async () => {
    let holdSave = false;
    let saveStarted;
    let releaseSave;
    let reachedRaceAuthorization;
    const saving = new Promise(resolve => { saveStarted = resolve; });
    const savingCanFinish = new Promise(resolve => { releaseSave = resolve; });
    const reachedRace = new Promise(resolve => { reachedRaceAuthorization = resolve; });
    const f = await fixture({
        onVerified: (/** @type {any} */ message) => {
            if (message.type === 'invocation.request' && message.body.arguments?.marker === 'race') reachedRaceAuthorization();
        },
        save: async () => {
            if (holdSave) {
                holdSave = false;
                saveStarted();
                await savingCanFinish;
            }
        },
    });
    const originalEnrollment = await f.enroll();
    assert.equal(originalEnrollment.message.body.enrolled, true);

    const otherGate = await f.wire.createIdentity();
    await f.desk.trustGate(otherGate.publicJwk);
    const otherContext = {...f.context, gate: otherGate.id, consumerAccess: 'other-access'};
    const otherEnroll = f.wire.message('access.enroll', otherContext,
        {attempt: 'other-enrollment', deskId: f.identity.deskId});
    const otherCompact = await f.wire.sign(otherEnroll, otherGate);
    const otherResult = await f.desk.receive(otherCompact, f.delivery);
    assert.equal((await f.wire.verify(otherResult, f.identity.publicJwk)).body.enrolled, true);

    // Hold the durable revocation while a request has passed initial authorization.
    holdSave = true;
    const removing = f.desk.removeGate(f.gate.id);
    await saving;
    const racingRequest = f.send('invocation.request', {
        invocation: crypto.randomUUID(), operation: 'call', arguments: {marker: 'race'},
    });
    await reachedRace;
    // Drain the receive continuation: it performs the initial Policy check and
    // reaches its wait for the held serialized write before revocation resumes.
    await new Promise(resolve => setImmediate(resolve));
    releaseSave();
    await removing;
    assert.equal((await racingRequest).message.body.outcome, 'not_executed');
    assert.equal(f.executions, 0);

    let snapshot = f.desk.snapshot();
    assert.equal(snapshot.accesses.find(a => a.gate === f.gate.id).removed, true);
    assert.equal(snapshot.accesses.find(a => a.gate === otherGate.id).removed, false);
    assert.equal((await f.wire.verify(await f.desk.receive(otherCompact, f.delivery), f.identity.publicJwk)).body.enrolled, true);
    const otherInvocation = f.wire.message('invocation.request', otherContext,
        {invocation: crypto.randomUUID(), operation: 'call', arguments: {text: 'other'}});
    const otherExecution = await f.desk.receive(await f.wire.sign(otherInvocation, otherGate), f.delivery);
    assert.equal((await f.wire.verify(otherExecution, f.identity.publicJwk)).body.outcome, 'success');
    assert.equal(f.executions, 1);

    await f.desk.trustGate(f.gate.publicJwk);
    const replay = await f.desk.receive(originalEnrollment.compact, f.delivery);
    assert.equal((await f.wire.verify(replay, f.identity.publicJwk)).body.enrolled, false);
    const refusedRetry = await f.send('access.enroll',
        {attempt: 'new-attempt-for-old-access', deskId: f.identity.deskId});
    assert.equal(refusedRetry.message.body.enrolled, false);
    assert.equal((await f.invoke()).message.body.outcome, 'not_executed');
    assert.equal(f.executions, 1);

    const freshContext = {...f.context, consumerAccess: 'fresh-access'};
    const fresh = await f.send('access.enroll',
        {attempt: 'fresh-enrollment', deskId: f.identity.deskId}, freshContext);
    assert.equal(fresh.message.body.enrolled, true);
    const freshInvocation = await f.send('invocation.request', {
        invocation: crypto.randomUUID(), operation: 'call', arguments: {text: 'fresh'},
    }, freshContext);
    assert.equal(freshInvocation.message.body.outcome, 'success');
    assert.equal(f.executions, 2);
    snapshot = f.desk.snapshot();
    assert.equal(snapshot.accesses.length, 3);
});

test('revocation during signature verification and attachment removal preserve enrollment tombstones', async () => {
    const baseWire = createWire({crypto: globalThis.crypto});
    let holdVerification = false;
    let verificationStarted;
    let releaseVerification;
    const started = new Promise(resolve => { verificationStarted = resolve; });
    const canContinue = new Promise(resolve => { releaseVerification = resolve; });
    const wire = {
        ...baseWire,
        async verify(compact, publicJwk) {
            if (holdVerification && baseWire.inspect(compact).type === 'access.enroll') {
                holdVerification = false;
                verificationStarted();
                await canContinue;
            }
            return baseWire.verify(compact, publicJwk);
        },
    };
    const f = await fixture({wire});
    assert.equal((await f.enroll()).message.body.enrolled, true);

    const delayedRequest = wire.message('access.enroll', f.context,
        {attempt: 'delayed-old-enrollment', deskId: f.identity.deskId});
    const delayedCompact = await wire.sign(delayedRequest, f.gate);
    holdVerification = true;
    const delayedReceive = f.desk.receive(delayedCompact, f.delivery);
    await started;
    await f.desk.removeGate(f.gate.id);
    releaseVerification();
    await assert.rejects(delayedReceive, /Attachment or trust changed/);

    await f.desk.trustGate(f.gate.publicJwk);
    const retry = await f.send('access.enroll',
        {attempt: 'another-attempt-for-old-access', deskId: f.identity.deskId});
    assert.equal(retry.message.body.enrolled, false);

    await f.desk.detach(f.delivery.office);
    assert.equal(f.desk.snapshot().accesses.length, 1);
    assert.equal(f.desk.snapshot().accesses[0].removed, true);
    await f.desk.attach({office: f.delivery.office, desk: f.delivery.desk, label: 'Reattached'});
    const reattachedDelivery = {...f.delivery, communication: 'port-after-reattach'};
    f.desk.openCommunication(reattachedDelivery);
    const reattachedRequest = wire.message('access.enroll', f.context,
        {attempt: 'reattached-old-access', deskId: f.identity.deskId});
    const reattachedResult = await f.desk.receive(await wire.sign(reattachedRequest, f.gate), reattachedDelivery);
    assert.equal((await wire.verify(reattachedResult, f.identity.publicJwk)).body.enrolled, false);
    assert.equal(f.desk.snapshot().accesses.length, 1);

    const restored = createDesk({wire, identity:f.identity, adapters:f.adapters, state:f.desk.snapshot()});
    restored.openCommunication(reattachedDelivery);
    const restoredResult = await restored.receive(await wire.sign(reattachedRequest, f.gate), reattachedDelivery);
    assert.equal((await wire.verify(restoredResult, f.identity.publicJwk)).body.enrolled, false);
});

test('verified immutable Consumer Access identity is separate from Resource arguments', async () => {
    const f = await fixture(); await f.enroll();
    const invocation = crypto.randomUUID();
    const result = await f.send('invocation.request',{invocation,operation:'call',arguments:{text:'hello',consumer:{
        gateId:'spoofed-gate',accountId:'spoofed-account',consumerAccessId:'spoofed-access'}}});
    assert.equal(result.message.body.outcome,'success');
    assert.deepEqual(f.executionContext,{invocationId:invocation,consumer:{gateId:f.gate.id,accountId:'account-one',
        consumerAccessId:'access-one'}});
    assert.equal(Object.isFrozen(f.executionContext),true);
    assert.equal(Object.isFrozen(f.executionContext.consumer),true);
    assert.deepEqual(result.message.body.result.consumer,{gateId:'spoofed-gate',accountId:'spoofed-account',
        consumerAccessId:'spoofed-access'});
});

test('Resource target policy can refuse before effects and preserve the channel', async () => {
    let effects = 0;
    const f = await fixture({execute(/** @type {any} */ args) {
        if (args.target === 'restricted') return {outcome:'not-executed',evidence:{origin:'desk',effects:'none',
            reason:'Resource policy refused this target'}};
        effects++;
        return {outcome:'execution-success',data:args,evidence:{origin:'desk',effects:'confirmed',reason:'Target updated'}};
    }});
    await f.enroll();
    const denied = await f.send('invocation.request',{invocation:crypto.randomUUID(),operation:'call',arguments:{target:'restricted'}});
    assert.equal(denied.message.body.outcome,'not_executed');
    assert.equal(denied.message.body.reason,'Resource policy refused this target');
    assert.equal(effects,0);
    const allowed = await f.send('invocation.request',{invocation:crypto.randomUUID(),operation:'call',arguments:{target:'permitted'}});
    assert.equal(allowed.message.body.outcome,'success');
    assert.equal(effects,1);
});

test('state reload retains independent attachments, trust and policies without live channels', async () => {
    const f = await fixture(); await f.enroll();
    const restored = createDesk({wire:f.wire,identity:f.identity,adapters:f.adapters,state:f.desk.snapshot()});
    assert.equal(restored.snapshot().attachments.length,1);
    assert.equal(restored.snapshot().accesses.length,1);
    await assert.rejects(restored.receive((await f.enroll()).compact,f.delivery));
    // A missing or malformed retained state is never accepted as an existing relationship.
    assert.throws(()=>createDesk({wire:f.wire,identity:f.identity,adapters:[],state:{version:1}}));
    assert.equal(f.desk.snapshot().accesses.length,1);
});

test('bounded enrollment Policies are isolated, conditional and applied to Discovery and Invocation', async () => {
    let persisted;
    let failSave = false;
    const f = await fixture({save:async (/** @type {any} */ state)=>{
        if (failSave) throw Error('save failed');
        persisted = structuredClone(state);
    }});
    await f.enroll();
    const second = {...f.context, consumerAccess:'access-two'};
    await f.send('access.enroll',{attempt:'enrollment-two',deskId:f.identity.deskId},second);
    const [first, other] = f.desk.listAccessPolicies();
    assert.deepEqual(first, {context:{...f.context,deskId:f.identity.deskId},officeLabel:'Echo',
        enrollmentStatus:'enrolled',gateOAuthStatus:'unknown',policy:['call']});
    assert.equal(other.context.consumerAccess,'access-two');
    first.policy.push('tampering');
    first.context.office = 'tampering';
    const selected = f.desk.listAccessPolicies()[0];
    assert.deepEqual(selected.policy,['call']);
    assert.equal(selected.context.office,'office-one');

    const saved = await f.desk.updateAccessPolicy(selected.context,selected.policy,[]);
    saved.push('tampering');
    assert.deepEqual(saved,['tampering']);
    assert.deepEqual(f.desk.listAccessPolicies().map((/** @type {any} */ a)=>a.policy),[[],['call']]);
    const {desk:ignored,...firstDiscovery} = f.context;
    const {desk:ignoredSecond,...secondDiscovery} = second;
    assert.deepEqual((await f.send('discovery.request',{},/** @type {any} */ (firstDiscovery))).message.body.operations,[]);
    assert.equal((await f.invoke()).message.body.outcome,'not_executed');
    assert.deepEqual((await f.send('discovery.request',{},/** @type {any} */ (secondDiscovery))).message.body.operations.map((/** @type {any} */ o)=>o.code),['call']);
    assert.equal((await f.send('invocation.request',{invocation:crypto.randomUUID(),operation:'call',arguments:{}},second)).message.body.outcome,'success');
    await assert.rejects(f.desk.updateAccessPolicy(selected.context,['call'],['call']),/Policy changed/);
    await assert.rejects(f.desk.updateAccessPolicy({...selected.context,deskId:'wrong'},[],['call']),/inactive Consumer Access/);
    await assert.rejects(f.desk.updateAccessPolicy({...selected.context,desk:'wrong'},[],['call']),/inactive Consumer Access/);
    await assert.rejects(f.desk.updateAccessPolicy({...selected.context,office:'wrong'},[],['call']),/inactive Consumer Access/);
    await assert.rejects(f.desk.updateAccessPolicy({...selected.context,consumerAccess:'wrong'},[],['call']),/inactive Consumer Access/);
    await assert.rejects(f.desk.updateAccessPolicy(selected.context,[],['unknown']),/Invalid local Policy/);
    failSave = true;
    await assert.rejects(f.desk.updateAccessPolicy(selected.context,[],['call']),/save failed/);
    assert.deepEqual(f.desk.listAccessPolicies()[0].policy,[]);
    failSave = false;
    const restored = createDesk({wire:f.wire,identity:f.identity,adapters:f.adapters,state:persisted});
    assert.deepEqual(restored.listAccessPolicies(),f.desk.listAccessPolicies());
    await f.desk.removeAccess(f.context);
    assert.equal(f.desk.listAccessPolicies().length,1);
    await assert.rejects(f.desk.updateAccessPolicy(selected.context,[],['call']),/inactive Consumer Access/);
});

test('concurrent Policy decisions compare against the committed state', async () => {
    const f = await fixture();
    await f.enroll();
    const {context,policy} = f.desk.listAccessPolicies()[0];
    const first = f.desk.updateAccessPolicy(context,policy,[]);
    const stale = f.desk.updateAccessPolicy(context,policy,['call']);
    assert.deepEqual(await first,[]);
    await assert.rejects(stale,/Policy changed/);
    assert.deepEqual(f.desk.listAccessPolicies()[0].policy,[]);
});
