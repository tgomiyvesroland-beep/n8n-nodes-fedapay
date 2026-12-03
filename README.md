# n8n-nodes-fedapay

This is an n8n community node. It lets you use [FedaPay](https://www.fedapay.com) in your n8n workflows.

FedaPay is a payment platform for West and Central Africa. It lets businesses accept Mobile Money (MTN, Moov, Orange, Wave, and more) and card payments in XOF and GNF.

[n8n](https://n8n.io/) is a [fair-code licensed](https://docs.n8n.io/sustainable-use-license/) workflow automation platform.

[Installation](#installation) ·
[Operations](#operations) ·
[Credentials](#credentials) ·
[Receiving payment events](#receiving-payment-events) ·
[Compatibility](#compatibility) ·
[Usage](#usage) ·
[Resources](#resources) ·
[Version history](#version-history) ·
[En français](#en-français)

## Installation

Follow the [installation guide](https://docs.n8n.io/integrations/community-nodes/installation/) in the n8n community nodes documentation and use the package name `n8n-nodes-fedapay`.

## Operations

### FedaPay node

**Transaction**

| Operation | What it does |
|---|---|
| **Create** | Creates a transaction. By default it also generates the payment link in the same step, so you can send it right away by WhatsApp, SMS or email. |
| **Generate Payment Link** | Returns the payment link (`payment_url`) of an existing transaction. |
| **Get** | Returns a transaction and its status (`pending`, `approved`, `declined`, `canceled`…). |
| **Get Many** | Returns many transactions, with automatic pagination. |

Create supports: amount, description, currency (XOF, GNF), customer (first name, last name, email, phone number and country), callback URL, merchant reference and custom metadata.

**Webhook Event**

| Operation | What it does |
|---|---|
| **Verify** | Checks that an event received by n8n's Webhook node really comes from FedaPay, then outputs it. Keeps only the events you choose. |

Events you can keep: transaction approved, declined, canceled, created, updated, transferred; customer created, updated, deleted; or any event (`*`).

The node also works as a tool for n8n AI Agents.

## Credentials

You need a FedaPay account. Create one at [fedapay.com](https://www.fedapay.com). Use a sandbox account first to test without real money.

1. In your FedaPay dashboard, open the **API** section and copy your **secret key**: `sk_sandbox_...` for tests, `sk_live_...` for real payments.
2. In n8n, create a **FedaPay API** credential:
   - **Environment**: Sandbox (Test) or Live (Production). It must match your key.
   - **Secret Key**: your secret key. Never share it.
   - **Webhook Secret**: only needed for the Webhook Event: Verify operation (see below).

The node adds the `Bearer` prefix for you and picks the right API address (`sandbox-api.fedapay.com` or `api.fedapay.com`) from the environment. Hidden spaces or line breaks copied with the key are removed automatically.

## Receiving payment events

FedaPay API keys cannot create or delete webhooks, so this package has no trigger node that registers itself. You use n8n's own **Webhook** node and register its URL **once, by hand**, in your FedaPay dashboard:

1. Add a **Webhook** node: HTTP Method `POST`, then in **Options** turn on **Raw Body**.
2. Add a **FedaPay** node after it: Resource **Webhook Event**, Operation **Verify**, and choose the events you want (for example *Transaction Approved*).
3. Copy the **Production URL** of the Webhook node.
4. In your FedaPay dashboard, open **Webhooks**, create a webhook with this URL, then reveal its **secret key**.
5. Paste that secret in the **Webhook Secret** field of your FedaPay credential.
6. Publish (activate) the workflow.

Sandbox and Live use different webhooks and different secrets.

### Security

Every event is checked before the rest of the workflow runs:

- The `X-FEDAPAY-SIGNATURE` header must be a valid HMAC-SHA256 signature of the raw body, made with your webhook secret, using the same method as FedaPay's official libraries. This is why **Raw Body** must be on: the signature is checked on the exact bytes sent by FedaPay.
- Events older than 5 minutes are refused, so an old notification cannot be replayed.
- An invalid event stops the workflow with an error, so a fake payment never reaches the next nodes.
- Events you did not select are verified, then dropped without error.

The Webhook node answers FedaPay right away, so FedaPay does not retry valid events.

## Compatibility

- Tested with self-hosted n8n 2.x.
- Uses n8n nodes API version 1.
- No runtime dependencies.

## Usage

### Send a payment link to a parent (school fees example)

1. **FedaPay → Create**: amount `25000`, description `School fees – November`, customer phone number, merchant reference `INV-2026-0042`, *Generate Payment Link* on.
2. Next node (WhatsApp, SMS or email): send `{{ $json.payment_url }}`.
3. In a second workflow, **Webhook** (Raw Body on) → **FedaPay → Webhook Event → Verify** on *Transaction Approved*: mark the invoice as paid using `{{ $json.entity.merchant_reference }}`.

### Phone numbers

Spaces and the country dialing code are removed automatically: `+225 07 07 07 07 07` becomes `0707070707`. Choose the phone country in the customer fields (Côte d'Ivoire by default).

### Test numbers (sandbox)

FedaPay provides test phone numbers and cards to simulate successful and failed payments. See [Sending requests](https://docs.fedapay.com/integration-api/en/sending-requests-en) in the FedaPay documentation.

## Resources

- [n8n community nodes documentation](https://docs.n8n.io/integrations/#community-nodes)
- [FedaPay documentation](https://docs.fedapay.com)
- [FedaPay sandbox dashboard](https://sandbox.fedapay.com)

## Version history

See [CHANGELOG.md](CHANGELOG.md).

---

## En français

Ce nœud permet d'utiliser **FedaPay** dans n8n : créer un paiement et son lien en une seule étape, vérifier un paiement, lister les transactions, et réagir automatiquement quand un client paie (Mobile Money ou carte).

**Pour commencer :**

1. Créez une fiche **FedaPay API** dans n8n avec votre clé secrète (`sk_sandbox_...` pour les tests).
2. Utilisez le nœud **FedaPay → Create** pour créer un paiement, puis envoyez `{{ $json.payment_url }}` au client par WhatsApp, SMS ou e-mail.
3. Pour être prévenu des paiements : ajoutez un nœud **Webhook** (méthode POST, option **Raw Body** activée), puis un nœud **FedaPay → Webhook Event → Verify**. Créez une seule fois le webhook dans votre tableau de bord FedaPay avec l'URL de production du nœud Webhook, puis collez son secret dans la fiche FedaPay.

Les notifications sans signature valide arrêtent le workflow : un faux paiement ne passe jamais.

Développé par [Tabi Automation](https://github.com/tgomiyvesroland-beep), Côte d'Ivoire.

## Trademark

FedaPay and the FedaPay logo belong to FedaPay. The logo is used with the official file shared by FedaPay for this integration. This is a community package made by Tabi Automation, not an official FedaPay product.

## License

[MIT](LICENSE.md)
