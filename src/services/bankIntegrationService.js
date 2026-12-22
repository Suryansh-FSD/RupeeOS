/**
 * RBI Account Aggregator (AA) / Financial Information User (FIU) Integration Interface.
 *
 * RupeeOS does not simulate fake bank connections. Live bank-statement sync in India
 * requires onboarding as a Financial Information User (FIU) under the RBI Account Aggregator
 * (ReBIT / Sahamati) framework with an RBI-licensed AA provider such as:
 *   - Setu AA (https://setu.co/data/account-aggregator/)
 *   - Finvu (https://finvu.in/)
 *   - OneMoney (https://www.onemoney.in/)
 *
 * Until FIU client credentials and consent-handle signing keys are provisioned on a
 * secure backend, all AA endpoints return `awaiting_onboarding`.
 */

export const SUPPORTED_AA_PROVIDERS = Object.freeze([
  {
    id: 'setu',
    name: 'Setu AA',
    regulator: 'RBI-licensed NBFC-AA',
    docsUrl: 'https://docs.setu.co/data/account-aggregator'
  },
  {
    id: 'finvu',
    name: 'Finvu',
    regulator: 'RBI-licensed NBFC-AA',
    docsUrl: 'https://finvu.in/'
  },
  {
    id: 'onemoney',
    name: 'OneMoney',
    regulator: 'RBI-licensed NBFC-AA',
    docsUrl: 'https://www.onemoney.in/'
  }
]);

const AWAITING_ONBOARDING_MESSAGE =
  'RBI Account Aggregator (Setu AA / Finvu / OneMoney) requires FIU onboarding and backend signing credentials. Use CSV statement import in the meantime.';

/**
 * Returns the current configuration and onboarding status of the RBI Account Aggregator integration.
 * @returns {{
 *   configured: boolean,
 *   status: 'awaiting_onboarding',
 *   providers: ReadonlyArray<{ id: string, name: string, regulator: string, docsUrl: string }>,
 *   message: string
 * }}
 */
export function getAAProviderStatus() {
  return {
    configured: false,
    status: 'awaiting_onboarding',
    providers: SUPPORTED_AA_PROVIDERS,
    message: AWAITING_ONBOARDING_MESSAGE
  };
}

/**
 * Initiates an Account Aggregator consent request for a user's VUA / mobile handle.
 * Currently returns an honest `awaiting_onboarding` response without fabricating a bank link.
 * @param {{ providerId?: string, mobileNumber?: string, redirectUrl?: string }} [_options]
 * @returns {Promise<{
 *   ok: boolean,
 *   configured: boolean,
 *   status: 'awaiting_onboarding',
 *   consentHandle: null,
 *   redirectUrl: null,
 *   message: string
 * }>}
 */
export async function initiateAAConsent(_options = {}) {
  return {
    ok: false,
    configured: false,
    status: 'awaiting_onboarding',
    consentHandle: null,
    redirectUrl: null,
    message: AWAITING_ONBOARDING_MESSAGE
  };
}
