import type { Config } from "tailwindcss";
import { fontFamily } from "tailwindcss/defaultTheme";

const config: Config = {
	darkMode: ["class", '[data-theme="dark"]'],
	content: [
		"./app/**/*.{ts,tsx}",
		"./components/**/*.{ts,tsx}",
		"./hooks/**/*.{ts,tsx}",
		"./lib/**/*.{ts,tsx}",
		"./providers/**/*.{ts,tsx}"
	],
	theme: {
		container: {
			center: true,
			padding: {
				DEFAULT: '1.25rem',
				xl: '2rem'
			}
		},
		extend: {
			fontFamily: {
				sans: [
					'var(--font-inter-tight)',
					...fontFamily.sans
				]
			},
			colors: {
				// Use top-level CSS variables so the theme maps to the central --color-* tokens
				background: 'var(--background)',
				foreground: 'var(--foreground)',
				muted: {
					DEFAULT: 'var(--muted)',
					foreground: 'var(--muted-foreground)'
				},
				border: 'var(--border)',
				input: 'var(--input)',
				ring: 'var(--ring)',
				primary: {
					DEFAULT: 'var(--primary)',
					foreground: 'var(--primary-foreground)'
				},
				secondary: {
					DEFAULT: 'var(--secondary)',
					foreground: 'var(--secondary-foreground)'
				},
				accent: {
					DEFAULT: 'var(--accent)',
					foreground: 'var(--accent-foreground)'
				},
				success: {
					DEFAULT: 'hsl(var(--padd-success) / <alpha-value>)',
					foreground: 'hsl(var(--padd-success-foreground) / <alpha-value>)'
				},
				danger: {
					DEFAULT: 'hsl(var(--padd-danger) / <alpha-value>)',
					foreground: 'hsl(var(--padd-danger-foreground) / <alpha-value>)'
				},
				card: {
					DEFAULT: 'var(--card)',
					foreground: 'var(--card-foreground)'
				},
				panel: {
					DEFAULT: 'var(--panel)',
					foreground: 'var(--panel-foreground)'
				},
				chart: {
					'1': 'hsl(var(--chart-1))',
					'2': 'hsl(var(--chart-2))',
					'3': 'hsl(var(--chart-3))',
					'4': 'hsl(var(--chart-4))',
					'5': 'hsl(var(--chart-5))',
					grid: 'hsl(var(--padd-chart-grid))',
					bid: 'hsl(var(--padd-chart-bid))',
					ask: 'hsl(var(--padd-chart-ask))'
				},
				popover: {
					DEFAULT: 'var(--popover)',
					foreground: 'var(--popover-foreground)'
				},
				destructive: {
					DEFAULT: 'hsl(var(--destructive) / <alpha-value>)',
					foreground: 'hsl(var(--destructive-foreground) / <alpha-value>)'
				}
			},
			borderRadius: {
				lg: 'var(--radius)',
				md: 'calc(var(--radius) - 2px)',
				sm: 'calc(var(--radius) - 4px)'
			},
			boxShadow: {
				card: '0 8px 40px rgba(0, 0, 0, 0.25)',
				glow: '0 0 25px rgba(124, 92, 252, 0.35)'
			},
			backgroundImage: {
				'grid-fade': 'radial-gradient(circle at top, rgba(124,92,252,0.12), transparent 65%), linear-gradient(90deg, transparent 0%, rgba(124,92,252,0.1) 50%, transparent 100%)',
				'glass-panel': 'linear-gradient(140deg, rgba(12,12,20,0.9), rgba(16,17,27,0.85))'
			},
			transitionTimingFunction: {
				precise: 'cubic-bezier(0.4, 0, 0.2, 1)'
			},
			keyframes: {
				shimmer: {
					'0%': {
						transform: 'translateX(-100%)'
					},
					'100%': {
						transform: 'translateX(100%)'
					}
				},
				'pulse-soft': {
					'0%, 100%': {
						opacity: '1'
					},
					'50%': {
						opacity: '0.45'
					}
				}
			},
			animation: {
				shimmer: 'shimmer 2.4s linear infinite',
				'pulse-soft': 'pulse-soft 2.4s ease-in-out infinite'
			}
		}
	},
	plugins: [require("tailwindcss-animate")]
};

export default config;
