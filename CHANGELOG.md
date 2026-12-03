# Changelog

## 0.2.1

- The node and credential icons now use the official FedaPay symbol, shared by FedaPay for this integration.

## 0.2.0

- **Breaking:** the FedaPay Trigger node is removed. FedaPay API keys cannot create or delete webhooks, and n8n requires webhook trigger nodes to manage their webhook automatically.
- New **Webhook Event → Verify** operation in the FedaPay node. Use it after n8n's Webhook node (Raw Body on): it checks the FedaPay signature, refuses replayed events older than 5 minutes, and keeps only the selected events.
- To migrate a workflow that used the FedaPay Trigger: replace it with a Webhook node (POST, Raw Body on) followed by FedaPay → Webhook Event → Verify, then update the webhook URL in your FedaPay dashboard.

## 0.1.3

- Published from GitHub Actions through npm trusted publishing (OIDC), with no stored npm token.

## 0.1.2

- First version published on npm (public access, npm provenance).

## 0.1.1

- Tested end to end against the FedaPay sandbox: create, payment link, get, get many, and the FedaPay Trigger with a real signed event (invalid signatures refused with HTTP 401).
- Listing and credential test now use `/transactions/search` (FedaPay deprecated the `/transactions` list).
- The secret key is cleaned of hidden spaces and line breaks before use.
- FedaPay Trigger: webhook is registered once in the FedaPay dashboard (FedaPay API keys cannot manage webhooks).

## 0.1.0

- First version: FedaPay node (create transaction with payment link, generate payment link, get, get many) and FedaPay Trigger with signature check.
