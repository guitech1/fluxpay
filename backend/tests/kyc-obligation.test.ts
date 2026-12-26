/**
 * Contratos da obrigação de KYC por conta e da reutilização de PIX.
 */
import test from "node:test";
import assert from "node:assert/strict";

function isKycObligatory(org: { kyc_required?: boolean | null }): boolean {
  return org.kyc_required === true;
}

function shouldReusePending(params: {
  pending: boolean;
  stillValid: boolean;
  sameDocument: boolean;
  forceNew?: boolean;
}): boolean {
  if (!params.pending || !params.stillValid) return false;
  if (params.forceNew) return false;
  return params.sameDocument;
}

test("conta com kyc_required=true precisa de aprovação", () => {
  assert.equal(isKycObligatory({ kyc_required: true }), true);
});

test("conta legada com kyc_required=false não precisa reenviar KYC", () => {
  assert.equal(isKycObligatory({ kyc_required: false }), false);
});

test("ADM pode dispensar KYC alterando true para false", () => {
  assert.equal(isKycObligatory({ kyc_required: true }), true);
  assert.equal(isKycObligatory({ kyc_required: false }), false);
});

test("ADM pode voltar a exigir KYC alterando false para true", () => {
  assert.equal(isKycObligatory({ kyc_required: false }), false);
  assert.equal(isKycObligatory({ kyc_required: true }), true);
});

test("null/undefined kyc_required são tratados como conta legada", () => {
  assert.equal(isKycObligatory({ kyc_required: null }), false);
  assert.equal(isKycObligatory({}), false);
});

test("mesmo documento pending válido → reutiliza PIX", () => {
  assert.equal(shouldReusePending({ pending: true, stillValid: true, sameDocument: true }), true);
});

test("documento alterado → NÃO reutiliza PIX antigo", () => {
  assert.equal(shouldReusePending({ pending: true, stillValid: true, sameDocument: false }), false);
});

test("forceNew → NÃO reutiliza", () => {
  assert.equal(shouldReusePending({ pending: true, stillValid: true, sameDocument: true, forceNew: true }), false);
});

test("pending expirado → NÃO reutiliza", () => {
  assert.equal(shouldReusePending({ pending: true, stillValid: false, sameDocument: true }), false);
});
