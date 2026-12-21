import test from 'node:test';
import assert from 'node:assert/strict';
import Desk from '../../src/Desk.mjs';
const createDesk = Desk({wire:/** @type {any} */ ({})});
const deskId='00000000-0000-4000-8000-000000000001';
test('Desk constructs from explicit injected capabilities without a platform global',()=>{
    const desk=createDesk({identity:{id:'gate-id',deskId,privateKey:/** @type {any} */ ({}),publicJwk:{kty:'OKP',crv:'Ed25519',x:'public'}},adapters:[]});
    assert.deepEqual(desk.snapshot(),{version:5,deskId,historyMode:'complete',attachmentHistory:[],gateHistory:[],attachmentRevision:0,
        attachments:[],gates:[],gateOrigins:[],consumers:[]});
});
test('Desk rejects a private JWK in the public identity capability',()=>{
    assert.throws(()=>createDesk({identity:{id:'gate-id',deskId,privateKey:/** @type {any} */ ({}),
        publicJwk:{kty:'OKP',crv:'Ed25519',x:'public',d:'private'}},adapters:[]}),/Invalid Desk capabilities/);
});
test('Desk rejects ill-formed UTF-16 Operation codes',()=>{
    assert.throws(()=>createDesk({identity:{id:'gate-id',deskId,privateKey:/** @type {any} */ ({}),publicJwk:{kty:'OKP',crv:'Ed25519',x:'public'}},
        adapters:[{operations:[{code:'svc.\ud800',definition:{format:'urn:pde:definition:json-schema:1',document:{description:'Tool',inputSchema:{type:'object'}}},execute(){return {outcome:'execution-success',data:{},evidence:{origin:'desk',effects:'none',reason:'ok'}};}}]}]}),/Invalid Resource Operation/);
});
