import test from 'node:test';
import assert from 'node:assert/strict';
import Desk from '../../src/Desk.mjs';
const createDesk = Desk({wire:{}});
test('Desk constructs from explicit injected capabilities without a platform global',()=>{
    const desk=createDesk({identity:{deskId:'test-desk',privateKey:{},publicJwk:{kty:'OKP',crv:'Ed25519',x:'public'}},adapters:[]});
    assert.deepEqual(desk.snapshot(),{version:3,deskId:'test-desk',attachmentRevision:0,attachments:[],gates:[],accesses:[]});
});
test('Desk rejects a private JWK in the public identity capability',()=>{
    assert.throws(()=>createDesk({identity:{deskId:'test-desk',privateKey:{},
        publicJwk:{kty:'OKP',crv:'Ed25519',x:'public',d:'private'}},adapters:[]}),/Invalid Desk capabilities/);
});
