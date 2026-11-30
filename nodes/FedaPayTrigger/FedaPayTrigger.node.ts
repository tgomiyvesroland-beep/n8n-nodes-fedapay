import type {
	IDataObject,
	INodeType,
	INodeTypeDescription,
	IWebhookFunctions,
	IWebhookResponseData,
} from 'n8n-workflow';
import { NodeConnectionTypes } from 'n8n-workflow';

import { verifyFedaPaySignature } from './SignatureVerification';

// FedaPay API keys cannot manage webhooks: GET/POST /v1/webhooks with a secret key returns an
// authentication error (tested against the sandbox API on 2026-11-29). Webhooks can only be created
// in the FedaPay dashboard, so the user registers the URL once by hand (see the notice below).
// eslint-disable-next-line @n8n/community-nodes/webhook-lifecycle-complete
export class FedaPayTrigger implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'FedaPay Trigger',
		name: 'fedaPayTrigger',
		icon: { light: 'file:../../icons/fedapay.svg', dark: 'file:../../icons/fedapay.dark.svg' },
		group: ['trigger'],
		version: [1],
		subtitle: '={{$parameter["events"].join(", ")}}',
		description: 'Starts the workflow when FedaPay sends an event, for example a payment approved',
		defaults: {
			name: 'FedaPay Trigger',
		},
		inputs: [],
		outputs: [NodeConnectionTypes.Main],
		credentials: [
			{
				name: 'fedaPayApi',
				required: true,
			},
		],
		webhooks: [
			{
				name: 'default',
				httpMethod: 'POST',
				responseMode: 'onReceived',
				path: 'webhook',
			},
		],
		properties: [
			{
				displayName:
					'One-time setup: copy the Production URL above, then in your FedaPay dashboard open Workbench, Webhooks, create a webhook with this URL and reveal its secret. Paste that secret in the "Webhook Secret" field of your FedaPay credential. Sandbox and Live use different webhooks and secrets.',
				name: 'setupNotice',
				type: 'notice',
				default: '',
			},
			{
				displayName: 'Events',
				name: 'events',
				type: 'multiOptions',
				required: true,
				default: ['transaction.approved'],
				description: 'The events that start the workflow',
				options: [
					{
						name: '*',
						value: '*',
						description: 'Any event',
					},
					{
						name: 'Customer Created',
						value: 'customer.created',
					},
					{
						name: 'Customer Deleted',
						value: 'customer.deleted',
					},
					{
						name: 'Customer Updated',
						value: 'customer.updated',
					},
					{
						name: 'Transaction Approved',
						value: 'transaction.approved',
						description: 'The customer has paid',
					},
					{
						name: 'Transaction Canceled',
						value: 'transaction.canceled',
					},
					{
						name: 'Transaction Created',
						value: 'transaction.created',
					},
					{
						name: 'Transaction Declined',
						value: 'transaction.declined',
						description: 'The payment failed',
					},
					{
						name: 'Transaction Transferred',
						value: 'transaction.transferred',
					},
					{
						name: 'Transaction Updated',
						value: 'transaction.updated',
					},
				],
			},
			{
				displayName: 'Options',
				name: 'options',
				type: 'collection',
				placeholder: 'Add Option',
				default: {},
				options: [
					{
						displayName: 'Skip Signature Check',
						name: 'skipSignatureCheck',
						type: 'boolean',
						default: false,
						description:
							'Whether to accept events without checking that they come from FedaPay. Only for quick tests: anyone who knows the URL could fake a payment.',
					},
				],
			},
		],
	};

	async webhook(this: IWebhookFunctions): Promise<IWebhookResponseData> {
		const req = this.getRequestObject();
		const res = this.getResponseObject();
		const options = this.getNodeParameter('options', {}) as IDataObject;

		if (options.skipSignatureCheck !== true) {
			const credentials = await this.getCredentials('fedaPayApi');
			const secret = ((credentials.webhookSecret as string | undefined) ?? '').trim();
			if (secret === '') {
				res.status(500).send('FedaPay webhook secret is missing in the n8n credential');
				return { noWebhookResponse: true };
			}

			if (req.rawBody === undefined) {
				await req.readRawBody();
			}
			const rawBody = req.rawBody?.toString('utf8') ?? '';
			const signatureHeader = this.getHeaderData()['x-fedapay-signature'] as string | undefined;

			const check = verifyFedaPaySignature(rawBody, signatureHeader, secret);
			if (!check.valid) {
				res.status(401).send('Invalid FedaPay signature');
				return { noWebhookResponse: true };
			}
		}

		const event = this.getBodyData();
		const events = this.getNodeParameter('events', []) as string[];
		const eventName = typeof event.name === 'string' ? event.name : '';

		if (!events.includes('*') && !events.includes(eventName)) {
			// Acknowledge the event so FedaPay does not retry it, but do not start the workflow.
			return { webhookResponse: 'OK' };
		}

		return {
			workflowData: [this.helpers.returnJsonArray(event)],
		};
	}
}
