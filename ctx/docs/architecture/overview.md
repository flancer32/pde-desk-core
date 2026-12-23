# Desk Core Architecture

- Path: `ctx/docs/architecture/overview.md`
- Template Version: `20260702`
- Changed: `20261223`

Apply the canonical [owner-controlled threat governance](https://github.com/flancer32/pde-skill/blob/main/skills/pde-skill/references/threat-governance.md).

`src/Desk.mjs` is the single authored behavior owner. `createDesk` accepts injected Wire, persistent identity, ResourceAdapters, initial Default Exposition and committed state/save capability. The default TeqFW factory selects the same behavior through the host's Options contract. No DOM, IndexedDB, Node transport, mobile lifecycle or clock implementation enters Core. Identity has independent `deskId` UUID and signing key identity.

One Office attachment owns its route, label, optional pinned Office public key and Default Exposition independently of Gate connections. `attach` can record a key during Person-approved setup; `bindOfficeKey` can pin the first key for a legacy attachment, but rejects replacement. A current attachment without a key needs explicit host approval before a key is bound. The target transition preserves Desk state and records subsequent removals; the canonical Desk-store-only legacy exception applies when earlier removal history is irretrievable. The browser host must establish fresh mutual proof before opening the corresponding communication.

The first valid signed Discovery or Invocation initializes a missing Gate/Account/Consumer/Office/Desk relationship and Policy from current Default Exposition. Repeated requests preserve existing Policy; removing or restoring Gate Permission does not reset it. Desk Policy edits independently govern Operations; Discovery obtains current exposure on demand without synchronization.

Discovery diagnostics distinguish admission from response construction, Wire validation and signing. Correlate them to the request and report outcome, duration, available Operation counts and a bounded safe cause code at the failing boundary. Do not report admission as a delivered response. Do not log credentials, signed content, definitions, provider payloads or unredacted remote errors.

Core preserves the complete Desk-owned Operation identifier, including dots, consistently in registration, Discovery, Policy and Invocation. Identity remains unique within the Desk. Core matches Policy by the exact identifier and never automatically copies Policy from old underscore codes to new identifiers. The Desk Resource mapping owns semantic continuity and must fail closed when semantics have changed or cannot be verified. Existing Policy remains bound to its original identifier and authority.

Gate trust removal or Office detachment prevents new local execution and cannot let a later reattachment inherit unrelated authority. Desk validates signature, context, trust, attachment and current Policy before Resource initiation. It supplies the executor a frozen Invocation ID and authenticated `gateId`, `accountId` and `consumerId`; Resource-specific policy remains with the adapter. Removing a Consumer at Gate physically deletes Gate authority; The initiating Office relays a signed deletion notice to a reachable Desk; unavailable Desk relationships are removed manually later. Missing Gate Permission alone does not justify Policy cleanup.

Desk persists its installation UUID independently of any storage identity. The Policy association uses authenticated external Gate, Account and Consumer identifiers plus the local Office/Desk attachment scope. There is no Gate FK in the Desk store and no public Policy UUID requirement. A host introducing local surrogate entities follows the [PDE storage identity contract](https://github.com/flancer32/pde-skill/blob/main/skills/pde-skill/references/contracts/identity-topology.md#storage-identity).

The target requires coordinated Wire v4, live Discovery and scoped deletion; current runtime behavior is not evidence of target implementation. Gate owns Consent finalization and shared authorization coordination; Desk owns local Policy and execution.

## Architecture Boundary and Navigation

Architecture realizes the [product scope](../product/overview.md) without redefining it. Read [integration](integration.md) for contracts and ownership and [decisions](decisions.md) for durable choices and tradeoffs; [environment](../environment/overview.md) and [code](../code/overview.md) refine execution and implementation. Human direction and agent refinement use these documented boundaries. Surface product gaps and architectural drift instead of inventing product meaning.

## Core in the Desk lifecycle

The host initializes the Desk's installation, persistent state, Core and available Resource adapters before administration, attachment or Consumer activity. Core initialization is not Resource configuration, an active Office channel, a Gate connection or Consumer authorization. An initialized Desk may have no relationships; persisted attachments and trust are durable state distinct from live authenticated channels. Authorized execution still requires the applicable authenticated relationships and current Policy checks. Resource configuration and failure remain Resource-owned and must not invalidate unrelated Core identity, authority state or channels where feasible. The [canonical Desk lifecycle](https://github.com/flancer32/pde-skill/blob/main/skills/pde-skill/references/components/desk.md#initialization-and-independent-activities) governs the full host lifecycle; this package alone does not implement it.

Core owns the domain meaning of the installation's set of Office attachments, Gate trust and Account-scoped access relationships, independently of any presentation. It has no dependency on a Presentation Context, DOM, iframe or tab; the host projects available relationships into UI under the applicable authority checks. The [canonical browser model](https://github.com/flancer32/pde-skill/blob/main/skills/pde-skill/references/experience/desk.md#browser-presentation-context) does not add UI modes to Core.
