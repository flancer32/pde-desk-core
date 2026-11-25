import test from 'node:test';
import assert from 'node:assert/strict';
import {createWire, createDesk} from '../Runtime.mjs';

const uuid = () => crypto.randomUUID();

/** @param {any} options */
async function fixture(options = {}) {
    const baseWire = options.wire ?? createWire({crypto:globalThis.crypto});
    const wire = options.onVerified ? {...baseWire, async verify(/** @type {string} */ compact, /** @type {JsonWebKey} */ key) {
        const message = await baseWire.verify(compact,key);
        options.onVerified(message);
        return message;
    }} : baseWire;
    const gate = await wire.createIdentity();
    const identity = {...await wire.createIdentity(), deskId:uuid()};
    const account = uuid(), office = uuid(), consumer = uuid();
    let executions = 0;
    /** @type {Pde_Desk_Api_ExecutionContext | undefined} */ let executionContext;
    const definition = {format:'urn:pde:definition:json-schema:1', document:{description:'Echo',inputSchema:{type:'object'}}};
    const adapters = [{operations:[{code:'call',definition,execute(/** @type {Pde_Desk_Api_JsonValue} */ args,
        /** @type {Pde_Desk_Api_ExecutionContext} */ context) {
        executions++; executionContext = context;
        if (options.execute) return options.execute(args,context);
        return {outcome:'execution-success',data:args,evidence:{origin:'desk',effects:'none',reason:'Echo complete'}};
    }}]}];
    const desk = createDesk({wire,identity,adapters,defaultExposition:['call'],...options});
    await desk.attach({office,desk:'echo',label:'Echo'});
    await desk.trustGate(gate.publicJwk);
    const delivery = {office,desk:'echo',communication:'channel-one'};
    desk.openCommunication(delivery);
    const context = {gate:gate.id,account,consumer,office,desk:'echo'};
    const send = async (/** @type {string} */ type, /** @type {any} */ body, /** @type {any} */ c = context) => {
        const request = wire.message(type,c,body);
        const compact = await wire.sign(request,gate);
        const signedResult = await desk.receive(compact,delivery);
        const message = signedResult ? await wire.verify(signedResult,identity.publicJwk) : undefined;
        if (message) wire.correlate(message,request);
        return {request,compact,result:signedResult,message};
    };
    const enroll = (c = context, attempt = uuid()) => send('consumer.enroll',{attempt,deskId:identity.deskId},c);
    const finalize = (c = context) => send('policy.refresh.request',{deskId:identity.deskId},c);
    const invoke = (c = context, body = {}) => send('invocation.request',{
        deskId:identity.deskId,invocation:uuid(),operation:'call',arguments:{text:'hello',...body},
    },c);
    const verifySnapshot = (/** @type {string} */ compact) => wire.verify(compact,identity.publicJwk);
    return {wire,gate,identity,account,office,consumer,desk,delivery,context,send,enroll,finalize,invoke,
        verifySnapshot,adapters,get executions(){return executions;},get executionContext(){return executionContext;}};
}

test('Wire v4 enrollment initializes one Consumer Policy and repeated enrollment preserves edits', async () => {
    const f = await fixture();
    assert.equal((await f.enroll()).message.body.enrolled,true);
    const initial = await f.desk.drainOutbox(f.delivery);
    assert.equal(initial.length,1);
    assert.deepEqual((await f.verifySnapshot(initial[0])).body.operations.map((/** @type {any} */ op)=>op.code),['call']);
    await f.finalize();
    const context = f.desk.listConsumerPolicies()[0].context;
    const edited = await f.desk.updateConsumerPolicy(context,['call'],[]);
    assert.deepEqual((await f.verifySnapshot(edited)).body.operations,[]);
    const repeated = await f.enroll(f.context,uuid());
    assert.equal(repeated.message.body.enrolled,true);
    assert.deepEqual(f.desk.listConsumerPolicies()[0].policy,[]);
    assert.deepEqual(f.desk.drainOutbox(f.delivery),[]);
    assert.equal((await f.invoke()).message.body.outcome,'not_executed');
    assert.equal(f.executions,0);
});

test('Policy refresh and live Discovery return only current Desk Policy', async () => {
    const f = await fixture();
    await f.enroll();
    const refresh = await f.finalize();
    assert.equal(refresh.message.body.ok,true);
    assert.deepEqual(refresh.message.body.operations.map((/** @type {any} */ op)=>op.code),['call']);
    const discovery = await f.send('discovery.request',{deskId:f.identity.deskId});
    assert.equal(discovery.message.body.ok,true);
    assert.deepEqual(discovery.message.body.operations.map((/** @type {any} */ op)=>op.code),['call']);
    await f.desk.updateConsumerPolicy(f.desk.listConsumerPolicies()[0].context,['call'],[]);
    const denied = await f.invoke();
    assert.equal(denied.message.body.outcome,'not_executed');
    assert.equal(f.executions,0);
});

test('Consumer deletion is exact to Gate, Account, Consumer and attachment', async () => {
    const f = await fixture();
    await f.enroll(); await f.finalize();
    const other = {...f.context,consumer:uuid()};
    await f.enroll(other); await f.finalize(other);
    const deleted = f.wire.message('consumer.deleted',f.context,{deskId:f.identity.deskId});
    await f.desk.receive(await f.wire.sign(deleted,f.gate),f.delivery);
    assert.deepEqual(f.desk.listConsumerPolicies().map((/** @type {any} */ item)=>item.context.consumer),[other.consumer]);
    assert.equal((await f.enroll(f.context,uuid())).message.body.enrolled,true);
    assert.equal((await f.invoke()).message.body.outcome,'success');
    assert.equal((await f.invoke(other)).message.body.outcome,'success');
});

test('Consumer Policy is isolated across Account scopes and survives Gate Permission changes', async () => {
    const f = await fixture();
    await f.enroll(); await f.finalize();
    const otherAccount = {...f.context,account:uuid()};
    await f.enroll(otherAccount); await f.finalize(otherAccount);
    await f.desk.updateConsumerPolicy(f.desk.listConsumerPolicies().find((/** @type {any} */ item)=>item.context.account===f.account).context,['call'],[]);
    assert.equal((await f.invoke(f.context)).message.body.outcome,'not_executed');
    assert.equal((await f.invoke(otherAccount)).message.body.outcome,'success');
    assert.equal(f.desk.listConsumerPolicies().find((/** @type {any} */ item)=>item.context.account===otherAccount.account).policy[0],'call');
});

test('the same Consumer identity on another Office attachment receives an independent Policy', async () => {
    const f = await fixture();
    await f.enroll(); await f.finalize();
    const office = uuid();
    await f.desk.attach({office,desk:'echo',label:'Second Office',defaultExposition:[]});
    const delivery = {office,desk:'echo',communication:'second-channel'};
    f.desk.openCommunication(delivery);
    const context = {...f.context,office};
    const request = f.wire.message('consumer.enroll',context,{attempt:uuid(),deskId:f.identity.deskId});
    const response = await f.desk.receive(await f.wire.sign(request,f.gate),delivery);
    assert.equal((await f.wire.verify(response,f.identity.publicJwk)).body.enrolled,true);
    const rows = f.desk.listConsumerPolicies();
    assert.equal(rows.length,2);
    assert.deepEqual(rows.find((/** @type {any} */ row)=>row.context.office===office).policy,[]);
    assert.deepEqual(rows.find((/** @type {any} */ row)=>row.context.office===f.office).policy,['call']);
});

test('reattachment creates a fresh Consumer Policy from the new Default Exposition', async () => {
    const f = await fixture();
    await f.enroll(); await f.finalize();
    await f.desk.updateConsumerPolicy(f.desk.listConsumerPolicies()[0].context,['call'],[]);
    await f.desk.detach(f.office);
    await f.desk.attach({office:f.office,desk:'echo',label:'Echo reattached',defaultExposition:['call']});
    f.delivery.communication = 'reattached-channel';
    f.desk.openCommunication(f.delivery);
    assert.equal((await f.enroll(f.context,uuid())).message.body.enrolled,true);
    assert.deepEqual(f.desk.listConsumerPolicies()[0].policy,['call']);
});

test('complete inventory removes only eligible relationships captured before request', async () => {
    const f = await fixture();
    await f.enroll(); await f.finalize();
    const sync = await f.desk.synchronize({gate:f.gate.id,account:f.account,office:f.office,desk:'echo'});
    const inventoryRequest = await f.wire.verify(sync[0],f.identity.publicJwk);
    assert.equal(inventoryRequest.type,'consumer.inventory.request');
    assert.equal(inventoryRequest.context.consumer,undefined);
    const pending = {...f.context,consumer:uuid()};
    await f.enroll(pending);
    const complete = f.wire.message('consumer.inventory.result',inventoryRequest.context,
        {deskId:f.identity.deskId,ok:true,complete:true,consumers:[]},inventoryRequest.id);
    await f.desk.receive(await f.wire.sign(complete,f.gate),f.delivery);
    assert.deepEqual(f.desk.listConsumerPolicies().map((/** @type {any} */ item)=>item.context.consumer),[pending.consumer]);
});

test('failed or partial inventory retains local Policies', async () => {
    const f = await fixture();
    await f.enroll(); await f.finalize();
    const [compact] = await f.desk.synchronize({gate:f.gate.id,account:f.account,office:f.office,desk:'echo'});
    const request = await f.wire.verify(compact,f.identity.publicJwk);
    const partial = f.wire.message('consumer.inventory.result',request.context,
        {deskId:f.identity.deskId,ok:false,complete:false,consumers:[],reason:'Inventory unavailable'},request.id);
    await f.desk.receive(await f.wire.sign(partial,f.gate),f.delivery);
    assert.equal(f.desk.listConsumerPolicies().length,1);
});

test('verified Consumer UUID reaches the Resource and each valid Invocation is processed', async () => {
    const f = await fixture();
    await f.enroll(); await f.finalize();
    const invocation = uuid();
    const request = f.wire.message('invocation.request',f.context,
        {deskId:f.identity.deskId,invocation,operation:'call',arguments:{consumer:{consumerId:'forged'}}});
    const compact = await f.wire.sign(request,f.gate);
    const result = await f.desk.receive(compact,f.delivery);
    const response = await f.wire.verify(result,f.identity.publicJwk);
    assert.equal(response.body.outcome,'success');
    assert.deepEqual(f.executionContext,{invocationId:invocation,consumer:{gateId:f.gate.id,accountId:f.account,consumerId:f.consumer}});
    assert.equal(Object.isFrozen(f.executionContext),true);
    assert.equal(Object.isFrozen(f.executionContext.consumer),true);
    const repeated = await f.desk.receive(compact,f.delivery);
    assert.equal((await f.wire.verify(repeated,f.identity.publicJwk)).body.outcome,'success');
    assert.equal(f.executions,2);
});

test('the active communication is validated and Resource evidence is preserved', async () => {
    const f = await fixture({execute:() => ({outcome:'execution-error',data:{saved:false},
        evidence:{origin:'resource',effects:'confirmed',reason:'Resource reported a write failure'}})});
    await f.enroll(); await f.finalize();
    const request = f.wire.message('invocation.request',f.context,
        {deskId:f.identity.deskId,invocation:uuid(),operation:'call',arguments:{}});
    const stale = await f.wire.sign(request,f.gate);
    const first = await f.desk.receive(stale,f.delivery);
    assert.equal((await f.wire.verify(first,f.identity.publicJwk)).body.outcome,'execution_error');
    f.desk.openCommunication({...f.delivery,communication:'channel-two'});
    f.delivery.communication = 'channel-two';
    const repeatedOnCurrentChannel = await f.desk.receive(stale,{...f.delivery,communication:'channel-two'});
    assert.equal((await f.wire.verify(repeatedOnCurrentChannel,f.identity.publicJwk)).body.outcome,'execution_error');
    const current = await f.invoke();
    assert.equal(current.message.body.outcome,'execution_error');
    assert.equal(current.message.body.reason,'Resource reported a write failure');
    assert.equal(current.message.body.source,'desk');
    assert.equal(f.executions,3);
});

test('valid processing continues beyond the former message and Invocation history limits', async () => {
    const f = await fixture();
    await f.enroll(); await f.finalize();
    for (let i=0;i<4100;i++) {
        const result = await f.invoke();
        assert.equal(result.message.body.outcome,'success');
    }
    assert.equal(f.executions,4100);
});

test('inventory correlation remains pending beyond the former lifetime limit and retires completed entries', async () => {
    const f = await fixture();
    let request;
    for (let i=0;i<1025;i++) {
        const [compact] = await f.desk.synchronize({gate:f.gate.id,account:f.account,office:f.office,desk:'echo'});
        request = await f.wire.verify(compact,f.identity.publicJwk);
    }
    const result = f.wire.message('consumer.inventory.result',request.context,
        {deskId:f.identity.deskId,ok:false,complete:false,consumers:[],reason:'Inventory unavailable'},request.id);
    const compactResult = await f.wire.sign(result,f.gate);
    await f.desk.receive(compactResult,f.delivery);
    await assert.rejects(f.desk.receive(compactResult,f.delivery),/Uncorrelated Consumer inventory result/);
});

test('invalid Resource outcome evidence becomes an unknown result without leaking exception details', async () => {
    const f = await fixture({execute:() => {throw Error('private credential detail');}});
    await f.enroll(); await f.finalize();
    const result = await f.invoke();
    assert.equal(result.message.body.outcome,'unknown');
    assert.equal(result.message.body.reason,'Resource execution did not supply valid final evidence');
    assert.equal(JSON.stringify(result.message.body).includes('private credential detail'),false);
});

test('Gate trust removal stops execution and reapproval does not restore a Consumer Policy', async () => {
    const f = await fixture();
    await f.enroll(); await f.finalize();
    await f.desk.removeGate(f.gate.id);
    assert.equal(f.desk.snapshot().consumers[0].removed,true);
    await f.desk.trustGate(f.gate.publicJwk);
    assert.equal((await f.enroll(f.context,uuid())).message.body.enrolled,false);
    assert.equal((await f.invoke()).message.body.outcome,'not_executed');
    assert.equal(f.executions,0);
});

test('an Invocation waiting on persistence rechecks Gate trust before execution', async () => {
    let holdSave = false;
    /** @type {() => void} */ let releaseSave = () => {};
    /** @type {() => void} */ let saveStarted = () => {};
    /** @type {() => void} */ let verifiedInvocation = () => {};
    const maySave = new Promise(resolve=>{releaseSave=()=>resolve(undefined);});
    const started = new Promise(resolve=>{saveStarted=()=>resolve(undefined);});
    const verified = new Promise(resolve=>{verifiedInvocation=()=>resolve(undefined);});
    const f = await fixture({
        onVerified(/** @type {Pde_Wire_Message} */ message) {if (message.type==='invocation.request') verifiedInvocation();},
        async save() {if (holdSave) {holdSave=false; saveStarted(); await maySave;}},
    });
    await f.enroll(); await f.finalize();
    holdSave = true;
    const removing = f.desk.removeGate(f.gate.id);
    await started;
    const invocation = f.invoke();
    await verified;
    await new Promise(resolve=>setImmediate(resolve));
    releaseSave();
    await removing;
    assert.equal((await invocation).message.body.outcome,'not_executed');
    assert.equal(f.executions,0);
});
