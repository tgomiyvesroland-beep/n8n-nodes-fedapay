import type {
	IDataObject,
	IExecuteFunctions,
	INodeExecutionData,
	INodeType,
	INodeTypeDescription,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError, NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';

import {
	COUNTRY_DIALING_CODES,
	cleanPhoneNumber,
	fedaPayApiRequest,
	unwrapFedaPayResponse,
} from './GenericFunctions';

// Programmatic style is used because "Create" can chain two dependent API calls
// (create the transaction, then generate its payment link) in a single step,
// and listing uses /transactions/search (the old /transactions list is deprecated by FedaPay),
// and FedaPay responses need to be unwrapped from their versioned key.

const countryOptions = [
	{ name: 'Benin', value: 'bj' },
	{ name: 'Burkina Faso', value: 'bf' },
	{ name: "Côte d'Ivoire", value: 'ci' },
	{ name: 'Guinea', value: 'gn' },
	{ name: 'Mali', value: 'ml' },
	{ name: 'Niger', value: 'ne' },
	{ name: 'Senegal', value: 'sn' },
	{ name: 'Togo', value: 'tg' },
];

export class FedaPay implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'FedaPay',
		name: 'fedaPay',
		icon: { light: 'file:../../icons/fedapay.svg', dark: 'file:../../icons/fedapay.dark.svg' },
		group: ['transform'],
		version: [1],
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		description: 'Create payments and payment links with FedaPay (Mobile Money and cards)',
		defaults: {
			name: 'FedaPay',
		},
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		usableAsTool: true,
		credentials: [
			{
				name: 'fedaPayApi',
				required: true,
			},
		],
		properties: [
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				noDataExpression: true,
				options: [{ name: 'Transaction', value: 'transaction' }],
				default: 'transaction',
			},
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: {
					show: {
						resource: ['transaction'],
					},
				},
				options: [
					{
						name: 'Create',
						value: 'create',
						description: 'Create a transaction and, if wanted, its payment link',
						action: 'Create a transaction',
					},
					{
						name: 'Generate Payment Link',
						value: 'generatePaymentLink',
						description: 'Get the payment link of an existing transaction',
						action: 'Generate a payment link',
					},
					{
						name: 'Get',
						value: 'get',
						description: 'Get a transaction and its payment status',
						action: 'Get a transaction',
					},
					{
						name: 'Get Many',
						value: 'getAll',
						description: 'Get many transactions',
						action: 'Get many transactions',
					},
				],
				default: 'create',
			},

			// ----------------------------------------
			//         transaction: create
			// ----------------------------------------
			{
				displayName: 'Amount',
				name: 'amount',
				type: 'number',
				required: true,
				typeOptions: {
					minValue: 1,
					numberPrecision: 0,
				},
				default: 0,
				displayOptions: {
					show: {
						resource: ['transaction'],
						operation: ['create'],
					},
				},
				description: 'Amount to pay, as a whole number in the chosen currency (for example 25000 for 25 000 FCFA)',
			},
			{
				displayName: 'Description',
				name: 'description',
				type: 'string',
				required: true,
				default: '',
				placeholder: 'School fees, November',
				displayOptions: {
					show: {
						resource: ['transaction'],
						operation: ['create'],
					},
				},
				description: 'What the payment is for. The customer sees it on the payment page.',
			},
			{
				displayName: 'Currency',
				name: 'currency',
				type: 'options',
				options: [
					{ name: 'CFA Franc BCEAO (XOF)', value: 'XOF' },
					{ name: 'Guinean Franc (GNF)', value: 'GNF' },
				],
				default: 'XOF',
				displayOptions: {
					show: {
						resource: ['transaction'],
						operation: ['create'],
					},
				},
			},
			{
				displayName: 'Generate Payment Link',
				name: 'generatePaymentLink',
				type: 'boolean',
				default: true,
				displayOptions: {
					show: {
						resource: ['transaction'],
						operation: ['create'],
					},
				},
				description:
					'Whether to also generate the payment link right away, so you can send it by WhatsApp, SMS or email in the next node',
			},
			{
				displayName: 'Customer',
				name: 'customer',
				type: 'collection',
				placeholder: 'Add Customer Field',
				default: {},
				displayOptions: {
					show: {
						resource: ['transaction'],
						operation: ['create'],
					},
				},
				options: [
					{
						displayName: 'Customer ID',
						name: 'id',
						type: 'number',
						default: 0,
						description: 'ID of an existing FedaPay customer. If set, the other customer fields are ignored.',
					},
					{
						displayName: 'Email',
						name: 'email',
						type: 'string',
						placeholder: 'name@email.com',
						default: '',
					},
					{
						displayName: 'First Name',
						name: 'firstname',
						type: 'string',
						default: '',
					},
					{
						displayName: 'Last Name',
						name: 'lastname',
						type: 'string',
						default: '',
					},
					{
						displayName: 'Phone Country',
						name: 'phoneCountry',
						type: 'options',
						options: countryOptions,
						default: 'ci',
						description: 'Country of the phone number',
					},
					{
						displayName: 'Phone Number',
						name: 'phoneNumber',
						type: 'string',
						default: '',
						placeholder: '0707070707',
						description:
							'Phone number of the customer. Spaces and the country code (+225, 00225…) are removed automatically.',
					},
				],
			},
			{
				displayName: 'Additional Fields',
				name: 'additionalFields',
				type: 'collection',
				placeholder: 'Add Field',
				default: {},
				displayOptions: {
					show: {
						resource: ['transaction'],
						operation: ['create'],
					},
				},
				options: [
					{
						displayName: 'Callback URL',
						name: 'callbackUrl',
						type: 'string',
						default: '',
						placeholder: 'https://example.com/merci',
						description: 'Page where the customer is sent back after paying',
					},
					{
						displayName: 'Custom Metadata',
						name: 'customMetadata',
						type: 'json',
						default: '{}',
						description:
							'Your own data to keep with the transaction, for example {"student_id": 42}. You get it back in the FedaPay Trigger.',
					},
					{
						displayName: 'Merchant Reference',
						name: 'merchantReference',
						type: 'string',
						default: '',
						description: 'Your own unique reference for this payment, for example an invoice number',
					},
				],
			},

			// ----------------------------------------
			//   transaction: get / generatePaymentLink
			// ----------------------------------------
			{
				displayName: 'Transaction ID',
				name: 'transactionId',
				type: 'string',
				required: true,
				default: '',
				displayOptions: {
					show: {
						resource: ['transaction'],
						operation: ['get', 'generatePaymentLink'],
					},
				},
				description: 'ID of the FedaPay transaction',
			},

			// ----------------------------------------
			//         transaction: getAll
			// ----------------------------------------
			{
				displayName: 'Return All',
				name: 'returnAll',
				type: 'boolean',
				default: false,
				displayOptions: {
					show: {
						resource: ['transaction'],
						operation: ['getAll'],
					},
				},
				description: 'Whether to return all results or only up to a given limit',
			},
			{
				displayName: 'Limit',
				name: 'limit',
				type: 'number',
				typeOptions: {
					minValue: 1,
				},
				default: 50,
				displayOptions: {
					show: {
						resource: ['transaction'],
						operation: ['getAll'],
						returnAll: [false],
					},
				},
				description: 'Max number of results to return',
			},
		],
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const returnData: INodeExecutionData[] = [];

		for (let i = 0; i < items.length; i++) {
			try {
				const resource = this.getNodeParameter('resource', i) as string;
				const operation = this.getNodeParameter('operation', i) as string;

				if (resource !== 'transaction') {
					throw new NodeOperationError(this.getNode(), `Unknown resource: ${resource}`, {
						itemIndex: i,
					});
				}

				if (operation === 'create') {
					const body = buildTransactionBody.call(this, i);
					const created = unwrapFedaPayResponse(
						await fedaPayApiRequest.call(this, 'POST', '/transactions', body),
					) as IDataObject;

					let result: IDataObject = created;
					if (this.getNodeParameter('generatePaymentLink', i) as boolean) {
						const link = await fedaPayApiRequest.call(
							this,
							'POST',
							`/transactions/${created.id as string}/token`,
						);
						result = { ...created, payment_token: link.token, payment_url: link.url };
					}
					returnData.push({ json: result, pairedItem: { item: i } });
				} else if (operation === 'generatePaymentLink') {
					const transactionId = encodeURIComponent(
						this.getNodeParameter('transactionId', i) as string,
					);
					const link = await fedaPayApiRequest.call(
						this,
						'POST',
						`/transactions/${transactionId}/token`,
					);
					returnData.push({
						json: {
							transaction_id: this.getNodeParameter('transactionId', i),
							payment_token: link.token,
							payment_url: link.url,
						},
						pairedItem: { item: i },
					});
				} else if (operation === 'get') {
					const transactionId = encodeURIComponent(
						this.getNodeParameter('transactionId', i) as string,
					);
					const transaction = unwrapFedaPayResponse(
						await fedaPayApiRequest.call(this, 'GET', `/transactions/${transactionId}`),
					) as IDataObject;
					returnData.push({ json: transaction, pairedItem: { item: i } });
				} else if (operation === 'getAll') {
					const returnAll = this.getNodeParameter('returnAll', i) as boolean;
					const limit = returnAll ? Infinity : (this.getNodeParameter('limit', i) as number);
					const transactions = await getAllTransactions.call(this, limit);
					for (const transaction of transactions) {
						returnData.push({ json: transaction, pairedItem: { item: i } });
					}
				} else {
					throw new NodeOperationError(this.getNode(), `Unknown operation: ${operation}`, {
						itemIndex: i,
					});
				}
			} catch (error) {
				if (this.continueOnFail()) {
					returnData.push({
						json: { error: (error as Error).message },
						pairedItem: { item: i },
					});
					continue;
				}
				if (error instanceof NodeOperationError) {
					throw new NodeOperationError(this.getNode(), error, { itemIndex: i });
				}
				throw new NodeApiError(this.getNode(), error as JsonObject, { itemIndex: i });
			}
		}

		return [returnData];
	}
}

function buildTransactionBody(this: IExecuteFunctions, i: number): IDataObject {
	const body: IDataObject = {
		description: this.getNodeParameter('description', i) as string,
		amount: Math.round(this.getNodeParameter('amount', i) as number),
		currency: { iso: this.getNodeParameter('currency', i) as string },
	};

	const customer = this.getNodeParameter('customer', i, {}) as IDataObject;
	if (customer.id) {
		body.customer = { id: customer.id };
	} else {
		const customerBody: IDataObject = {};
		for (const field of ['firstname', 'lastname', 'email']) {
			if (customer[field]) customerBody[field] = customer[field];
		}
		if (customer.phoneNumber) {
			const country = (customer.phoneCountry as string) || 'ci';
			customerBody.phone_number = {
				number: cleanPhoneNumber(
					customer.phoneNumber as string,
					COUNTRY_DIALING_CODES[country] ?? '',
				),
				country,
			};
		}
		if (Object.keys(customerBody).length > 0) body.customer = customerBody;
	}

	const additionalFields = this.getNodeParameter('additionalFields', i, {}) as IDataObject;
	if (additionalFields.callbackUrl) body.callback_url = additionalFields.callbackUrl;
	if (additionalFields.merchantReference) {
		body.merchant_reference = additionalFields.merchantReference;
	}
	if (additionalFields.customMetadata) {
		const raw = additionalFields.customMetadata;
		let metadata: IDataObject;
		try {
			metadata = (typeof raw === 'string' ? JSON.parse(raw) : raw) as IDataObject;
		} catch {
			throw new NodeOperationError(this.getNode(), 'Custom Metadata must be valid JSON', {
				itemIndex: i,
			});
		}
		if (Object.keys(metadata).length > 0) body.custom_metadata = metadata;
	}

	return body;
}

async function getAllTransactions(this: IExecuteFunctions, limit: number): Promise<IDataObject[]> {
	const perPage = 100;
	const results: IDataObject[] = [];
	let page = 1;

	while (results.length < limit) {
		const response = await fedaPayApiRequest.call(this, 'GET', '/transactions/search', {}, {
			page,
			per_page: perPage,
		});
		const pageItems = unwrapFedaPayResponse(response);
		const list = Array.isArray(pageItems) ? pageItems : [];
		results.push(...list);

		// FedaPay returns { meta: { current_page, next_page, total_pages, ... } }; next_page is null on the last page.
		const meta = (response.meta ?? {}) as IDataObject;
		const hasNextPage =
			meta.next_page !== undefined ? meta.next_page !== null : list.length === perPage;
		if (!hasNextPage || list.length === 0) break;
		page++;
	}

	return results.slice(0, limit === Infinity ? undefined : limit);
}
