import test from 'node:test';
import assert from 'node:assert/strict';
import {createWire, createDesk} from '../Runtime.mjs';

const uuid = () => crypto.randomUUID();

/** @param {any} options */
async function fixture(options = {}) {
    const baseWire = options.wire ?? createWire({crypto:globalThis.crypto});
    const wire = options.onVerified||options.sign ? {...baseWire,
        async verify(/** @type {string} */ compact, /** @type {JsonWebKey} */ key) {
            const message = await baseWire.verify(compact,key);
            options.onVerified?.(message);
            return message;
        },
        async sign(/** @type {Pde_Wire_Message} */ message, /** @type {Pde_Wire_Identity} */ identity) {
            if (options.sign) return options.sign(message,identity,()=>baseWire.sign(message,identity));
            return baseWire.sign(message,identity);
        },
    } : baseWire;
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
        options.mutateRequest?.(request);
        const compact = await wire.sign(request,gate);
        const signedResult = await desk.receive(compact,delivery);
        const message = signedResult ? await wire.verify(signedResult,identity.publicJwk) : undefined;
        if (message) wire.correlate(message,request);
        return {request,compact,result:signedResult,message};
    };
    const discover = (c = context) => send('discovery.request',{deskId:identity.deskId},c);
    const invoke = (c = context, body = {}) => send('invocation.request',{
        deskId:identity.deskId,invocation:uuid(),operation:'call',arguments:{text:'hello',...body},
    },c);
    return {wire,gate,identity,account,office,consumer,desk,delivery,context,send,discover,invoke,
        adapters,get executions(){return executions;},get executionContext(){return executionContext;}};
}

/** @returns {{records:Array<any>;logger:any;waitFor:(predicate:(record:any)=>boolean)=>Promise<any>}} */
function captureLogger() {
    const records=[];
    /** @type {Array<{predicate:(record:any)=>boolean;resolve:(record:any)=>void}>} */ const waiters=[];
    const publish=record=>{
        records.push(record);
        for (let index=waiters.length-1;index>=0;index--) if (waiters[index].predicate(record)) {
            const [waiter]=waiters.splice(index,1);waiter.resolve(record);
        }
    };
    const waitFor=predicate=>{
        const existing=records.find(predicate);
        if (existing) return Promise.resolve(existing);
        return new Promise((resolve,reject)=>{
            const waiter={predicate,resolve:/** @param {any} record */ record=>{clearTimeout(timer);resolve(record);}};
            const timer=setTimeout(()=>{const index=waiters.indexOf(waiter);if(index>=0)waiters.splice(index,1);reject(Error('Timed out waiting for Desk diagnostic'));},1500);
            waiters.push(waiter);
        });
    };
    const logger={forSource(/** @type {string} */ source){
        const write=(/** @type {string} */ message,/** @type {unknown} */ data)=>publish({source,message,data});
        return {debug:write,info:write,warn:write,error:write};
    }};
    return {records,logger,waitFor};
}

test('first Discovery initializes Default Exposition and repeated Discovery preserves local edits', async () => {
    const f = await fixture();
    const first = await f.discover();
    assert.equal(first.message.body.ok,true);
    assert.deepEqual(first.message.body.operations.map((/** @type {{code:string}} */ item)=>item.code),['call']);
    const context = f.desk.listConsumerPolicies()[0].context;
    await f.desk.updateConsumerPolicy(context,['call'],[]);
    const repeated = await f.discover();
    assert.equal(repeated.message.body.ok,true);
    assert.deepEqual(repeated.message.body.operations,[]);
    assert.deepEqual(f.desk.listConsumerPolicies()[0].policy,[]);
    assert.equal((await f.invoke()).message.body.outcome,'not_executed');
    assert.equal(f.executions,0);
});

test('first Invocation initializes Default Exposition before applying its Policy', async () => {
    const f = await fixture();
    assert.equal((await f.invoke()).message.body.outcome,'success');
    assert.deepEqual(f.desk.listConsumerPolicies()[0].policy,['call']);
    assert.equal(f.executions,1);
});

test('concurrent first requests initialize one Policy without resetting it', async () => {
    const f = await fixture();
    const [first, second] = await Promise.all([f.discover(), f.invoke()]);
    assert.equal(first.message.body.ok, true);
    assert.equal(second.message.body.outcome, 'success');
    assert.equal(f.desk.listConsumerPolicies().length, 1);
    assert.deepEqual(f.desk.listConsumerPolicies()[0].policy, ['call']);
});

test('live Discovery and Invocation use current Desk Policy', async () => {
    const f = await fixture();
    const discovery = await f.send('discovery.request',{deskId:f.identity.deskId});
    assert.equal(discovery.message.body.ok,true);
    assert.deepEqual(discovery.message.body.operations.map((/** @type {any} */ op)=>op.code),['call']);
    await f.desk.updateConsumerPolicy(f.desk.listConsumerPolicies()[0].context,['call'],[]);
    const denied = await f.invoke();
    assert.equal(denied.message.body.outcome,'not_executed');
    assert.equal(f.executions,0);
});

test('Desk refusal diagnostic keeps its safe cause and Invocation correlation',async()=>{
    /** @type {{source:string,message:string,data:unknown}[]} */ const records=[];
    const logger={forSource(/** @type {string} */ source){return {debug(){},info(){},warn(/** @type {string} */ message,/** @type {unknown} */ data){records.push({source,message,data});},error(){}};}};
    const f=await fixture({logger});
    await f.discover();
    await f.desk.updateConsumerPolicy(f.desk.listConsumerPolicies()[0].context,['call'],[]);
    const denied=await f.invoke();
    assert.equal(denied.message.body.outcome,'not_executed');
    assert.deepEqual(records,[{source:'Pde_Desk_Core_Desk',message:'Invocation refused by local Policy',data:{stage:'invocation.admission',
        diagnosticId:records[0].data.diagnosticId,operation:'call',outcome:'not_executed',causeCode:'DESK_POLICY_REFUSED',reason:'Desk Policy refused the Operation'}}]);
    assert.match(records[0].data.diagnosticId,/^[0-9a-f-]{36}$/i);
});

test('Echo Invocation diagnostics cover admission, Resource result and signed response without payload data',async()=>{
    /** @type {{source:string,message:string,data:unknown}[]} */ const records=[];
    const logger={forSource(/** @type {string} */ source){return {debug(){},info(/** @type {string} */ message,/** @type {unknown} */ data){records.push({source,message,data});},
        warn(/** @type {string} */ message,/** @type {unknown} */ data){records.push({source,message,data});},
        error(/** @type {string} */ message,/** @type {unknown} */ data){records.push({source,message,data});}};}};
    const f=await fixture({logger});await f.discover();records.length=0;
    const secret='private echo arguments',result=await f.invoke(undefined,{text:secret});
    assert.equal(result.message.body.outcome,'success');assert.equal(result.message.body.source,'desk');
    assert.deepEqual(records.map(({data})=>data.stage),['invocation.admission','resource.dispatch','resource.result','invocation.response','invocation.correlation']);
    for (const {data} of records) assert.equal(data.diagnosticId,records[0].data.diagnosticId);
    assert.deepEqual(records[2].data,{stage:'resource.result',diagnosticId:records[0].data.diagnosticId,
        operation:'call',resourceOutcome:'execution-success',resourceOrigin:'desk',effects:'none',causeCode:'RESOURCE_COMPLETED'});
    assert.deepEqual(records[3].data,{stage:'invocation.response',diagnosticId:records[0].data.diagnosticId,
        operation:'call',outcome:'success',source:'desk'});
    assert.deepEqual(records[4].data,{stage:'invocation.correlation',diagnosticId:records[0].data.diagnosticId,
        outcome:'unavailable',causeCode:'ISSUER_POLICY_UNAVAILABLE'});
    assert.doesNotMatch(JSON.stringify(records),/private echo arguments/);
});

test('classified Gate Invocation UUID correlates verified Desk stages without logging the Wire message id',async()=>{
    const capture=captureLogger(),records=capture.records;
    let classifiedGate;
    const f=await fixture({logger:capture.logger,mutateRequest(request){request.id='private-wire-id';},
        isInvocationUuidSafe(/** @type {{gateId:string}} */ input){classifiedGate=input.gateId;return true;}});
    await f.discover();records.length=0;
    const result=await f.invoke();
    const correlation=await capture.waitFor(({data})=>data.stage==='invocation.correlation'&&data.outcome==='eligible');
    assert.equal(result.message.body.outcome,'success');assert.equal(classifiedGate,f.gate.id);
    assert.ok(correlation);assert.equal(correlation.data.invocationId,result.message.body.invocation);
    assert.equal(correlation.data.diagnosticId,records[0].data.diagnosticId);
    assert.ok(records.filter(({data})=>data.stage!=='invocation.correlation').every(({data})=>data.invocationId===undefined));
    assert.doesNotMatch(JSON.stringify(records),/private-wire-id/);
});

test('resolved async issuer policy adds a correlation link without blocking Invocation',async()=>{
    const capture=captureLogger(),records=capture.records;
    const f=await fixture({logger:capture.logger,isInvocationUuidSafe:async()=>true});
    await f.discover();records.length=0;
    const result=await f.invoke();
    assert.equal(result.message.body.outcome,'success');
    const correlation=await capture.waitFor(({data})=>data.stage==='invocation.correlation'&&data.outcome==='eligible');
    assert.ok(correlation);assert.equal(correlation.data.diagnosticId,records[0].data.diagnosticId);
    assert.equal(correlation.data.invocationId,result.message.body.invocation);
});

test('unclassified or failing Gate issuer policy keeps local correlation and does not affect execution',async()=>{
    const capture=captureLogger(),records=capture.records;
    const f=await fixture({logger:capture.logger,isInvocationUuidSafe:async()=>{throw Error('private issuer policy failure');}});
    await f.discover();records.length=0;
    const result=await f.invoke();
    const correlation=await capture.waitFor(({data})=>data.stage==='invocation.correlation'&&data.outcome==='unavailable');
    assert.equal(result.message.body.outcome,'success');
    assert.equal(correlation.data.causeCode,'ISSUER_POLICY_FAILED');
    assert.ok(records.length>=4);assert.ok(records.every(({data})=>data.invocationId===undefined));
    assert.ok(records.every(({data})=>typeof data.diagnosticId==='string'));
});

test('Gate UUID issuer classification is rechecked against current trust before logging',async()=>{
    const capture=captureLogger(),records=capture.records;
    /** @type {() => void} */ let releasePolicy=()=>{};
    /** @type {() => void} */ let policyStarted=()=>{};
    const pending=new Promise(resolve=>{releasePolicy=()=>resolve(undefined);});
    const started=new Promise(resolve=>{policyStarted=()=>resolve(undefined);});
    const f=await fixture({logger:capture.logger,isInvocationUuidSafe:async()=>{policyStarted();await pending;return true;}});
    await f.discover();records.length=0;
    const invocation=f.invoke();await started;
    await f.desk.removeGate(f.gate.id);releasePolicy();
    const result=await invocation;
    const correlation=await capture.waitFor(({data})=>data.stage==='invocation.correlation'&&data.outcome==='unavailable');
    assert.equal(result.message.body.outcome,'success');assert.equal(f.executions,1);
    assert.equal(correlation.data.causeCode,'DESK_AUTHORITY_CHANGED');
    assert.ok(records.every(({data})=>data.invocationId===undefined));
});

test('Gate UUID issuer classification is rechecked against current attachment before logging',async()=>{
    const capture=captureLogger(),records=capture.records;
    /** @type {() => void} */ let releasePolicy=()=>{};
    /** @type {() => void} */ let policyStarted=()=>{};
    const pending=new Promise(resolve=>{releasePolicy=()=>resolve(undefined);});
    const started=new Promise(resolve=>{policyStarted=()=>resolve(undefined);});
    const f=await fixture({logger:capture.logger,isInvocationUuidSafe:async()=>{policyStarted();await pending;return true;}});
    await f.discover();records.length=0;
    const invocation=f.invoke();await started;
    const revision=f.desk.snapshot().attachments[0].relationshipRevision;
    await f.desk.detach(f.office,{expectedRelationshipRevision:revision});releasePolicy();
    const result=await invocation;
    const correlation=await capture.waitFor(({data})=>data.stage==='invocation.correlation'&&data.outcome==='unavailable');
    assert.equal(result.message.body.outcome,'success');assert.equal(f.executions,1);
    assert.equal(correlation.data.causeCode,'DESK_AUTHORITY_CHANGED');
    assert.ok(records.every(({data})=>data.invocationId===undefined));
});

test('non-v4 invocation values are never logged even for an allowlisted Gate',async()=>{
    const capture=captureLogger(),records=capture.records;
    const f=await fixture({logger:capture.logger,mutateRequest(request){if(request.type==='invocation.request')request.body.invocation='00000000-0000-7000-8000-000000000000';},
        isInvocationUuidSafe(){return true;}});
    await f.discover();records.length=0;
    const result=await f.invoke();
    const correlation=await capture.waitFor(({data})=>data.stage==='invocation.correlation'&&data.outcome==='unavailable');
    assert.equal(result.message.body.outcome,'success');
    assert.equal(correlation.data.causeCode,'INVOCATION_UUID_UNSAFE');
    assert.ok(records.every(({data})=>data.invocationId===undefined));
    assert.ok(records.every(({data})=>typeof data.diagnosticId==='string'));
});

test('issuer classification is not called before Gate signature verification',async()=>{
    let classifications=0;
    const f=await fixture({isInvocationUuidSafe(){classifications++;return true;}});
    const other=await f.wire.createIdentity();
    const request=f.wire.message('invocation.request',f.context,{deskId:f.identity.deskId,invocation:uuid(),operation:'call',arguments:{}});
    const compact=await f.wire.sign(request,other);
    await assert.rejects(()=>f.desk.receive(compact,f.delivery));
    assert.equal(classifications,0);assert.equal(f.executions,0);
});

test('a non-terminating issuer policy does not delay Invocation execution',async()=>{
    /** @type {{source:string,message:string,data:unknown}[]} */ const records=[];
    const logger={forSource(/** @type {string} */ source){return {debug(){},info(/** @type {string} */ message,/** @type {unknown} */ data){records.push({source,message,data});},
        warn(){},error(){}};}};
    /** @type {() => void} */ let policyStarted=()=>{};
    const started=new Promise(resolve=>{policyStarted=()=>resolve(undefined);});
    const f=await fixture({logger,isInvocationUuidSafe(){policyStarted();return new Promise(()=>{});}});
    await f.discover();records.length=0;
    const invocation=f.invoke();await started;
    let timer;
    const deadline=new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Invocation was blocked by diagnostic policy')),1000);});
    const result=await Promise.race([invocation,deadline]);clearTimeout(timer);
    assert.equal(result.message.body.outcome,'success');assert.equal(f.executions,1);
    assert.ok(records.every(({data})=>data.invocationId===undefined));
});

test('Resource exceptions are safe diagnostics and preserve Unknown Outcome',async()=>{
    /** @type {{source:string,message:string,data:unknown}[]} */ const records=[];
    const logger={forSource(/** @type {string} */ source){return {debug(){},info(/** @type {string} */ message,/** @type {unknown} */ data){records.push({source,message,data});},
        warn(/** @type {string} */ message,/** @type {unknown} */ data){records.push({source,message,data});},
        error(/** @type {string} */ message,/** @type {unknown} */ data){records.push({source,message,data});}};}};
    const exception='private resource exception',privateCode='PRIVATE_RESOURCE_CODE',privateValue='private argument value',
        f=await fixture({logger,execute:()=>{throw Object.assign(Error(exception),{code:privateCode});}});
    await f.discover();records.length=0;
    const result=await f.invoke(undefined,{text:privateValue});
    assert.equal(result.message.body.outcome,'unknown');assert.equal(result.message.body.source,'desk');
    assert.equal(result.message.body.result,undefined);assert.equal(result.message.body.reason,'Resource execution did not supply valid final evidence');
    const failure=records.find(({message})=>message==='Resource did not provide valid final execution evidence');
    assert.ok(failure);assert.equal(failure.data.causeCode,'RESOURCE_EXECUTION_FAILED');assert.equal(failure.data.err.message,'RESOURCE_EXECUTION_FAILED');
    assert.doesNotMatch(JSON.stringify(records.map(({source,message,data})=>({source,message,data:{...data,err:data?.err?.message}}))),
        /private resource exception|PRIVATE_RESOURCE_CODE|private argument value/);
});

test('diagnostics never include untrusted Wire identifiers or unresolved Operation values',async()=>{
    /** @type {{source:string,message:string,data:unknown}[]} */ const records=[];
    const logger={forSource(/** @type {string} */ source){return {debug(){},info(/** @type {string} */ message,/** @type {unknown} */ data){records.push({source,message,data});},
        warn(/** @type {string} */ message,/** @type {unknown} */ data){records.push({source,message,data});},error(){}};}};
    const secret='wire-private-sentinel',unknownOperation='hiddenroute';
    const f=await fixture({logger,mutateRequest(request){request.id=secret;if(request.type==='invocation.request')request.body.invocation=secret;}});
    await f.discover();
    assert.doesNotMatch(JSON.stringify(records),/wire-private-sentinel/);
    records.length=0;
    const denied=await f.send('invocation.request',{deskId:f.identity.deskId,invocation:secret,operation:unknownOperation,arguments:{}});
    assert.equal(denied.message.body.outcome,'not_executed');
    assert.doesNotMatch(JSON.stringify(records),/wire-private-sentinel|hiddenroute/);
    assert.ok(records.some(({data})=>data.stage==='invocation.admission'));
    assert.equal(records.find(({data})=>data.stage==='invocation.admission').data.operation,undefined);
});

test('a Resource error with a throwing message accessor preserves Unknown Outcome',async()=>{
    const records=[];
    const logger={forSource(){return {debug(){},info(){},warn(){},error(/** @type {string} */ message,/** @type {any} */ data){records.push({message,data});}};}};
    const f=await fixture({logger,execute(){const error=Error();Object.defineProperty(error,'message',{get(){throw Error('private accessor');}});throw error;}});
    await f.discover();records.length=0;
    const result=await f.invoke();
    assert.equal(result.message.body.outcome,'unknown');
    assert.equal(records[0].data.causeCode,'RESOURCE_EXECUTION_FAILED');
});

test('failed Invocation response signing is diagnosed without exposing signer errors',async()=>{
    const records=[];
    const logger={forSource(){return {debug(){},info(/** @type {string} */ message,/** @type {any} */ data){records.push({message,data});},warn(){},
        error(/** @type {string} */ message,/** @type {any} */ data){records.push({message,data});}};}};
    const f=await fixture({logger,sign(message,identity,signOriginal){if(message.type==='invocation.result')throw Error('private signer error');return signOriginal();}});
    await f.discover();records.length=0;
    await assert.rejects(()=>f.invoke(),/Desk response signing failed/);
    const failure=records.find(({data})=>data.stage==='invocation.response');
    assert.ok(failure);assert.equal(failure.data.causeCode,'RESPONSE_SIGNING_FAILED');assert.equal(failure.data.outcome,'unknown');
    assert.doesNotMatch(JSON.stringify(records),/private signer error/);
});

test('diagnostic writer failures do not change the signed Echo result',async()=>{
    const logger={forSource(){return new Proxy({}, {get(){return ()=>{throw Error('private writer failure');};}});}};
    const f=await fixture({logger});await f.discover();
    const result=await f.invoke();
    assert.equal(result.message.body.outcome,'success');assert.equal(result.message.body.source,'desk');
});

test('Consumer deletion is exact to Gate, Account, Consumer and attachment', async () => {
    const f = await fixture();
    await f.discover();
    const other = {...f.context,consumer:uuid()};
    await f.discover(other);
    const deleted = f.wire.message('consumer.deleted',f.context,{deskId:f.identity.deskId});
    await f.desk.receive(await f.wire.sign(deleted,f.gate),f.delivery);
    assert.deepEqual(f.desk.listConsumerPolicies().map((/** @type {any} */ item)=>item.context.consumer),[other.consumer]);
    assert.equal((await f.discover()).message.body.ok,true);
    assert.equal((await f.invoke()).message.body.outcome,'success');
    assert.equal((await f.invoke(other)).message.body.outcome,'success');
});

test('Consumer Policy is isolated across Account scopes and survives Gate Permission changes', async () => {
    const f = await fixture();
    await f.discover();
    const otherAccount = {...f.context,account:uuid()};
    await f.discover(otherAccount);
    await f.desk.updateConsumerPolicy(f.desk.listConsumerPolicies().find((/** @type {any} */ item)=>item.context.account===f.account).context,['call'],[]);
    assert.equal((await f.invoke(f.context)).message.body.outcome,'not_executed');
    assert.equal((await f.invoke(otherAccount)).message.body.outcome,'success');
    assert.equal(f.desk.listConsumerPolicies().find((/** @type {any} */ item)=>item.context.account===otherAccount.account).policy[0],'call');
});

test('the same Consumer identity on another Office attachment receives an independent Policy', async () => {
    const f = await fixture();
    await f.discover();
    const office = uuid();
    await f.desk.attach({office,desk:'echo',label:'Second Office',defaultExposition:[]});
    const delivery = {office,desk:'echo',communication:'second-channel'};
    f.desk.openCommunication(delivery);
    const context = {...f.context,office};
    const request = f.wire.message('discovery.request',context,{deskId:f.identity.deskId});
    const response = await f.desk.receive(await f.wire.sign(request,f.gate),delivery);
    assert.equal((await f.wire.verify(response,f.identity.publicJwk)).body.ok,true);
    const rows = f.desk.listConsumerPolicies();
    assert.equal(rows.length,2);
    assert.deepEqual(rows.find((/** @type {any} */ row)=>row.context.office===office).policy,[]);
    assert.deepEqual(rows.find((/** @type {any} */ row)=>row.context.office===f.office).policy,['call']);
});

test('reattachment creates a fresh Consumer Policy from the new Default Exposition', async () => {
    const f = await fixture();
    await f.discover();
    await f.desk.updateConsumerPolicy(f.desk.listConsumerPolicies()[0].context,['call'],[]);
    await f.desk.detach(f.office);
    await f.desk.attach({office:f.office,desk:'echo',label:'Echo reattached',confirmed:true,defaultExposition:['call']});
    f.delivery.communication = 'reattached-channel';
    f.desk.openCommunication(f.delivery);
    assert.equal((await f.discover(f.context)).message.body.ok,true);
    assert.deepEqual(f.desk.listConsumerPolicies()[0].policy,['call']);
});

test('explicit Add replaces an existing attachment with a new revision and preserves Consumer authority state', async()=>{
    const f=await fixture();
    await f.discover();
    const office=f.office,desk='echo',origin='https://office.example',key=(await f.wire.createIdentity()).publicJwk;
    await f.desk.bindOfficeKey(office,key,f.desk.snapshot().attachments.find((/** @type {any} */ item)=>item.office===office).relationshipRevision);
    const
        first=f.desk.snapshot().attachments.find((/** @type {any} */ item)=>item.office===office),initialPolicy=structuredClone(f.desk.snapshot().consumers),
        beforeGeneration=f.desk.snapshot().attachmentHistory.filter((/** @type {any} */ item)=>item.office===office).at(-1).generation;
    await assert.rejects(f.desk.replaceAttachment({office,desk,label:'Echo',origin,officePublicJwk:key,
        expectedRelationshipRevision:first.relationshipRevision+1}),/relationship changed/);
    await assert.rejects(f.desk.replaceAttachment({office,desk,label:'Echo',origin,officePublicJwk:(await f.wire.createIdentity()).publicJwk,
        expectedRelationshipRevision:first.relationshipRevision}),/key changed/,'a conflicting Office key cannot be rebound');
    const revision=await f.desk.replaceAttachment({office,desk,label:'Echo',origin,officePublicJwk:key,
        expectedRelationshipRevision:first.relationshipRevision});
    const replaced=f.desk.snapshot();
    assert.ok(revision>first.relationshipRevision,'replacement uses a fresh relationship revision');
    assert.equal(replaced.attachments.find((/** @type {any} */ item)=>item.office===office).origin,origin);
    assert.equal(replaced.attachments.find((/** @type {any} */ item)=>item.office===office).officePublicJwk.x,key.x);
    assert.ok(replaced.attachmentHistory.filter((/** @type {any} */ item)=>item.office===office).at(-1).generation>beforeGeneration);
    assert.deepEqual(replaced.consumers,initialPolicy,'a fresh Add does not rewrite existing Consumer permissions');
    await assert.rejects(f.desk.replaceAttachment({office,desk,label:'Echo',origin:'https://other-office.example',officePublicJwk:key,
        expectedRelationshipRevision:revision}),/origin/,'a conflicting saved origin cannot be rebound');
    await assert.rejects(f.discover(),/Stale or unauthenticated attachment channel/,'the old relationship channel is retired');
    f.delivery.communication='replacement-channel';f.desk.openCommunication(f.delivery);
    await assert.rejects(f.desk.detach(office,{expectedRelationshipRevision:first.relationshipRevision}),/relationship changed/,
        'a delayed revoke for the replaced revision cannot remove the new relationship');
    assert.equal((await f.discover()).message.body.ok,true);
    const removed=replaced.consumers[0];
    await f.desk.removeConsumer({gate:removed.gate,account:removed.account,consumer:removed.consumer,office:removed.office,desk:removed.desk});
    const nextRevision=await f.desk.replaceAttachment({office,desk,label:'Echo',origin,officePublicJwk:key,expectedRelationshipRevision:revision});
    assert.ok(nextRevision>revision);
    assert.equal(f.desk.snapshot().consumers.length,0,'re-adding the attachment does not restore removed Consumer authority');
});

test('failed attachment replacement restores the prior channel and does not publish new state',async()=>{
    let failSave=false;
    const f=await fixture({async save(){if(failSave){failSave=false;throw Error('persistence failed');}}}),
        attachment=f.desk.snapshot().attachments.find((/** @type {any} */ item)=>item.office===f.office),officeKey=await f.wire.createIdentity();
    await f.desk.bindOfficeKey(f.office,officeKey.publicJwk,attachment.relationshipRevision);
    const before=f.desk.snapshot().attachments.find((/** @type {any} */ item)=>item.office===f.office),beforeConsumers=f.desk.snapshot().consumers,oldDelivery={...f.delivery};
    failSave=true;
    await assert.rejects(f.desk.replaceAttachment({office:f.office,desk:'echo',label:'Echo',origin:'https://office.example',
        officePublicJwk:officeKey.publicJwk,expectedRelationshipRevision:before.relationshipRevision}),/persistence failed/);
    assert.deepEqual(f.desk.snapshot().attachments.find((/** @type {any} */ item)=>item.office===f.office),before);
    assert.deepEqual(f.desk.snapshot().consumers,beforeConsumers);
    assert.equal((await f.discover()).message.body.ok,true,'the old channel remains active when replacement persistence fails');
    f.desk.closeCommunication(oldDelivery);
});

test('a legacy-unknown store activates only a pair explicitly re-enrolled with active history', async()=>{
    const wire=createWire({crypto:globalThis.crypto}),identity={...await createWire({crypto:globalThis.crypto}).createIdentity(),deskId:uuid()},
        office=uuid(),desk='echo',key=(await wire.createIdentity()).publicJwk;
    const state={version:5,deskId:identity.deskId,historyMode:'legacy-unknown',attachmentRevision:0,
        attachmentHistory:[],gateHistory:[],attachments:[],gates:[],gateOrigins:[],consumers:[]};
    const runtime=createDesk({wire,identity,adapters:[],state});
    await runtime.attach({office,desk,label:'Echo',origin:'https://office.example',officePublicJwk:key,confirmed:true});
    const revision=runtime.snapshot().attachments[0].relationshipRevision;
    assert.equal(runtime.snapshot().attachmentHistory[0].state,'active');
    const active=await runtime.activateCommunication({office,desk,communication:uuid()},{expectedRelationshipRevision:revision,publish(){return 'ready';}});
    assert.equal(active,'ready');
    await assert.rejects(runtime.activateCommunication({office:uuid(),desk,communication:uuid()},{expectedRelationshipRevision:revision,publish(){return 'ready';}}),
        /Saved Desk attachment changed/);
});

test('Office revoke is conditional on the relationship revision and cannot remove a replacement', async () => {
    const f = await fixture();
    const revision = f.desk.snapshot().attachments.find(item=>item.office===f.office).relationshipRevision;
    await assert.rejects(f.desk.detach(f.office,{expectedRelationshipRevision:revision+1}),/relationship changed/);
    assert.ok(f.desk.snapshot().attachments.some(item=>item.office===f.office));
    assert.equal((await f.discover()).message.body.ok,true,'stale revoke preserved the live channel');
    await f.desk.detach(f.office,{expectedRelationshipRevision:revision});
    assert.equal(f.desk.snapshot().attachments.some(item=>item.office===f.office),false);
});

test('detach persistence failure does not resurrect an explicitly closed channel', async () => {
    let holdSave=false, saveStarted=()=>{}, releaseSave=()=>{};
    const saveReady=new Promise(resolve=>{saveStarted=resolve;}), saveBarrier=new Promise(resolve=>{releaseSave=resolve;});
    const f=await fixture({async save(){if (holdSave) {holdSave=false;saveStarted();await saveBarrier;throw Error('persistence failed');}}});
    holdSave=true;
    const removing=f.desk.detach(f.office);
    await saveReady;
    f.desk.closeCommunication(f.delivery);
    releaseSave();
    await assert.rejects(removing, /save|persistence|closed/i);
    assert.ok(f.desk.snapshot().attachments.some(item=>item.office===f.office));
    await assert.rejects(f.discover(), /Stale or unauthenticated attachment channel/);
});

test('legacy v4 state without gateOrigins upgrades to a guard-safe v5 snapshot', async () => {
    const wire=createWire({crypto:globalThis.crypto}),gate=await wire.createIdentity(),identity={...await wire.createIdentity(),deskId:uuid()};
    const state={version:4,deskId:identity.deskId,attachments:[],gates:[],consumers:[]};
    const desk=createDesk({wire,identity,adapters:[],state});
    assert.equal(desk.snapshot().version,5);
    assert.deepEqual(desk.snapshot().gateOrigins,[]);
    await desk.trustGate(gate.publicJwk,{origin:'https://gate.example',expectedGateState:desk.snapshot()});
    assert.equal(desk.snapshot().gateOrigins.length,1);
});

test('fresh F7 replacement completes a v4 residual attachment with a revision but no origin, key, or history',async()=>{
    const wire=createWire({crypto:globalThis.crypto}),identity={...await wire.createIdentity(),deskId:uuid()},office=uuid(),
        state={version:4,deskId:identity.deskId,attachmentRevision:7,
            attachments:[{office,desk:'echo',label:'Echo',defaultExposition:[],relationshipRevision:7}],gates:[],consumers:[]},
        desk=createDesk({wire,identity,adapters:[],state}),key=await wire.createIdentity(),legacy=desk.snapshot().attachments[0];
    assert.equal(desk.snapshot().historyMode,'legacy-unknown');
    assert.equal(legacy.relationshipRevision,7);
    assert.equal(desk.snapshot().attachmentHistory.length,0);
    const revision=await desk.replaceAttachment({office,desk:'echo',label:'Echo',origin:'https://office.example',
        officePublicJwk:key.publicJwk,expectedRelationshipRevision:7,confirmed:true});
    const snapshot=desk.snapshot();
    assert.ok(revision>7);
    assert.equal(snapshot.attachments[0].origin,'https://office.example');
    assert.equal(snapshot.attachments[0].officePublicJwk.x,key.publicJwk.x);
    assert.deepEqual(snapshot.attachmentHistory,[{office,desk:'echo',generation:1,state:'active'}]);
});

test('manual cleanup removes a stale relationship and a new Consumer gets its own Policy', async () => {
    const f = await fixture();
    await f.discover();
    const oldPolicy = f.desk.listConsumerPolicies()[0];
    await f.desk.removeConsumer(oldPolicy.context);
    assert.deepEqual(f.desk.listConsumerPolicies(),[]);
    assert.equal((await f.discover()).message.body.ok,true);
    assert.deepEqual(f.desk.listConsumerPolicies()[0].policy,['call']);
    await f.desk.removeConsumer(oldPolicy.context);
    const replacement = {...f.context,consumer:uuid()};
    assert.equal((await f.discover(replacement)).message.body.ok,true);
    assert.deepEqual(f.desk.listConsumerPolicies().map((/** @type {any} */ item)=>item.context.consumer),[replacement.consumer]);
});

test('verified Consumer UUID reaches the Resource and each valid Invocation is processed', async () => {
    const f = await fixture();
    await f.discover();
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

test('internal dispatch receives the verified originating delivery without changing ExecutionContext', async() => {
    /** @type {any[]} */ const dispatches=[];
    const f=await fixture({dispatchOperation:async (/** @type {any} */ input)=>{
        dispatches.push(input);
        return {outcome:'execution-success',data:input.arguments,
            evidence:{origin:'desk',effects:'none',reason:'Endpoint completed'}};
    }});
    await f.discover();
    const result=await f.invoke();
    assert.equal(result.message.body.outcome,'success');
    assert.equal(dispatches.length,1);
    assert.deepEqual(dispatches[0].delivery,f.delivery);
    assert.equal(dispatches[0].operation.code,'call');
    assert.equal('officeId' in dispatches[0].executionContext,false);
    assert.deepEqual(dispatches[0].executionContext,{invocationId:result.message.body.invocation,
        consumer:{gateId:f.gate.id,accountId:f.account,consumerId:f.consumer}});
    assert.equal(f.executions,0,'the worker dispatch path does not execute a Resource module');
});

test('the active communication is validated and Resource evidence is preserved', async () => {
    const f = await fixture({execute:() => ({outcome:'execution-error',data:{saved:false},
        evidence:{origin:'resource',effects:'confirmed',reason:'Resource reported a write failure'}})});
    await f.discover();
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
    await f.discover();
    for (let i=0;i<4100;i++) {
        const result = await f.invoke();
        assert.equal(result.message.body.outcome,'success');
    }
    assert.equal(f.executions,4100);
});

test('Desk exposes no Policy synchronization or Consumer roster API', async () => {
    const f = await fixture();
    assert.equal(f.desk.synchronize,undefined);
});

test('invalid Resource outcome evidence becomes an unknown result without leaking exception details', async () => {
    const f = await fixture({execute:() => {throw Error('private credential detail');}});
    await f.discover();
    const result = await f.invoke();
    assert.equal(result.message.body.outcome,'unknown');
    assert.equal(result.message.body.reason,'Resource execution did not supply valid final evidence');
    assert.equal(JSON.stringify(result.message.body).includes('private credential detail'),false);
});

test('Gate trust removal stops execution and reapproval does not restore a Consumer Policy', async () => {
    const f = await fixture();
    await f.discover();
    await f.desk.removeGate(f.gate.id);
    assert.equal(f.desk.snapshot().consumers[0].removed,true);
    await assert.rejects(f.desk.trustGate(f.gate.publicJwk),/explicit reenrollment/);
    await f.desk.trustGate(f.gate.publicJwk,{confirmed:true});
    assert.equal((await f.discover(f.context)).message.body.ok,false);
    assert.equal((await f.invoke()).message.body.outcome,'not_executed');
    assert.equal(f.executions,0);
});

test('Gate tombstones require explicit approval across Gate ID and origin substitution',async()=>{
    const f=await fixture(),origin='https://gate.example';
    await f.desk.trustGate(f.gate.publicJwk,{origin,confirmed:true});
    await assert.rejects(f.desk.trustGate(f.gate.publicJwk,{origin:'https://other-gate.example'}),/explicit reenrollment/,
        'a known Gate identity cannot be associated with a new origin without explicit confirmation');
    await f.desk.removeGate(f.gate.id);
    await assert.rejects(f.desk.trustGate(f.gate.publicJwk,{origin:'https://other-gate.example'}),/explicit reenrollment/,
        'a removed Gate identity cannot bypass its tombstone by claiming another origin');
    const replacement=await f.wire.createIdentity();
    await assert.rejects(f.desk.trustGate(replacement.publicJwk,{origin}),/explicit reenrollment/,
        'a new Gate key cannot bypass the removed binding at the known origin');
    const gate=await f.desk.trustGate(replacement.publicJwk,{origin,confirmed:true});
    assert.equal(gate,await f.wire.thumbprint(replacement.publicJwk));
    assert.equal(await f.desk.trustGate(replacement.publicJwk,{origin}),gate,
        'a current explicitly reenrolled identity reconnects without repeated approval');
});

test('attachment and Gate trust guards run inside the serialized persistence commit',async()=>{
    const wire=createWire({crypto:globalThis.crypto}),identity={...await wire.createIdentity(),deskId:uuid()};
    let holdSave=false,entered=()=>{},release=()=>{},saveBarrier=Promise.resolve();
    const desk=createDesk({wire,identity,adapters:[],defaultExposition:[],save:async()=>{if(holdSave){holdSave=false;entered();await saveBarrier;}}});
    const pauseSave=()=>{holdSave=true;let started;const enteredSave=new Promise(resolve=>{started=resolve;});
        saveBarrier=new Promise(resolve=>{release=resolve;});entered=started;return {started:enteredSave,release:()=>release()};};
    const pause=pauseSave();
    const first=desk.attach({office:uuid(),desk:'first',label:'First'});
    await pause.started;
    let attachmentCurrent=true;
    const staleAttachment=desk.attach({office:uuid(),desk:'stale',label:'Stale',validateCurrent:()=>attachmentCurrent});
    attachmentCurrent=false;pause.release();await first;
    await assert.rejects(staleAttachment,/attempt is no longer current/);
    assert.equal(desk.snapshot().attachments.length,1,'stale queued attachment did not commit');

    const record=desk.snapshot().attachments[0],pauseBinding=pauseSave();
    const blocker=desk.attach({office:uuid(),desk:'blocker',label:'Blocker'});await pauseBinding.started;
    const office=await wire.createIdentity();let bindingCurrent=true;
    const binding=desk.bindOfficeKey(record.office,office.publicJwk,record.relationshipRevision,()=>bindingCurrent);
    bindingCurrent=false;pauseBinding.release();await blocker;
    await assert.rejects(binding,/attempt is no longer current/);
    assert.equal(desk.snapshot().attachments[0].officePublicJwk,undefined,'expired Office key binding did not commit');

    const pauseAgain=pauseSave();const removing=desk.setDefaultExposition(desk.snapshot().attachments[1].office,[]);await pauseAgain.started;
    let trustCurrent=true;const staleTrust=desk.trustGate((await wire.createIdentity()).publicJwk,{origin:'https://gate.example',validateCurrent:()=>trustCurrent});
    trustCurrent=false;pauseAgain.release();await removing;
    await assert.rejects(staleTrust,/attempt is no longer current/);
    assert.equal(desk.snapshot().gates.length,0,'stale queued Gate trust did not commit');
});

test('offline channel activation rechecks the saved revision in Desk owner order without writing authority',async()=>{
    const wire=createWire({crypto:globalThis.crypto}),identity={...await wire.createIdentity(),deskId:uuid()};
    let holdSave=false,release=()=>{},started=()=>{},barrier=Promise.resolve(),saves=0;
    const desk=createDesk({wire,identity,adapters:[],save:async()=>{saves++;if(holdSave){holdSave=false;started();await barrier;}}});
    const office=uuid(),revision=await desk.attach({office,desk:'echo',label:'Echo',origin:'https://office.example',officePublicJwk:(await wire.createIdentity()).publicJwk});
    const delivery={office,desk:'echo',communication:uuid()},before=desk.snapshot();
    let published=0,attemptCurrent=true;
    holdSave=true;let begin;const saveStarted=new Promise(resolve=>{begin=resolve;});
    const saveBarrier=new Promise(resolve=>{release=resolve;});barrier=saveBarrier;started=begin;
    const blocker=desk.attach({office:uuid(),desk:'other',label:'Other'});await saveStarted;
    const activation=desk.activateCommunication(delivery,{expectedRelationshipRevision:revision,validateCurrent:()=>attemptCurrent,
        publish(){published++;}});
    const removal=desk.detach(office,{expectedRelationshipRevision:revision});
    attemptCurrent=false;release();await blocker;
    await assert.rejects(activation,/no longer current/);
    await removal;
    assert.equal(published,0,'a stale proof cannot publish the channel');
    const after=desk.snapshot();
    assert.equal(after.attachments.some(item=>item.office===office),false);
    assert.equal(after.attachments.some(item=>item.desk==='other'),true);
    assert.deepEqual(after.consumers,before.consumers,'reconnect and removal do not expand Consumer permissions');
    assert.equal(after.attachmentHistory.filter(item=>item.office===office).at(-1)?.state,'removed');
    assert.equal(saves,3,'activation itself performs no authority persistence write');
});

test('failed F7 channel publication restores the prior Core channel',async()=>{
    const f=await fixture(),revision=f.desk.snapshot().attachments.find((/** @type {any} */ item)=>item.office===f.office).relationshipRevision,
        nextDelivery={office:f.office,desk:'echo',communication:'failed-add-publication'};
    await assert.rejects(f.desk.activateCommunication(nextDelivery,{expectedRelationshipRevision:revision,
        publish(){throw Error('Office confirmation port is closed');}}),/confirmation port is closed/);
    assert.equal((await f.discover()).message.body.ok,true,'Core rolls channel activation back when publication fails');
});

test('a Gate approval captured before revoke cannot restore the old Gate state',async()=>{
    const baseWire=createWire({crypto:globalThis.crypto});
    const gate=await baseWire.createIdentity();
    /** @type {() => void} */ let releaseThumbprint=()=>{};
    /** @type {(value?:unknown) => void} */ let thumbprintStarted=()=>{};
    let delayed=false;
    const started=new Promise(resolve=>{thumbprintStarted=resolve;});
    const barrier=new Promise(resolve=>{releaseThumbprint=resolve;});
    const wire={...baseWire,async thumbprint(publicJwk){
        if (delayed && publicJwk.x===gate.publicJwk.x) {delayed=false;thumbprintStarted();await barrier;}
        return baseWire.thumbprint(publicJwk);
    }};
    const identity={...await wire.createIdentity(),deskId:uuid()};
    const desk=createDesk({wire,identity,adapters:[]});
    const office=uuid();
    await desk.attach({office,desk:'echo',label:'Echo'});
    await desk.trustGate(gate.publicJwk);
    const before=desk.snapshot();
    delayed=true;
    const stale=desk.trustGate(gate.publicJwk,{confirmed:true,expectedGateState:before});
    await started;
    await desk.removeGate(gate.id);
    releaseThumbprint();
    await assert.rejects(stale,/Gate state changed/);
    assert.equal(desk.snapshot().gates.some(item=>item.gate===gate.id),false);
    assert.equal(desk.snapshot().gateHistory.at(-1).state,'removed');
});

test('an Invocation waiting on persistence rechecks Gate trust before execution', async () => {
    const records=[];
    const logger={forSource(){return {debug(){},info(/** @type {string} */ message,/** @type {any} */ data){records.push({message,data});},
        warn(/** @type {string} */ message,/** @type {any} */ data){records.push({message,data});},error(){}};}};
    let holdSave = false;
    /** @type {() => void} */ let releaseSave = () => {};
    /** @type {() => void} */ let saveStarted = () => {};
    /** @type {() => void} */ let verifiedInvocation = () => {};
    const maySave = new Promise(resolve=>{releaseSave=()=>resolve(undefined);});
    const started = new Promise(resolve=>{saveStarted=()=>resolve(undefined);});
    const verified = new Promise(resolve=>{verifiedInvocation=()=>resolve(undefined);});
    const f = await fixture({
        logger,
        onVerified(/** @type {Pde_Wire_Message} */ message) {if (message.type==='invocation.request') verifiedInvocation();},
        async save() {if (holdSave) {holdSave=false; saveStarted(); await maySave;}},
    });
    await f.discover();
    records.length=0;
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
    const refusal=records.find(({data})=>data.stage==='invocation.admission');
    assert.ok(refusal);assert.equal(refusal.data.causeCode,'DESK_AUTHORITY_CHANGED');
    assert.doesNotMatch(JSON.stringify(records),new RegExp(`${f.gate.id}|${f.context.consumer}`));
});
