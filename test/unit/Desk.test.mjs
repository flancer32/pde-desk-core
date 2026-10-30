import test from 'node:test';
import assert from 'node:assert/strict';
import Desk from '../../src/Desk.mjs';
test('Desk constructs from explicit injected capabilities without a platform global',()=>{
    const desk=new Desk({options:{wire:{},identity:{deskId:'test-desk',privateKey:{},publicJwk:{}},adapters:[]}});
    assert.deepEqual(desk.snapshot(),{version:3,deskId:'test-desk',attachments:[],gates:[],accesses:[]});
});
