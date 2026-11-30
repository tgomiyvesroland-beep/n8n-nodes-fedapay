import type {
	IDataObject,
	IExecuteFunctions,
	IHookFunctions,
	IHttpRequestMethods,
	IHttpRequestOptions,
	IWebhookFunctions,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError } from 'n8n-workflow';

type FedaPayContext = IExecuteFunctions | IHookFunctions | IWebhookFunctions;

export const FEDAPAY_BASE_URLS = {
	sandbox: 'https://sandbox-api.fedapay.com/v1',
	live: 'https://api.fedapay.com/v1',
} as const;

/**
 * Calls the FedaPay API with the stored credentials.
 * The base URL follows the environment chosen in the credentials (sandbox or live).
 */
export async function fedaPayApiRequest(
	this: FedaPayContext,
	method: IHttpRequestMethods,
	endpoint: string,
	body: IDataObject = {},
	qs: IDataObject = {},
): Promise<IDataObject> {
	const credentials = await this.getCredentials('fedaPayApi');
	const environment = credentials.environment === 'live' ? 'live' : 'sandbox';

	const options: IHttpRequestOptions = {
		method,
		url: `${FEDAPAY_BASE_URLS[environment]}${endpoint}`,
		qs,
		json: true,
		headers: {
			Accept: 'application/json',
		},
	};

	if (Object.keys(body).length > 0) {
		options.body = body;
	}

	try {
		return (await this.helpers.httpRequestWithAuthentication.call(
			this,
			'fedaPayApi',
			options,
		)) as IDataObject;
	} catch (error) {
		throw new NodeApiError(this.getNode(), error as JsonObject);
	}
}

/**
 * FedaPay wraps its objects in a versioned key, for example
 * { "v1/transaction": { ... } } or { "v1/transactions": [ ... ], "meta": { ... } }.
 * This returns the object (or list) inside that key, so users get clean data.
 */
export function unwrapFedaPayResponse(response: IDataObject): IDataObject | IDataObject[] {
	if (Array.isArray(response)) {
		return response as IDataObject[];
	}
	const versionedKey = Object.keys(response).find((key) => key.startsWith('v1/'));
	if (versionedKey !== undefined) {
		return response[versionedKey] as IDataObject | IDataObject[];
	}
	return response;
}

/**
 * Keeps only the digits of a phone number and removes the country dialing code
 * when the user typed it (for example +225 or 00225 for Côte d'Ivoire).
 */
export function cleanPhoneNumber(rawNumber: string, dialingCode: string): string {
	let digits = rawNumber.replace(/\D/g, '');
	if (digits.startsWith(`00${dialingCode}`)) {
		digits = digits.slice(dialingCode.length + 2);
	} else if (digits.startsWith(dialingCode) && digits.length > 10) {
		digits = digits.slice(dialingCode.length);
	}
	return digits;
}

export const COUNTRY_DIALING_CODES: Record<string, string> = {
	bj: '229',
	bf: '226',
	ci: '225',
	gn: '224',
	ml: '223',
	ne: '227',
	sn: '221',
	tg: '228',
};
