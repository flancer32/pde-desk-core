import test from 'node:test';
import assert from 'node:assert/strict';
import Desk from '../../src/Desk.mjs';
const createDesk = Desk({wire:/** @type {any} */ ({})});
const deskId='00000000-0000-4000-8000-000000000001';
test('Desk constructs from explicit injected capabilities without a platform global',()=>{
    const desk=createDesk({identity:{id:'gate-id',deskId,privateKey:/** @type {any} */ ({}),publicJwk:{kty:'OKP',crv:'Ed25519',x:'public'}},adapters:[]});
    assert.deepEqual(desk.snapshot(),{version:4,deskId,attachmentRevision:0,attachments:[],gates:[],gateOrigins:[],consumers:[],deletedConsumers:[]});
});
test('Desk requires the current v4 consumer state shape',()=>{
    const state={version:4,deskId,attachmentRevision:0,attachments:[],gates:[],consumers:[],deletedConsumers:[]};
    const desk=createDesk({identity:{id:'gate-id',deskId,privateKey:/** @type {any} */ ({}),publicJwk:{kty:'OKP',crv:'Ed25519',x:'public'}},adapters:[],state});
    assert.equal(Object.hasOwn(desk.snapshot(),'gateOrigins'),false);
    assert.throws(()=>createDesk({identity:{id:'gate-id',deskId,privateKey:/** @type {any} */ ({}),publicJwk:{kty:'OKP',crv:'Ed25519',x:'public'}},
        adapters:[],state:{...state,version:3}}),/Invalid Desk state/);
});
test('Desk rejects a private JWK in the public identity capability',()=>{
    assert.throws(()=>createDesk({identity:{id:'gate-id',deskId,privateKey:/** @type {any} */ ({}),
        publicJwk:{kty:'OKP',crv:'Ed25519',x:'public',d:'private'}},adapters:[]}),/Invalid Desk capabilities/);
});
