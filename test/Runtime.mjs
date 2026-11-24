import Container from '@teqfw/di';
const container = new Container({namespaces:[
    {prefix:'Pde_Desk_Core_',target:new URL('../src/',import.meta.url).href,defaultExt:'.mjs'},
    {prefix:'Pde_Wire_',target:new URL('../node_modules/@flancer32/pde-wire/src/',import.meta.url).href,defaultExt:'.mjs'},
    {prefix:'Test_',target:new URL('./fixtures/',import.meta.url).href,defaultExt:'.mjs'},
],preprocessors:['Test_Preprocessor$']});
const createWireModule = await container.get('Pde_Wire_Wire__createWire');
const createDeskModule = await container.get('Pde_Desk_Core_Desk__createDesk');
/** @param {any} options */
export const createWire = options => createWireModule(options);
/** @param {any} options */
export const createDesk = options => createDeskModule({wire:options.wire})(options);
