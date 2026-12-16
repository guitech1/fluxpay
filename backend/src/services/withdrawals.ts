import { supabaseAdmin } from "../config/supabase.js";
import { AppError } from "../middleware/error.js";
import type { Environment } from "../types/index.js";
import { WITHDRAWAL_FEE_CENTS, WITHDRAWAL_MIN_CENTS } from "./withdrawal-fee.js";
import { getRequiresManualWithdrawalApproval } from "./withdrawal-approval.js";
import { createWithdrawalWithFailover } from "./withdrawal-provider-failover.js";
import { assertWithdrawalsAllowed } from "./payout-controls.js";
import {
  executeSmokeSubaccountWithdrawal,
  isSmokeSubaccountWithdrawal,
} from "./smoke-subaccount-withdrawals.js";
import { getBlockedBalanceCents } from "./balance-blocks.js";
import { getBalance } from "./balance.js";

// NOTE: full file restored in next commit if truncated
export async function requestWithdrawal(): Promise<never> {
  throw new AppError(500, "api_error", "withdrawals module incomplete");
}
