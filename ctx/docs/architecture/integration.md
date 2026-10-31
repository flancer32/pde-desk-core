# Public Integration

- Path: `ctx/docs/architecture/integration.md`
- Changed: `20261031`

The root package exports `createDesk`; public types describe Options, Identity, Delivery and DeskService. Resource adapters consume only `pde-desk-api`. Wire supplies current message validation, JWS signing/verification and thumbprints. `attach` accepts an optional Office public-key pin; `bindOfficeKey` binds the first approved key to a legacy attachment and refuses key replacement. The browser runtime must complete the authenticated establishment flow before calling `openCommunication({office,desk,communication})`; Core checks that an attachment and matching live channel exist, but the browser proof exchange is owned by the application. Delivery never creates or replaces a relationship. `receive` returns original Desk-signed responses. No endpoint imports Gate or Office implementation code.

Person-approved `attach`, `bindOfficeKey`, and `trustGate` are local setup capabilities, not remotely callable authorization shortcuts. The host must protect them. A saved trusted Gate JWK is checked against its fingerprint before use. Gate removal and access tombstoning share one `commit`; `save` must commit atomically, and a rejected write does not publish a new authority state. Removed access rows may outlive a detached attachment solely as revocation evidence.
