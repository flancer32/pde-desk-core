# Public Integration

- Path: `ctx/docs/architecture/integration.md`
- Template Version: `20260605`
- Changed: `20261105`

Desk Core is resolved through its owning DI namespace; type declarations describe Options, Identity, Delivery and DeskService. Resource adapters consume only `pde-desk-api`. Wire supplies current message validation, JWS signing/verification and thumbprints. `attach` accepts an optional Office public-key pin; `bindOfficeKey` binds the first approved key to a legacy attachment and refuses key replacement. The browser runtime must complete the authenticated establishment flow before calling `openCommunication({office,desk,communication})`; Core checks that an attachment and matching live channel exist, but the browser proof exchange is owned by the application. Delivery never creates or replaces a relationship. `receive` returns original Desk-signed responses. No endpoint imports Gate or Office implementation code.

Person-approved `attach`, `bindOfficeKey`, and `trustGate` are local setup capabilities, not remotely callable authorization shortcuts. The host must protect them. A saved trusted Gate JWK is checked against its fingerprint before use. Gate removal and access tombstoning share one `commit`; `save` must commit atomically, and a rejected write does not publish a new authority state. Removed access rows may outlive a detached attachment solely as revocation evidence.

For the target standalone Gate trust journey, the Desk host obtains and verifies candidate identity and fresh possession evidence, presents the Gate fingerprint and obtains Person approval before invoking `trustGate`. Core owns the resulting local public-key record and its removal; an Office-provided address cannot invoke this capability or control the record. An existing matching key is idempotent, while removal retains the existing access tombstones. Browser evidence delivery, installation partition and concurrent-tab coordination belong to the host. Same-installation views must use serialized Desk-owned authority and observe committed trust changes before acting on them; current in-memory Core instances do not by themselves establish cross-document coordination. The mechanism remains open, and Core's setup capability alone does not implement the journey.

`detach` is a Desk-owned local authority operation; a remote Office's local record deletion or channel close does not call it and is not proof of Desk-side trust revocation. Any future Person-facing Desk administration wrapper must authenticate and authorize its own action and confirm the Core result. Reattachment after Office-local removal requires a new approved establishment; retained Desk state alone cannot reconstruct the Office record.

## Integration Change Boundary

Record new architectural integrations explicitly before implementation and preserve the public contract and responsibility boundaries described above. Surface conflicts with [product scope](../product/overview.md) rather than silently expanding it.
