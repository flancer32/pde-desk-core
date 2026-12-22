import type {ResourceAdapter} from '@flancer32/pde-desk-api';
import '@flancer32/pde-wire';
export type Identity = {id:string; deskId:string; publicJwk:JsonWebKey; privateKey:CryptoKey};
export type Delivery = {office:string; desk:string; communication:string};
export type DeskOptions = {wire:any; identity:Identity; adapters:readonly ResourceAdapter[]; defaultExposition?:string[];
    state?:any; save?:(state:any)=>Promise<void>; dispatchOperation?:(input:{operation:ResourceAdapter['operations'][number];
        arguments:import('@flancer32/pde-desk-api').JsonValue;executionContext:import('@flancer32/pde-desk-api').ExecutionContext;
        delivery:Delivery})=>Promise<import('@flancer32/pde-desk-api').ExecutionResult> | import('@flancer32/pde-desk-api').ExecutionResult; logger?:any};
export type GateTrustOptions = {origin?:string; expectedAttachment?:{office:string;desk:string;relationshipRevision:number};
    /** Snapshot captured before Person approval; the serialized commit must still match its Gate history. */
    expectedGateState?:{gates:unknown[];gateHistory:unknown[];gateOrigins:unknown[]}; confirmed?:boolean; validateCurrent?:()=>boolean};
/** Local enrollment is not evidence that Gate OAuth is active. */
export type PolicyContext = {deskId:string; gate:string; account:string; office:string; desk:string; consumer:string};
export type DisplayMetadata = {source:'office-channel';observedAt:number};
export type OfficeMetadata = DisplayMetadata & {gate:string;account:string;office:string;officeCode:string};
export type ConsumerMetadata = DisplayMetadata & {name:string|null};
export type ConsumerPolicy = {context:PolicyContext; deskLabel:string; officeName?:string; consumerName?:string|null;
    officeMetadata?:OfficeMetadata; consumerMetadata?:ConsumerMetadata; enrollmentStatus:'enrolled';
    gateOAuthStatus:'unknown'; policy:string[]};
export interface DeskService {
    readonly deskId:string; readonly publicJwk:JsonWebKey; snapshot():any;
    replaceAdapters(adapters:readonly ResourceAdapter[]):void;
    attach(input:{office:string;desk:string;label:string;officePublicJwk?:JsonWebKey;expectedAttachmentRevision?:number;validateCurrent?:()=>boolean;defaultExposition?:string[]}):Promise<number>;
    replaceAttachment(input:{office:string;desk:string;label:string;origin:string;officePublicJwk:JsonWebKey;expectedRelationshipRevision:number;confirmed?:boolean;validateCurrent?:()=>boolean}):Promise<number>;
    /** Bind an authenticated Office key to a legacy relationship that has no saved key; never replaces a pin. */
    bindOfficeKey(office:string,officePublicJwk:JsonWebKey,relationshipRevision:number,validateCurrent?:()=>boolean):Promise<number>;
    detach(office:string,options?:{expectedRelationshipRevision?:number}):Promise<any>; trustGate(publicJwk:JsonWebKey,options?:GateTrustOptions):Promise<string>; removeGate(gate:string):Promise<any>;
    setDefaultExposition(office:string,codes:string[],guard:{expectedRelationshipRevision:number;expectedDefaultExposition:string[]}):Promise<any>;
    /** Detached local enrollments; does not establish Gate OAuth activity or confer authority. */
    listConsumerPolicies():ConsumerPolicy[];
    /** Save only if the selected enrollment still has the expected effective Policy. */
    updateConsumerPolicy(context:PolicyContext,expected:string[],codes:string[],expectedRelationshipRevision?:number):Promise<void>;
    /** Retain descriptive Office/Consumer observations for existing relationships on the current authenticated channel. */
    updateRelationshipMetadata(input:{delivery:Delivery;gate:string;account:string;office:string;desk:string;deskId:string;
        officeCode?:string;officeObservedAt?:number;consumers?:{consumer:string;name:string|null;observedAt:number}[]}):Promise<{updatedConsumers:number;updatedOffice:boolean}>;
    removeConsumer(context:PolicyContext):Promise<any>; openCommunication(delivery:Delivery):void;
    activateCommunication(delivery:Delivery,options:{expectedRelationshipRevision:number;validateCurrent?:()=>boolean;publish:()=>any}):Promise<any>;
    closeCommunication(delivery:{office:string;communication:string}):void;
    receive(compact:string,delivery:Delivery):Promise<string|undefined>;
}
export declare function createDesk(options:{wire:any}):(options:Omit<DeskOptions,'wire'>)=>DeskService;
export default function Desk(options:{wire:any}):(options:Omit<DeskOptions,'wire'>)=>DeskService;
declare global {
    type Pde_Desk_Core_Options = DeskOptions;
    type Pde_Desk_Core_CreateDesk = (options:Omit<DeskOptions,'wire'>)=>DeskService;
    type Pde_Desk_Core_Identity = Identity;
    type Pde_Desk_Core_GateTrustOptions = GateTrustOptions;
    type Pde_Desk_Core_PolicyContext = PolicyContext;
    type Pde_Desk_Core_Codes = string[];
    type Pde_Desk_Core_Delivery = Delivery;
    type Pde_Desk_Core_Adapters = readonly ResourceAdapter[];
    type Pde_Desk_Core_Save = (state:any)=>Promise<void>;
    type Pde_Desk_Core_DispatchOperation = NonNullable<DeskOptions['dispatchOperation']>;
    type Pde_Desk_Core_AsyncAction = () => Promise<any>;
    type Pde_Desk_Core_MessagePromise = Promise<string|undefined>;
    type Pde_Desk_Core_Action = (state:any)=>any;
    type Pde_Desk_Core_Channel = {communication:string; desk:string; state:'open'|'replacing'|'detaching'};
    type Pde_Desk_Core_Service = DeskService;
    type Pde_Desk_Core_Desk = ReturnType<typeof import('./src/Desk.mjs').default>;
    type Pde_Desk_Core_Desk__createDesk = typeof import('./src/Desk.mjs').createDesk;
    type Pde_Desk_Core_PackageInfo = import('./src/PackageInfo.mjs').default;
    type Pde_Desk_Core_PackageInfo__Class = typeof import('./src/PackageInfo.mjs').default;
}
