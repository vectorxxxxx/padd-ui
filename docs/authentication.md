**Sign-In & Authentication (PADD)**

- **Purpose**: describes what "sign-in" means for users, how the app uses identity, and how protected actions and data are gated.

**What Sign-In Means**
- **Signed-in identity**: When a user signs in (email/password or supported social login), the app knows the user's Firebase UID and profile (name/avatar) and shows it in the UI where relevant.
- **Persistent session**: The session persists across page reloads until the user explicitly logs out.

**What the App Does With That Identity**
- **Tie actions to a person**: Any user-scoped actions (create vault, open mock position, manage portfolio) are recorded and requested using the user's Firebase UID.
- **UI personalization**: The app shows or hides controls depending on the signed-in account (e.g., a `My Positions` view for the active user; creator/engine controls only visible to authorized accounts).

**How Protected Actions Are Gated**
- **Check sign-in first**: When the user triggers a data-changing action (e.g., "Open Position", "Deposit to Vault"), the UI first ensures the user is signed in.
- **Attach proof**: If signed in, requests supply the user's Firebase ID token (commonly in `Authorization: Bearer <idToken>`). The backend or security rules verify the token.

**Database Rules & Scope**
- **Personal data**: Items that belong to a user (their positions, simulated balances) may only be created/updated by that user while signed in.
- **System data**: Shared/system data (vault totals, fee accruals, global price cache) is read-only for normal users; only privileged services or roles should update these.
- **Separation of concerns**: Personal activity is separated from system state to prevent tampering with shared numbers.

**Roles and Elevated Permissions**
- **Role-based controls**: Some accounts (vault creators, engine/keeper roles) have extra UI controls (e.g., "Create PADD", "Settle Vault").
- **Visibility & enforcement**: Regular users do not see these controls. The backend and rules must also block requests from non-privileged accounts even if they attempt them.

**Typical Session Lifecycle**
- **Sign-in once**: User signs in and remains authenticated while navigating.
- **Protected action while signed-out**: The UI prompts the user to sign in.
- **Token refresh**: ID tokens are refreshed silently when they expire; if refresh fails the user is asked to re-authenticate.
- **Sign-out**: On logout the app clears sensitive UI state and returns to a public view.

**Error & Safety Behavior**
- **Friendly errors**: If the user lacks permission for an action, show a clear message rather than failing silently.
- **Network/session issues**: Surface a retry or re-authentication prompt when network or session problems occur.
- **Data safety**: Items belonging to other users are never shown as editable; actions are recorded under the signed-in user's UID for auditability.

**Developer Notes / Implementation Checklist**
- **Client**:
  - Use Firebase Authentication in `padd-ui` to sign in users and keep the session (see `providers/WalletProvider.tsx` for provider pattern).
  - Attach the Firebase ID token to requests that need authorization, e.g., set header `Authorization: Bearer <idToken>`.
- **Server**:
  - Verify incoming ID tokens using the Firebase Admin SDK or the proper verification middleware before allowing user-scoped writes.
  - Enforce role checks server-side for privileged actions even if the UI hides controls.
- **Database rules**:
  - Personal records should have rules that only allow writes when `request.auth.uid == resource.data.ownerUid` (or equivalent).
  - System collections should deny writes from non-service accounts.

**Why This Matters for PADD**
- **Privacy & correctness**: Keeps personal mock balances and positions separate from shared state (vaults/prices).
- **UI integrity**: Shows appropriate controls to the right users and avoids accidental or malicious edits.
- **Traceability**: Every action can be attributed to a signed-in user, which helps with audits, leaderboards, and support.

**Where to Look**
- Client auth provider: `padd-ui/providers/WalletProvider.tsx`.
- Server token verification: see server-side auth middleware or `server/*` where Firebase Admin SDK is used.

**Next steps (optional)**
- Add example snippets showing how to attach ID token on the client and verify on the server.
- Add a link to this doc from `padd-ui/README.md`.
