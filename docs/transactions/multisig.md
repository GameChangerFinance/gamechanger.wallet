# [Transactions](README.md) / Multi-signatures

## Introduction

**GameChanger Wallet** allows you to handle transactions that requires multiple key signatures from different users, services or dapp wallets for all **spend**,**mint**,**reward** and **cert** features.

[Unimatrix Sync Library](https://github.com/GameChangerFinance/unimatrix), **Roundtable** and **manual** transaction key witness sharing **[signTxs](https://wallet.gamechanger.finance/doc/api/v2/signTxs.html) plugins** allow users to sign transactions almost without noticing a multi-signature scenario is involved. 

In addition to building transactions with manually-defined multi-signature features, you can leverage on [Workspaces](../workspaces/overview.md) to help you create seamless transactions between personal wallet and multisig wallet users (script-based addresses).

Go to [Multisig Workspaces and Seamless Transactions](../workspaces/multisigs.md) to learn more about it.


## Remote co-signing with Unimatrix Sync

Use Unimatrix Sync when a user and a remote signer need to sign the same
transaction during one script execution. Each signer keeps their own signing key
and shares a transaction witness.

For example you can reuse the [Unimatrix Live Demo](https://unimatrix-live-demo.netlify.app/):

1. In `buildTx`, you can list the required payment key hashes under
   `tx.requiredSigners`, or let the other peers infer the required ones.
2. In `signTxs`, add a `multisig` plugin entry with `"kind": "Unimatrix"`. Pass
   the transaction from `buildTx` to `signTxs`.
3. Open the [Unimatrix Live Demo](https://unimatrix-live-demo.netlify.app/) to try
   the two roles on Preprod. Use the **Signing Bot** for an automated co-signer
   or the **Passive listener** to review an announced transaction and sign it
   manually from a second wallet.
4. Review the transaction on each signing side. Submit it once all the required
   witnesses have been collected.

The [Unimatrix and Roundtable example](../../examples/Multisig%20using%20Unimatrix%20and%20Roundtable.md)
shows the required signer configuration and Unimatrix options for sharing a
transaction or announcing its hash. Replace the example key hashes with the
payment key hashes of your own test wallets.

Previous: [Smart Contracts](smart-contracts.md) |  Home: [General Documentation](../README.md)