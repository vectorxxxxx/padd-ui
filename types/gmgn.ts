export type GmgnRawToken = {
    address: string;
    pool_address?: string;
    quote_address?: string;
    logo?: string;
    symbol?: string;
    name?: string;
    progress?: number;
    usd_market_cap?: number;
    market_cap?: number;
    liquidity?: number;
    created_timestamp?: number;
    // ...other fields are available in the raw payload
    [key: string]: any;
};

export type GmgnSnapshot = {
    code?: number;
    message?: string;
    data?: {
        new_creation?: GmgnRawToken[];
        near_completion?: GmgnRawToken[];
        completed?: GmgnRawToken[];
        [key: string]: any;
    };
    [key: string]: any;
};

export type Token = {
    address: string;
    symbol: string | null;
    name: string | null;
    logo: string | null;
    marketCap: number | null;
    liquidity: number | null;
    progress: number | null;
    createdAt: number | null;
    raw: GmgnRawToken;
};

export function normalizeGmgnToken(raw: GmgnRawToken): Token {
    return {
        address: raw.address,
        symbol: raw.symbol ?? null,
        name: raw.name ?? null,
        logo: raw.logo ?? null,
        marketCap: typeof raw.usd_market_cap === 'number' ? raw.usd_market_cap : (typeof raw.market_cap === 'number' ? raw.market_cap : null),
        liquidity: typeof raw.liquidity === 'number' ? raw.liquidity : null,
        progress: typeof raw.progress === 'number' ? raw.progress : null,
        createdAt: typeof raw.created_timestamp === 'number' ? raw.created_timestamp : null,
        raw,
    };
}
