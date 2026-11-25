import test from 'node:test';
import assert from 'node:assert/strict';
import Desk from '../../src/Desk.mjs';
const createDesk = Desk({wire:/** @type {any} */ ({})});
const deskId='00000000-0000-4000-8000-000000000001';
test('Desk constructs from explicit injected capabilities without a platform global',()=>{
    const desk=createDesk({identity:{id:'gate-id',deskId,privateKey:/** @type {any} */ ({}),publicJwk:{kty:'OKP',crv:'Ed25519',x:'public'}},adapters:[]});
    assert.deepEqual(desk.snapshot(),{version:4,deskId,attachmentRevision:0,attachments:[],gates:[],gateOrigins:[],consumers:[]});
});
test('Desk discards legacy Consumer tombstones when loading v4 state',async ()=>{
    const state={version:4,deskId,attachmentRevision:0,attachments:[],gates:[],consumers:[],deletedConsumers:[{legacy:true}]};
    /** @type {any} */ let persisted;
    const desk=createDesk({identity:{id:'gate-id',deskId,privateKey:/** @type {any} */ ({}),publicJwk:{kty:'OKP',crv:'Ed25519',x:'public'}},
        adapters:[],state,async save(/** @type {any} */ value) {persisted=value;}});
    assert.equal(Object.hasOwn(desk.snapshot(),'gateOrigins'),false);
    assert.equal(Object.hasOwn(desk.snapshot(),'deletedConsumers'),false);
    await desk.attach({office:'office',desk:'echo',label:'Echo'});
    assert.equal(Object.hasOwn(persisted,'deletedConsumers'),false);
    assert.throws(()=>createDesk({identity:{id:'gate-id',deskId,privateKey:/** @type {any} */ ({}),publicJwk:{kty:'OKP',crv:'Ed25519',x:'public'}},
        adapters:[],state:{...state,version:3}}),/Invalid Desk state/);
});
test('Desk rejects a private JWK in the public identity capability',()=>{
    assert.throws(()=>createDesk({identity:{id:'gate-id',deskId,privateKey:/** @type {any} */ ({}),
        publicJwk:{kty:'OKP',crv:'Ed25519',x:'public',d:'private'}},adapters:[]}),/Invalid Desk capabilities/);
});
