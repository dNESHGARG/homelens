# Client / host architecture

## First-class target
ChatGPT is canonical. Deliver a working ChatGPT app with MCP tools and interactive widgets. No client-neutral lowest-common-denominator design may weaken it.

## Interfaces
`HostAdapter` handles host-specific UI messaging, tool invocation, resource rendering, selected-item changes and capability detection. Keep the core, data and ranking independent of the host.

## Initially
- `clients/chatgpt`: primary implementation and presentation entry.
- `clients/claude`: separate module/entry, may initially compose the same shared React components, **not** a second independently maintained copy.
- `packages/ui`: host-independent UI primitives. Optional per-host overrides belong in client directories.

## Evolution
New host changes should not require changes to ChatGPT-specific code. A shared component change can affect both clients; use contract/regression tests and override only genuine host differences. MCP tool compatibility is not a blanket promise of identical embedded-UI behavior.

## v1 acceptance
Demonstrate in ChatGPT first. Document Claude compatibility as architected unless separately verified.