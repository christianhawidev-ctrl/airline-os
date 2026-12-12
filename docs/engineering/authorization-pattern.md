# Protected domain API authorization pattern

**Status:** foundation implemented; this is not a claim that all domain APIs or portal pages are protected.

## Required route shape

Every domain handler must obtain the audience-specific opaque session cookie on the server, resolve resource identifiers from the URL/body only as selectors, and pass a **server-owned literal permission** to `authorizeResource` before reading or mutating domain data. The browser must never choose the tenant, realm, role, capability, assurance level, or ownership subject. A permission string originating in a request is not acceptable.

Example (read-only route):

```ts
const decision = await authorizeResource(pool, {
  token: sessionCookie,
  portal: 'firm',
  resourceId: params.resourceId,
  permission: 'firm.resource.read', // code constant, never request input
});
if (!decision.allowed) return mapAuthorizationFailure(decision);
// Fetch data only through the authorized tenant/resource binding.
```

The current reference implementation is `apps/web/src/app/api/v1/portals/[portal]/resources/[resourceId]/route.ts`; the decision service is `packages/identity/src/authorization.ts`. It checks the live session and account epoch, tenant status, active realm-matched membership, a current role-permission grant, customer ownership, distinct ADMIN/SYSTEM authority, privileged assurance and writes an allow/deny audit decision. Missing context denies. Do not use the response's `tenantId` as a substitute for a resource-scoped query; domain SQL must constrain both resource ID and the server-returned authorized tenant in the same transaction as the operation.

## Mutations and advanced decisions

For mutations, execute authorization and the data change in one database transaction; re-check state at commit-sensitive points. If the helper is called in a separate transaction, membership/resource state can change between authorization and mutation (TOCTOU). Add locking or a transaction-aware helper before implementing a write route. Filter sensitive fields before serialization, caching, exports, or logs. Child resources must be joined through their authorized parent tenant. Record the business action separately from the authorization decision.

ADMIN and SYSTEM use separate realm-bound sessions and separate rows in `privileged_authority`. ADMIN requires a session whose server-side assurance is MFA or phishing-resistant. SYSTEM requires phishing-resistant assurance. No current login flow issues privileged sessions or MFA assurance; these paths are intentionally fail-closed absent trusted provisioning and verification.

## Review checklist

- Direct request without a cookie: 401; malformed, expired, revoked, wrong-realm or stale-epoch session: deny.
- Unknown resource and inactive tenant: deny without leaking sensitive resource details.
- Cross-tenant ID substitution and owner substitution: deny.
- Missing, expired, revoked membership, role or permission: deny on the next operation.
- ADMIN cannot inherit SYSTEM authority; privileged assurance is verified server-side.
- Every decision is audited. Audit failure is an operation failure, not permission to continue.
- Tests exercise direct HTTP requests and PostgreSQL state, not only client-side visibility.
- Any alternate pattern requires a recorded security review and equivalent database-backed negative tests.

## Known gaps

Membership administration services and a local-only POST API now provide email-bound invitations, verified acceptance, cancellation, suspension/revocation, non-sensitive role and permission assignment/revocation, and audit events. These changes are re-read on the next authorization decision. Sensitive role changes are denied rather than silently assigned. However, there are not yet domain data routes, transactionally coupled authorization/mutation helpers, a complete approval workflow for elevated roles, department editing or membership transfer, privileged appointment/recovery workflows, MFA, or recovery. Existing `/admin`, `/system`, `/firm`, `/worker` and `/customer` pages remain denied by `apps/web/src/proxy.ts`. Keep them closed until their actual data operations satisfy this pattern.