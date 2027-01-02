// Minimal ambient types so the repo-wide `tsc --noEmit` passes without @cloudflare/workers-types.
interface DurableObjectState {
  storage: unknown;
}

declare module 'cloudflare:workers' {
  export class DurableObject {
    constructor(ctx: DurableObjectState, env: unknown);
    protected ctx: DurableObjectState;
  }
}
