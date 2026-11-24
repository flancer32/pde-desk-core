// @ts-check
/** @namespace Test_Preprocessor @description Selects test crypto for Wire. */
export default function Preprocessor() {
    const bindings = new Map([['Pde_Wire_Api_Crypto','Test_Crypto']]);
    return /** @param {any} depId */ depId => bindings.has(depId.address) ? Object.freeze({...depId,address:bindings.get(depId.address)}) : depId;
}
