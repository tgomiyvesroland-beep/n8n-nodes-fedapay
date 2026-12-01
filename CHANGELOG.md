# Changelog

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
