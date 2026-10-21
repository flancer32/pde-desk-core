export function deskHandshake({ security, checkHandshakeContext, limits, tuple, sample, applicable, maxAgeMs, rules, bounds, identity, resource }: {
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
    resource: any;
}): Promise<Readonly<{
    publicJwk: any;
    thumbprint: any;
    privateExtractable: any;
    readonly phase: string;
    readonly executionCount: number;
    readonly evidence: any;
    revokeCall(): void;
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
