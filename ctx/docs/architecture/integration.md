# Public Integration

- Path: `ctx/docs/architecture/integration.md`
- Changed: `20261030`

The root package exports `createDesk`; public types describe Options, Identity, Delivery and DeskService. Resource adapters consume only `pde-desk-api`. Wire supplies current message validation, JWS signing/verification and thumbprints. Runtime opens/closes authenticated communications explicitly using `{office,desk,communication}`; delivery never creates or replaces a relationship. `receive` returns original Desk-signed responses. No endpoint imports Gate or Office implementation code.

Person-approved `attach` and `trustGate` are local setup capabilities, not remotely callable authorization shortcuts. The host must protect them. A saved trusted JWK is checked against its fingerprint before use. `save` must commit atomically; a rejected write does not publish a new authority state.
