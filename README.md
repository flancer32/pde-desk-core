# PDE Desk Core

Portable current PDE v3 Desk decisions, reused by Browser, Node.js and mobile applications.

```js
import {createDesk} from '@flancer32/pde-desk-core';
const desk = createDesk({wire, identity, adapters, defaultExposition: ['call'], state, save});
await desk.attach({office, desk: 'echo', label: 'Echo'}); // Person-approved setup
await desk.trustGate(gatePublicJwk);                     // independently reviewed key
const delivery = {office, desk: 'echo', communication}; // authenticated runtime binding
desk.openCommunication(delivery);
const result = await desk.receive(compactGateRequest, delivery);
```

The signing identity includes a persistent Desk UUID as `deskId`. Runtime owns key custody, storage and transport. Core owns attachments, enrollment, copied initial Policies, current local authorization, replay rejection and execution evidence. The host protects setup and administrative methods; they are not remote request handlers. Resource adapters receive only arguments and an Invocation ID.

`npm test`, `npm run typecheck`, `teqfw-platform .` and `teqfw-esm-validator src` verify current contracts. Development dependencies use coordinated sibling checkouts; no sibling source imports are public interfaces. No legacy protocol compatibility applies.
