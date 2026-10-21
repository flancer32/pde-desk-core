// @ts-check
/**
 * @namespace Pde_Desk_Core_PackageInfo
 * @description Scaffold identity only; no PDE functionality.
 */
export default class PackageInfo {
    /** Construct an identity-only scaffold component. */
    constructor() {
        /** @returns {string} The owning npm package name. */
        this.getName = function () { return '@flancer32/pde-desk-core'; };
    }
}
