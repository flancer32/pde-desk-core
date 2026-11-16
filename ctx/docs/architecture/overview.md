# Desk Core Architecture

- Path: `ctx/docs/architecture/overview.md`
- Template Version: `20260702`
- Changed: `20261111`

`src/Desk.mjs` is the single authored behavior owner. `createDesk` accepts injected Wire, persistent identity, ResourceAdapters, initial Default Exposition and committed state/save capability. The default TeqFW factory selects the same behavior through the host's Options contract. No DOM, IndexedDB, Node transport, mobile lifecycle or clock implementation enters Core. Identity has independent `deskId` UUID and signing key identity.

One Office attachment owns its route, label, optional pinned Office public key and Default Exposition independently of Gate connections. `attach` can record a key during Person-approved setup; `bindOfficeKey` can pin the first key for a legacy attachment, but rejects replacement. Old attachment records without a key remain loadable and need explicit host approval before a key is bound. The browser host must establish fresh mutual proof before opening the corresponding communication.

Each Gate/account/access/Office enrollment copies that attachment's Default Exposition into its initial Policy. Later changes do not silently widen existing Policies. Desk-local edits/removal need no Gate call. Persistent records and ephemeral channels are separate.

Removing Gate trust marks every enrollment under that Gate removed in the same serialized state commit. Re-trusting the same key does not clear these tombstones, and replaying the old enrollment message returns a refused result instead of its cached earlier success. Detaching an Office also retains its removed enrollment identities, so reattachment cannot reactivate them. Receive captures the current immutable state before asynchronous signature verification and rejects if a state commit changes it; enrollment checks the same state again inside the serialized commit. Invocation rechecks state, channel, trust, enrollment and Operation Policy immediately before executor initiation. The executor receives a frozen context containing the Invocation ID and the authenticated Gate, Account and Consumer Access identifiers from the verified Wire context; Resource-specific argument and target authorization belongs to the Resource.

This Core does not implement the full canonical Consumer Access activation protocol: `access.enroll` creates a local record when received from a trusted Gate and the attachment is applicable. Pending identity activation across every selected Desk and Person approval belong to surrounding Gate/Office flows and are not verified by this package.

## Architecture Boundary and Navigation

Architecture realizes the [product scope](../product/overview.md) without redefining it. Read [integration](integration.md) for contracts and ownership and [decisions](decisions.md) for durable choices and tradeoffs; [environment](../environment/overview.md) and [code](../code/overview.md) refine execution and implementation. Human direction and agent refinement use these documented boundaries. Surface product gaps and architectural drift instead of inventing product meaning.

## Core in the Desk lifecycle

The host initializes the Desk's installation, persistent state, Core and available Resource adapters before administration, attachment or Consumer activity. Core initialization is not Resource configuration, an active Office channel, a Gate connection or Consumer authorization. An initialized Desk may have no relationships; persisted attachments and trust are durable state distinct from live authenticated channels. Authorized execution still requires the applicable authenticated relationships, enrollment and current Policy checks. Resource configuration and failure remain Resource-owned and must not invalidate unrelated Core identity, authority state or channels where feasible. The [canonical Desk lifecycle](https://github.com/flancer32/pde-skill/blob/main/skills/pde-skill/references/components/desk.md#initialization-and-independent-activities) governs the full host lifecycle; this package alone does not implement it.

Core owns the domain meaning of the installation's set of Office attachments, Gate trust and Account-scoped access relationships, independently of any presentation. It has no dependency on a Presentation Context, DOM, iframe or tab; the host projects available relationships into UI under the applicable authority checks. The [canonical browser model](https://github.com/flancer32/pde-skill/blob/main/skills/pde-skill/references/experience/desk.md#browser-presentation-context) does not add UI modes to Core.
