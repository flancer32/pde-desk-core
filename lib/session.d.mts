export function deskHandshake({ security, checkHandshakeContext, limits, tuple, sample, applicable, maxAgeMs, rules, bounds, identity, adapters, initialGrants, relationship, onRevoke, onSnapshot, onAcceptance }: {
    relationship?: any;
    onSnapshot?: ((record: any) => Promise<void>) | null;
    onAcceptance?: ((record: any) => Promise<void>) | null;
    onRevoke?: (() => Promise<void>) | null;
    security: any;
    checkHandshakeContext: any;
    limits: any;
    tuple: any;
    sample: any;
    applicable?: () => boolean;
    maxAgeMs?: number;
    rules: any;
    bounds?: any;
    identity: any;
    adapters: readonly import('@flancer32/pde-desk-api').ResourceAdapter[];
    initialGrants: readonly string[];
}): Promise<Readonly<{
    publicJwk: any;
    thumbprint: any;
    privateExtractable: any;
    readonly phase: string;
    readonly mode: string;
    relationship(): any;
    readonly executionCount: number;
    readonly evidence: any;
    revokeOperation(code: string): Promise<void>;
    invocation(compact: any): Promise<any>;
    invalidate(): void;
    hello(compact: any, selectedGateJwk: any): Promise<Readonly<{
        gate: any;
        gateJwk: any;
        establishment: any;
    }>>;
    approve(): Promise<any>;
    approveMount(): Promise<any>;
    acceptance(): Promise<any>;
    publication(): Promise<any>;
    confirm(compact: any): Promise<any>;
}>>;

export function validateRelationship(options: any): Promise<any>;
