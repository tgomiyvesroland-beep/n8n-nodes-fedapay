import type {
	IAuthenticateGeneric,
	Icon,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

export class FedaPayApi implements ICredentialType {
	name = 'fedaPayApi';

	displayName = 'FedaPay API';

	icon: Icon = { light: 'file:../icons/fedapay.svg', dark: 'file:../icons/fedapay.dark.svg' };

	documentationUrl = 'https://docs.fedapay.com/integration-api/en/authentication-en';

	properties: INodeProperties[] = [
		{
			displayName: 'Environment',
			name: 'environment',
			type: 'options',
			options: [
				{
					name: 'Sandbox (Test)',
					value: 'sandbox',
					description: 'Test mode, no real money is moved',
				},
				{
					name: 'Live (Production)',
					value: 'live',
					description: 'Real payments',
				},
			],
			default: 'sandbox',
			description:
				'Use Sandbox with your sk_sandbox_ key and Live with your sk_live_ key',
		},
		{
			displayName: 'Secret Key',
			name: 'secretKey',
			type: 'string',
			typeOptions: {
				password: true,
			},
			default: '',
			required: true,
			placeholder: 'sk_sandbox_...',
			description:
				'Secret API key from your FedaPay dashboard, in the API section. Never share it.',
		},
		{
			displayName: 'Webhook Secret',
			name: 'webhookSecret',
			type: 'string',
			typeOptions: {
				password: true,
			},
			default: '',
			placeholder: 'wh_sandbox_...',
			description:
				'Only needed for the Webhook Event: Verify operation. Secret key of your webhook, shown in the Webhooks section of your FedaPay dashboard. Used to check that each notification really comes from FedaPay.',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				// Keep only visible characters: a key copied with a hidden space or line break would break the request.
				Authorization: '=Bearer {{String($credentials.secretKey).replace(/[^\x21-\x7E]/g, "")}}',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL:
				'={{$credentials.environment === "live" ? "https://api.fedapay.com/v1" : "https://sandbox-api.fedapay.com/v1"}}',
			url: '/transactions/search',
			method: 'GET',
			qs: {
				per_page: 1,
			},
		},
	};
}
