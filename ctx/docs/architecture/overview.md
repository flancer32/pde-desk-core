# Desk Core Architecture

- Path: `ctx/docs/architecture/overview.md`
- Template Version: `20260702`
- Changed: `20261125`

Apply the canonical [owner-controlled threat governance](https://github.com/flancer32/pde-skill/blob/main/skills/pde-skill/references/threat-governance.md).

`src/Desk.mjs` is the single authored behavior owner. `createDesk` accepts injected Wire, persistent identity, ResourceAdapters, initial Default Exposition and committed state/save capability. The default TeqFW factory selects the same behavior through the host's Options contract. No DOM, IndexedDB, Node transport, mobile lifecycle or clock implementation enters Core. Identity has independent `deskId` UUID and signing key identity.

One Office attachment owns its route, label, optional pinned Office public key and Default Exposition independently of Gate connections. `attach` can record a key during Person-approved setup; `bindOfficeKey` can pin the first key for a legacy attachment, but rejects replacement. Old attachment records without a key remain loadable and need explicit host approval before a key is bound. The browser host must establish fresh mutual proof before opening the corresponding communication.

Each Gate/Account/Consumer/Office/Desk enrollment initializes a new Policy from the attachment's Default Exposition. Repeated Consent for the same Consumer and trusted attachment preserves that Policy; removing or restoring Gate Permission does not delete, reset or require reconfirmation of it. Desk Policy edits independently govern Operations and send current complete signed exposure snapshots through Office to Gate on both additions and removals. Reconnect refresh follows canonical Wire v4; the Gate catalog is descriptive.

Gate trust removal or Office detachment prevents new local execution and cannot let a later reattachment inherit unrelated authority. Desk validates signature, context, trust, attachment and current Policy before Resource initiation. It supplies the executor a frozen Invocation ID and authenticated `gateId`, `accountId` and `consumerId`; Resource-specific policy remains with the adapter. Removing a Consumer at Gate physically deletes Gate authority; Desk receives a signed deletion notice or on reconnect reconciles against an authenticated complete Consumer inventory scoped to the trusted Gate/Account/attachment. Partial inventories and missing Gate Permissions cannot justify Policy cleanup. New enrollment racing with reconciliation is protected by the canonical Wire candidate-set and commit-confirming refresh rules.

Desk persists its installation UUID independently of any storage identity. The Policy association uses authenticated external Gate, Account and Consumer identifiers plus the local Office/Desk attachment scope. There is no Gate FK in the Desk store and no public Policy UUID requirement. A host introducing local surrogate entities follows the [PDE storage identity contract](https://github.com/flancer32/pde-skill/blob/main/skills/pde-skill/references/contracts/identity-topology.md#storage-identity).

The target requires coordinated Wire v4, Policy synchronization and cleanup; current runtime behavior is not evidence of target implementation. Gate owns Consent finalization and shared authorization coordination; Desk owns local Policy and execution.

## Architecture Boundary and Navigation

Architecture realizes the [product scope](../product/overview.md) without redefining it. Read [integration](integration.md) for contracts and ownership and [decisions](decisions.md) for durable choices and tradeoffs; [environment](../environment/overview.md) and [code](../code/overview.md) refine execution and implementation. Human direction and agent refinement use these documented boundaries. Surface product gaps and architectural drift instead of inventing product meaning.

## Core in the Desk lifecycle

The host initializes the Desk's installation, persistent state, Core and available Resource adapters before administration, attachment or Consumer activity. Core initialization is not Resource configuration, an active Office channel, a Gate connection or Consumer authorization. An initialized Desk may have no relationships; persisted attachments and trust are durable state distinct from live authenticated channels. Authorized execution still requires the applicable authenticated relationships, enrollment and current Policy checks. Resource configuration and failure remain Resource-owned and must not invalidate unrelated Core identity, authority state or channels where feasible. The [canonical Desk lifecycle](https://github.com/flancer32/pde-skill/blob/main/skills/pde-skill/references/components/desk.md#initialization-and-independent-activities) governs the full host lifecycle; this package alone does not implement it.

Core owns the domain meaning of the installation's set of Office attachments, Gate trust and Account-scoped access relationships, independently of any presentation. It has no dependency on a Presentation Context, DOM, iframe or tab; the host projects available relationships into UI under the applicable authority checks. The [canonical browser model](https://github.com/flancer32/pde-skill/blob/main/skills/pde-skill/references/experience/desk.md#browser-presentation-context) does not add UI modes to Core.
