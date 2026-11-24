# Public Integration

- Path: `ctx/docs/architecture/integration.md`
- Template Version: `20260605`
- Changed: `20261111`

Desk Core is resolved through its owning DI namespace; type declarations describe Options, Identity, Delivery and DeskService. Resource adapters consume only `pde-desk-api`. Wire supplies current message validation, JWS signing/verification and thumbprints. `attach` accepts an optional Office public-key pin; `bindOfficeKey` binds the first approved key to a legacy attachment and refuses key replacement. The browser runtime must complete the authenticated establishment flow before calling `openCommunication({office,desk,communication})`; Core checks that an attachment and matching live channel exist, but the browser proof exchange is owned by the application. Delivery never creates or replaces a relationship. `receive` returns original Desk-signed responses. No endpoint imports Gate or Office implementation code.

After verifying the signed Invocation and current local authorization, Core supplies the executor a frozen `ExecutionContext` with `invocationId` and `consumer: {gateId, accountId, consumerId}` copied from verified Wire identifiers. Arguments remain a separate value and cannot replace this identity context. It is descriptive authority context, not credentials. Desk Core authorizes the Operation through its current enrollment and Desk Policy; each Resource enforces its own argument, target and result access rules for both reads and writes. Core exposes no generic argument-policy callback.

Person-approved `attach`, `bindOfficeKey`, and `trustGate` are local setup capabilities, not remotely callable authorization shortcuts. The host must protect them. A saved trusted Gate JWK is checked against its fingerprint before use. Gate trust removal and its local Policy cleanup share one atomic `commit`; `save` failure does not publish new authority. A changed attachment or trust cannot inherit unrelated authority. Consumer deletion cleanup uses the signed notification and complete-inventory reconciliation defined by Wire v4.

For the target standalone Gate trust journey, the Desk host obtains and verifies candidate identity and fresh possession evidence, presents the Gate fingerprint and obtains Person approval before invoking `trustGate`. Core owns the resulting local public-key record and its removal; an Office-provided address cannot invoke this capability or control the record. An existing matching key is idempotent, while removal eliminates applicable local Policies without transferring authority. Browser evidence delivery and view coordination belong to the host. The selected design uses one Core in the iframe and a separate view over a direct channel; no second in-memory Core writes the installation. Existing serialized commit and execution checks remain the authority boundary. Core's setup capability alone does not implement the journey; see the [standalone protocol](https://github.com/flancer32/pde-skill/blob/main/skills/pde-skill/references/protocols/desk-standalone-trust.md).

`detach` is a Desk-owned local authority operation; a remote Office's local record deletion or channel close does not call it and is not proof of Desk-side trust revocation. Any future Person-facing Desk administration wrapper must authenticate and authorize its own action and confirm the Core result. Reattachment after Office-local removal requires a new approved establishment; retained Desk state alone cannot reconstruct the Office record.

## Integration Change Boundary

Record new architectural integrations explicitly before implementation and preserve the public contract and responsibility boundaries described above. Surface conflicts with [product scope](../product/overview.md) rather than silently expanding it.


## Target Gate origin association

The version-3 `gateOrigins` state and `trustGate(publicJwk, {origin})` / `removeGate(gate)` behavior are implemented in Core: origin mapping and trust changes use its serialized commit. Old state without mappings remains valid without inferring origins; loading validates exact HTTPS origins, unique mappings and referenced Gate identities. One-argument trust remains supported. Key and mapping changes, trust removal and associated local Policy cleanup are serialized together; failed saves do not publish partial state. The browser host supplies verified evidence and Person approval; Core's capability alone does not implement or qualify the browser trust journey. See the [standalone protocol](https://github.com/flancer32/pde-skill/blob/main/skills/pde-skill/references/protocols/desk-standalone-trust.md#evidence-and-trust).
