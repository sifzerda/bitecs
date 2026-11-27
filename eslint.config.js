// eslint.config.js

import js from "@eslint/js"
import globals from "globals"
import reactHooks from "eslint-plugin-react-hooks"
import reactRefresh from "eslint-plugin-react-refresh"
import { defineConfig, globalIgnores } from "eslint/config"

export default defineConfig([
    globalIgnores([
        "dist/**",
        "backup/**",
        "coverage/**",
    ]),

    {
        files: ["**/*.{js,jsx,mjs}"],

        extends: [
            js.configs.recommended,
            reactHooks.configs.flat.recommended,
            reactRefresh.configs.vite,
        ],

        languageOptions: {
            globals: globals.browser,

            parserOptions: {
                ecmaFeatures: {
                    jsx: true,
                },
            },
        },
    },

    {
        files: [
            "__tests__/**/*.{js,mjs}",
            "scripts/**/*.{js,mjs}",
            "*.config.js",
        ],

        languageOptions: {
            globals: globals.node,
        },
    },
])