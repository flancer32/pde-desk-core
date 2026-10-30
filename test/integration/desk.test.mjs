import test from 'node:test';
import assert from 'node:assert/strict';
import {createWire} from '@flancer32/pde-wire';
import {createDesk} from '../../src/Desk.mjs';

async function fixture(options = {}) {
    const wire = createWire({crypto: globalThis.crypto});
    const gate = await wire.createIdentity();
    const identity = {...await wire.createIdentity(), deskId: crypto.randomUUID()};
    let executions = 0;
    const definition = {format:'urn:pde:definition:json-schema:1', document:{description:'Echo',inputSchema:{type:'object'}}};
    const adapters = [{operations:[{code:'call',definition,execute(args) {
        executions++; return {outcome:'execution-success',data:args,evidence:{origin:'desk',effects:'none',reason:'Echo complete'}};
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
    return {wire,gate,identity,desk,delivery,context,send,enroll,invoke,adapters,get executions(){return executions;}};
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
    await f.desk.setPolicy(f.context,[]);
    assert.equal((await f.invoke()).message.body.outcome,'not_executed');
    assert.equal(f.executions,1);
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

test('Desk-local argument restrictions refuse before Resource effects and preserve the channel', async () => {
    const f = await fixture({allowArguments:({arguments:args})=>args.text === 'permitted'}); await f.enroll();
    assert.equal((await f.invoke()).message.body.outcome,'not_executed');
    assert.equal(f.executions,0);
    const accepted = await f.send('invocation.request',{invocation:crypto.randomUUID(),operation:'call',arguments:{text:'permitted'}});
    assert.equal(accepted.message.body.outcome,'success');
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
