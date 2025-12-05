import { z } from 'zod'

export const VaultParams = z.object({
    maxLevBps: z.number().int().nonnegative(),
    imrBps: z.number().int().nonnegative(),
    mmrBps: z.number().int().nonnegative(),
    feeBps: z.number().int().nonnegative(),
    liqBonusBps: z.number().int().nonnegative(),
})

export const CreateVaultPayload = z.object({
    mint: z.string().min(1),
    params: VaultParams,
    // optional client-supplied human name for the vault
    name: z.string().min(1).optional(),
    // settlement currency for the vault
    currency: z.enum(["SOL", "USDC", "USDT"]).optional(),
})

export const DepositPayload = z.object({
    mint: z.string().min(1),
    amountSol: z.number().nonnegative(),
})

export const OpenLongPayload = z.object({
    mint: z.string().min(1),
    collateralSol: z.number().positive(),
    leverageBps: z.number().int().min(10000),
})

export const CloseLongPayload = z.object({
    mint: z.string().min(1),
    posId: z.string().min(1),
    // allow optional price overrides from front-end to avoid relying solely on cache
    markUsd: z.number().optional(),
    solPriceUsd: z.number().optional(),
})

export const LiquidatePayload = z.object({
    mint: z.string().min(1),
    uid: z.string().min(1),
    posId: z.string().min(1),
})

export type VaultParams = z.infer<typeof VaultParams>
export type CreateVaultPayload = z.infer<typeof CreateVaultPayload>
export type DepositPayload = z.infer<typeof DepositPayload>
export type OpenLongPayload = z.infer<typeof OpenLongPayload>
export type CloseLongPayload = z.infer<typeof CloseLongPayload>
export type LiquidatePayload = z.infer<typeof LiquidatePayload>
