import { createHmac, timingSafeEqual } from 'crypto';

/** FedaPay refuses events older than 5 minutes in its official libraries. We do the same. */
export const SIGNATURE_TOLERANCE_SECONDS = 300;

export interface SignatureCheck {
	valid: boolean;
	reason?: string;
}

/**
 * Checks the X-FEDAPAY-SIGNATURE header, the same way as FedaPay's official Node.js library.
 * Header format: "t=<unix timestamp>,s=<hex signature>".
 * Signature: HMAC-SHA256 of "<timestamp>.<raw body>" with the webhook secret.
 */
export function verifyFedaPaySignature(
	rawBody: string,
	header: string | undefined,
	secret: string,
	nowInSeconds: number = Math.floor(Date.now() / 1000),
): SignatureCheck {
	if (typeof header !== 'string' || header === '') {
		return { valid: false, reason: 'missing header' };
	}

	let timestamp = -1;
	const signatures: string[] = [];
	for (const part of header.split(',')) {
		const separator = part.indexOf('=');
		if (separator === -1) continue;
		const key = part.slice(0, separator).trim();
		const value = part.slice(separator + 1).trim();
		if (key === 't') timestamp = parseInt(value, 10);
		if (key === 's') signatures.push(value);
	}

	if (!Number.isFinite(timestamp) || timestamp < 0) {
		return { valid: false, reason: 'missing timestamp' };
	}
	if (signatures.length === 0) {
		return { valid: false, reason: 'missing signature' };
	}

	const expected = createHmac('sha256', secret).update(`${timestamp}.${rawBody}`, 'utf8').digest('hex');
	const expectedBuffer = Buffer.from(expected, 'utf8');
	const matches = signatures.some((signature) => {
		const signatureBuffer = Buffer.from(signature, 'utf8');
		return (
			signatureBuffer.length === expectedBuffer.length &&
			timingSafeEqual(signatureBuffer, expectedBuffer)
		);
	});
	if (!matches) {
		return { valid: false, reason: 'signature mismatch' };
	}

	if (nowInSeconds - timestamp > SIGNATURE_TOLERANCE_SECONDS) {
		return { valid: false, reason: 'event too old' };
	}

	return { valid: true };
}
