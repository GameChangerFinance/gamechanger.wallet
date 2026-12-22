# GCScript DSL + GameChanger Wallet Documentation

Docs, examples and resources of GCScript DSL, an intent-based scripting language for developing on Cardano and other ecosystems. Documentation covers examples with its first implementation on GameChanger Wallet for Cardano Blockchain.

[![Hits](https://hits.sh/github.com/GameChangerFinance/gamechanger.wallet.svg?extraCount=1000)](https://hits.sh/github.com/GameChangerFinance/gamechanger.wallet/)

## GCScript DSL : Intent-based, low-code programming

[![GCScript DSL](img/editor-screenshot.png)](docs/README.md)


**GCScript DSL is an intent-based, JSON-based language for describing workflows.** Mainly applied for web3 ecosystems, applications express actions—such as sending assets, minting tokens, interacting with smart contracts, or requesting wallet data—and the wallet executes them according to permissions and user approval. Originally implemented in **GameChanger Wallet** for **Cardano**, its design is not exclusive to one wallet or blockchain.

Built for interoperability, GCScript can be generated and exchanged by virtually any programming language or platform, including through URLs and QR codes. GCScript and its companion Inline Scripting Language (ISL) are deliberately **not Turing complete**, supporting deterministic evaluation, inspectable workflows, and security through constrained execution. Use them to build payments, DeFi integrations, onboarding flows, and composable wallet operations across websites, applications, devices, and AI agents.

### Documentation

- [Transactions / Quick Start](docs/transactions/quick-start.md): A simple payment dapp
- ⭐ [100+ basic example dapps](examples/README.md)
- [General Documentation](docs/README.md): Universal Dapp Connector, GCScript DSL, ISL, Transactions, Workspaces and more. **HTML version[ here](https://gamechangerfinance.github.io/gamechanger.wallet/)**
- [Language Reference (API docs)](https://wallet.gamechanger.finance/doc/api/v2): GCScript and ISL reference documentation

### Main Tools

- ⭐ [GCScript DSL skill for AI Agents](https://github.com/GameChangerFinance/gcscript-dsl-skill): Turn your agent into an GCScript DSL expert. Implement intent-based solutions for Cardano and other ecosystems even on game engines, paper, screens and hardware devices, and on any programming language and platform. Installing dependencies is not required in order to generate code and integrate.
- [GCScript Studio IDE](https://gamechangerfinance.github.io/gcscript-studio/): Browser IDE for GCScript DSL. Write or edit 100+ examples. Explore as code, nodes, or blocks. Build multi-file projects. Run it in GameChanger Wallet or your wallet of choice. No installation required.
- [NPM lib + CLI: @gamechanger-finance/gc)](https://www.npmjs.com/package/@gamechanger-finance/gc): Typescript library + CLI. Builds and validates GCScript DSL. Outputs URL, QR integrations and auto-generates dapps and backend code in HTML, React, ExpressJs.
- [GCScript DSL MCP](docs/tools/agents.md): Connect an agent to GCScript DSL documentation and language reference, code validation, and tools that generate wallet links, QR codes, dApp boilerplates, browser E2E testing and wallet-dapp automation and editable Studio projects.



## GameChanger v2: The Cardano Meta Wallet

[![GameChanger Wallet v2](gcw-logo-300x85.png)](https://wallet.gamechanger.finance)

**GameChanger** is a very powerful, customizable, yet friendly, non custodial web light wallet. 

Since 2021 unleashes **Cardano** and **eUTXO** potential while democratizing users, developers and students access.

The smart design principles of the wallet allows you to import or connect these wallet types:
 - seed phrase
 - burner wallets
 - QR encrypted (personal and gift wallets) 
 - Ledger and Trezor hardware wallets 
 - *Lace*, *Eternl*, *Begin*, *Vespr*, any **CIP-30** or browser extension wallet
 - Shared Treasuries (script addresses)
 
And dapps, devices, users and other agents can use links and QR codes to seamlessly communicate with the wallet using intents coded in **GCScript DSL**.

**One wallet to have them all, on Desktop and Mobile, using the same intent-based dapp connector.**

### Link

🚀 Official link to access: **[ GameChanger Wallet v2](https://wallet.gamechanger.finance/)**

These networks are supported: 
- Cardano Mainnet
- Cardano Pre-Production Testnet 

*See bottom of the page for information about the now concluded Beta phase*

## Ecosystem:

### Dapps:

- [ARP Radio](https://arpradio.media/): Discover the plethora of music in the Cardano ecosystem, then purchase, play, trade, and more! Created by SudoScientist
- [Moments](https://www.adamoments.io/): Moments is a decentralized social media platform where creators capture their ideas, share freely, and lock in ownership by minting posts on Cardano. Created by our friend and cherished community member Max Van Rossem.
- [M2Tec Payments](https://payments.m2tec.nl/): POS payment request generator dapp leveraging on an GCFS on-chain open protocol ( [Code on Github](https://github.com/M2tec/gcfs-payments.m2tec.nl) )
- [Neon Soup](https://github.com/GameChangerFinance/NeonSoup): Peer-to-peer execution layer for Cardano DeFi with a deep exploration for cypherpunk values: Self-sovereign, P2P DeFi Kernel, shared liquidity, no batchers, UDC open intents, and more. In development.

### Examples and Boilerplates:
- ⭐ [Builder Fest 2026 Challenge](https://github.com/GameChangerFinance/builderfest-2026-ticket): Builder Fest 2026 Ticket Sale dapp solved on GCScript DSL intents and an HTML frontend:
    - Plutus script (validator) parametrization on user's wallets. Feature to deploy your own.
    - Query beacon tokens to get last dapp on-chain state
    - Plutus transactions using deployed validators.
    - Cryptographically-verifiable, on-chain, reusable GCScript library with GCFS. Feature to deploy your own.
    - For Cypherpunks only: bypass frontend completely and buy the ticket via QR codes, no middleman involved!
- ⭐ [100+ full open source example dapps](examples/README.md):
    - The famous examples included on [Playground, the built-in IDE of GameChanger Wallet](https://wallet.gamechanger.finance/playground)
    - GCScript DSL code
    - HTML5 frontend code using new **Official Library [@gamechanger-finance/gc](https://www.npmjs.com/package/@gamechanger-finance/gc)**, and zero custom backends!
    - HTML5 frontend code with zero external dependencies, and zero custom backends!
    - QR code dapp connectors included  
- ⭐ Examples using **Official Library [@gamechanger-finance/gc](https://www.npmjs.com/package/@gamechanger-finance/gc)**:
    - [Kitchen Sink](https://gclib-kitchen-sink.netlify.app/): URL, QR, HTML, React, ExpressJs, all output format in one example
    - [URL](https://github.com/GameChangerFinance/gamechanger/blob/master/examples/URL.txt)
    - [QR (png)](https://github.com/GameChangerFinance/gamechanger/blob/master/examples/QR.png)
    - [QR (svg)](https://github.com/GameChangerFinance/gamechanger/blob/master/examples/QR.svg)
    - [Button](https://github.com/GameChangerFinance/gamechanger/blob/master/examples/button.html)
    - [HTML5 Dapp](https://github.com/GameChangerFinance/gamechanger/blob/master/examples/htmlDapp.html)
    - [ReactJs Dapp](https://github.com/GameChangerFinance/gamechanger/blob/master/examples/reactDapp.html)
    - [ExpressJs Backend](https://github.com/GameChangerFinance/gamechanger/blob/master/examples/expressBackend.js)
- [gc-connect](https://github.com/arpradio/gc-connect): great open-dapp boilerplate to integrate UDC/GameChanger Wallet
    - Software that powers ARP Radio and Moments integrations.
    - Rich integration, pointing user directly to import/create pages for best UX 
    - Developed by SudoScientist
- [Unimatrix Live Demo](https://unimatrix-live-demo.netlify.app/): Signing Bot and Passive listener for multisig transactions on private obfuscated channels using [Unimatrix Sync](https://github.com/GameChangerFinance/unimatrix/). With **Universal Dapp Connector** it builds and signs multi-signature transactions fully on users wallets, on client-side. With 4 built-in use cases :
    - 3 transactions in 1 dapp connection call: Be sure to have more than 3 UTXOs available as you will be using GameChanger Wallet's well known multi-transaction multisig features, otherwise you will face a missing balance screen.
    - Token sale: a decentralized, backend-less, token sale with instant, in-user-wallet multisig minting
    - NFT sale: a decentralized, backend-less, NFT sale with instant, in-user-wallet multisig minting
    - Passive mode: monitor announced transactions live, letting users manually sign and share their transactions by connecting their wallets. Handy for DAOs and user groups, or single users with semi-cold wallet setups.
- [gc-contract-app](https://github.com/M2tec/gc-contract-app)
    - educational dapp by **Maarten Menheere** for **Gimbalabs** that shows how **GameChanger Wallet** is like a *PAB for the web*
    - It builds a smart contract on-the-fly using *Helios Language*, 
    - like many GC dapps it does not use backends
- [Helios Timelock](https://github.com/GameChangerFinance/cardano-gc-helios-dapp)
    - First dapp on Cardano working from hosted source code stored on-chain. 
    - **The PAB for the web:** Helios smart contract code compiled on-the-fly on GameChanger dapp connections
    - **The big picture behind GameChanger Dapps** explained on-dapp for the Cardano Community
- [Cardano-Relay](https://github.com/GameChangerFinance/cardano-relay): A Cardano IOT integration on ESP8266, a 32-bit 80 MHz microcontroller in less than 40Kb of RAM
    - a cryptographically-secured WiFi lamp control, from mobile or desktop
    - written in C/C++ and GCScript DSL
    - No middlemen. Direct device - wallet connection
    - Privacy preserving, device run a cryptographic authorization but without knowing the actual allowed user wallet 
    - CIP-8 signature flow even using Ledger Nano X to sign
    - [Announcement on X](https://x.com/GameChangerOk/status/2051667157193265572)
- [Swap Limit Order](https://github.com/AgustinBadi/GCscript-Cardano-Swap): P2P DeFi Kernel over intents with UDC + GCScript DSL.  Inspiration for [NeonSoup DEX](https://neonsoup.trade)
    - by Agustin Badi in collaboration with Adriano Fiorenza, initially made for a presentation at **Cardano Foundation Dev Office Hours**
    - **Cardano Foundation Dev Office Hours** [full video, demo at the end](https://youtu.be/_wbcrO_BaOI?si=FwNv-vxX925-7UDi)
    - [Intent on a dApp frontend](https://youtu.be/ISSW2rBgftc?si=i8SeNhVlGHhjswOF) - Short Swap Demo Video
    - 🔥 [Intent on a QR code, no need for a dApp frontend](https://youtube.com/shorts/nvAjeM2aD5Q?si=OarLnUHuuzx295GD) - Short Swap Demo Video

### Tools:
- ⭐ [GCScript DSL skill for AI Agents](https://github.com/GameChangerFinance/gcscript-dsl-skill): Turn your agent into an GCScript DSL expert. Implement intent-based solutions for Cardano and other ecosystems even on game engines, paper, screens and hardware devices, and on any programming language and platform. Installing dependencies is not required in order to generate code and integrate.
- [GCScript Studio IDE](https://gamechangerfinance.github.io/gcscript-studio/): Browser IDE for GCScript DSL. Write or edit 100+ examples. Explore as code, nodes, or blocks. Build multi-file projects. Run it in GameChanger Wallet or your wallet of choice. No installation required.
- [NPM lib + CLI: @gamechanger-finance/gc)](https://www.npmjs.com/package/@gamechanger-finance/gc): Typescript library + CLI. Builds and validates GCScript DSL. Outputs URL, QR integrations and auto-generates dapps and backend code in HTML, React, ExpressJs.
- [GCScript DSL MCP](docs/tools/agents.md): Connect an agent to GCScript DSL documentation and language reference, code validation, and tools that generate wallet links, QR codes, dApp boilerplates, browser E2E testing and wallet-dapp automation and editable Studio projects
- [Kitchen Sink](https://gclib-kitchen-sink.netlify.app/): URL, QR, HTML, React, ExpressJs, all output format in one example
- [Gift Wallet Generator](https://github.com/GameChangerFinance/gift-wallet-generator): A simple dapp to generate and fund GameChanger Gift Wallets in bulk for events, workshops and classrooms:
    - Simple frontend leveraging on GCScript DSL intents
    - Generates gift wallets in bulk using custom patterns for labels, passwords, descriptions,etc..
    - Packs outputs on a few transactions to fund them in bulk
    - Creates a special read-only workspace to monitor the generated addresses on your own mobile/desktop GameChanger wallet
    - Powering crypto events worldwide like: https://x.com/blockdev_id/status/1875363843758854462
- [Inception IDE Beta](https://inception.m2tec.nl/)
    - First stand-alone IDE for building **Cardano** dapps fully online (client side PAB)
    - in browser, no cardano-node deployment required. 
    - on-chain and off-chain code, **Helios Language**, **GCScript** and externally-built **Plutus Scripts**
    - dapp <--> wallet connections you code here can be used on your own backends and frontends
    - By **Maarten Menheere**. [Github](https://github.com/M2tec/inception)
- [M2Tec Gift Wallet Printing Tool](https://gift.m2tec.nl): Nice tool to bundle Gift Wallets as paper wallets, suitable for printing


### Special Use Cases
- M2Tec - Hardware and Software Dapps (first hardware dapps on Cardano powered by GameChanger universal dapp connector)
    - M2Tec Paypads: Payment devices for stores, with Odoo integration for ADA and native asset payments, loyalty tokens and more.
    - M2Tec Cardano Totem: The first Cardano ATM-like public terminals with built-in stake pool
- GCFS examples (GameChanger On-Chain File System): 
    - [Voting Dapp for Catalyst Proposals](https://gcvoting.netlify.app/catalyst/fund10/102594)
- DJack - Decentralized Email Inbox on Cardano: By our friend Javi Ribo 
    - powered by SSI
    - no minting required
- [DCorps - Digital Companies Registry on Cardano](https://www.lidonation.com/zh/proposals/dcorps-digital-companies-registry-registering-your-catalyst-project-on-chain-f10) (GameChanger V1)
- [Dandelion Contributor Portal](https://contrib.dandelion.link) (GameChanger V1)
- Powering crypto events worldwide, like hackathons and classrooms: https://x.com/blockdev_id/status/1875363843758854462

### Some videos and articles:
- ⭐ [Cardano Foundation Dev Office Hours](https://youtu.be/_wbcrO_BaOI?si=FwNv-vxX925-7UDi) - Building Intent-Based DApps: GCScript DSL & Universal Dapp Connector (UDC)
- 🇺🇸 [GameChanger, the metawallet for Cardano](https://youtu.be/ayx1jygG4CI?si=_GaGnbVGD-9az1Di) - English, short crash course video
- 🇪🇸 [GameChanger, the metawallet for Cardano](https://youtu.be/svNmmFwvta0?si=ALTqIKzwpnQKDQ1b) - Español, video corto intensivo
- [Do you build Web2.9 or Web3?](https://www.youtube.com/watch?v=cJjI8YBzEs4) - Workshop at UTN Buenos Aires - 30/07/2024 (spanish)
- [NFTPass RareEvo - onboarding on Cardano at scale ](https://www.youtube.com/watch?v=C96IK0qztbo)
- [GCFS - Permapinning files on Cardano forever](https://www.youtube.com/watch?v=tq3Sxuh_XGE)
- [GCFS - Fiat Payroll using Oracles](https://www.youtube.com/watch?v=AMKhjJQH6cI&t=773s) (not focused on solving scheduling!)
- [QR code payment requests - The magic behind M2Tec hardware dapps](https://www.youtube.com/watch?v=cq2YDDuao2o)
- [Is Cardano ecosystem decentralized?](https://forum.cardano.org/t/is-cardano-ecosystem-decentralized/121882)
 

## Resources
- [General Documentation](docs/README.md)
- [How to connect?](https://www.npmjs.com/package/@gamechanger-finance/gc)
- [Beta Release Notes](RELEASE.md)
- [100+ open source example dapps](examples/README.md)
- [Universal Dapp Connector documentation](DAPP_CONNECTOR.md)
- [GCScript documentation](https://wallet.gamechanger.finance/doc/api/v2)
- [Playground IDE in GameChanger Wallet ](https://wallet.gamechanger.finance/playground)
- [Catalyst](catalyst/CATALYST.md)
- [Contributing: example style guide](CONTRIBUTING.md)
- [Youtube Tutorials](https://www.youtube.com/@gamechanger.finance)
- [Discord Support](https://discord.gg/vpbfyRaDKG)
- [Twitter News](https://twitter.com/GameChangerOk)
- [Website](https://gamechanger.finance)


## Screenshots

[![GameChanger Wallet v2 Beta](img/mobile1.jpg)](img/mobile1.jpg)
[![GameChanger Wallet v2 Beta](img/mobile2.jpg)](img/mobile2.jpg)
[![GameChanger Wallet v2 Beta](img/desktop1.jpg)](img/desktop1.jpg)
[![GameChanger Wallet v2 Beta](img/desktop2.jpg)](img/desktop2.jpg)

## GameChanger Wallet V2 Beta status

GameChanger Wallet V2 Beta phase has officially ended. 

*Thank you for participating all these years of heavy development and testing!*

Migrate to the Production V2 now as this release is now deprecated and may not receive updates anymore!  

In order to migrate [read this](docs/universal-dapp-connector/url-patterns.md)

These are the old URLs to access:  

- [Mainnet wallet](https://beta-wallet.gamechanger.finance/)
- [Pre-Production Testnet wallet](https://beta-preprod-wallet.gamechanger.finance/)

## License

MIT

## Thanks

*Special thanks to Roberto, Maarten, Quasar, Javi, Juan, Max, Sudo and Ratio* for all your support these years; and to Ian, Akim and Intersect MBO for your contributions.

And to voters and **Project Catalyst** for supporting part of this development across the years. 

Let's keep building alternative tooling and standards to decentralize deeper our great **Cardano Ecosystem**

    
*--- Founder and Dev Adriano Fiorenza*
