import {
	BASH_KEYWORDS,
	CSHARP_KEYWORDS,
	C_FAMILY_KEYWORDS,
	GO_KEYWORDS,
	JAVASCRIPT_KEYWORDS,
	JAVA_KEYWORDS,
	PYTHON_KEYWORDS,
	RUST_KEYWORDS,
	SQL_KEYWORDS,
	TYPESCRIPT_KEYWORDS,
} from "./keywords.ts";

/** What the tokenizer needs to know about a language. Patterns are regex sources. */
export interface Language {
	keywords: ReadonlySet<string>;
	/** SQL: keywords are matched in lower case. */
	ignoresCase?: boolean;
	/** What starts a comment that runs to the end of the line. */
	lineComments: readonly string[];
	/** A comment that ends on the same line. */
	blockComment?: readonly [open: string, close: string];
	strings: readonly string[];
	/** Directives, decorators or variables: colored like `#include`. */
	special?: string;
}

const DOUBLE_QUOTED = String.raw`"(?:\\.|[^"\\])*"`;
const SINGLE_QUOTED = String.raw`'(?:\\.|[^'\\])*'`;
const BACKTICK = String.raw`\x60(?:\\.|[^\x60\\])*\x60`;
const DECORATOR = String.raw`@\w+`;

/** Also used for a language the highlighter does not know, as before there was a list. */
const C_FAMILY: Language = {
	keywords: C_FAMILY_KEYWORDS,
	lineComments: ["//"],
	blockComment: ["/*", "*/"],
	strings: [DOUBLE_QUOTED, SINGLE_QUOTED],
	special: String.raw`#\w+`,
};

const C_COMMENTS = { lineComments: ["//"], blockComment: ["/*", "*/"] } as const;

const JAVASCRIPT: Language = {
	keywords: JAVASCRIPT_KEYWORDS,
	...C_COMMENTS,
	strings: [DOUBLE_QUOTED, SINGLE_QUOTED, BACKTICK],
	special: DECORATOR,
};
const TYPESCRIPT: Language = { ...JAVASCRIPT, keywords: TYPESCRIPT_KEYWORDS };
const PYTHON: Language = { keywords: PYTHON_KEYWORDS, lineComments: ["#"], strings: [DOUBLE_QUOTED, SINGLE_QUOTED], special: DECORATOR };
const JAVA: Language = { keywords: JAVA_KEYWORDS, ...C_COMMENTS, strings: [DOUBLE_QUOTED, SINGLE_QUOTED], special: DECORATOR };
const CSHARP: Language = {
	keywords: CSHARP_KEYWORDS,
	...C_COMMENTS,
	strings: [DOUBLE_QUOTED, SINGLE_QUOTED],
	special: String.raw`#\w+|\[\w+\]`,
};
const GO: Language = { keywords: GO_KEYWORDS, ...C_COMMENTS, strings: [DOUBLE_QUOTED, BACKTICK, SINGLE_QUOTED] };
/** A single quote is a character, such as 'a' or '\n', or a lifetime such as 'a, which is not a string. */
const RUST: Language = {
	keywords: RUST_KEYWORDS,
	...C_COMMENTS,
	strings: [DOUBLE_QUOTED, String.raw`'(?:\\.|[^'\\])'`],
	special: String.raw`#!?\[[^\]]*\]|\w+!`,
};
const SQL: Language = {
	keywords: SQL_KEYWORDS,
	ignoresCase: true,
	lineComments: ["--"],
	blockComment: ["/*", "*/"],
	strings: [SINGLE_QUOTED, DOUBLE_QUOTED],
	special: String.raw`@\w+`,
};
/** Single quotes take everything literally, also a backslash. */
const BASH: Language = {
	keywords: BASH_KEYWORDS,
	lineComments: ["#"],
	strings: [DOUBLE_QUOTED, String.raw`'[^']*'`],
	special: String.raw`\$\{[^}]*\}|\$\w+|\$[@#?$!*]`,
};

/** The languages by every name `#codefs(…)` takes for them, in lower case. */
const LANGUAGES: ReadonlyMap<string, Language> = new Map(
	(
		[
			[["c", "h", "cpp", "c++", "cc", "cxx", "hpp", "arduino", "ino"], C_FAMILY],
			[["javascript", "js", "jsx", "mjs", "cjs", "node"], JAVASCRIPT],
			[["typescript", "ts", "tsx"], TYPESCRIPT],
			[["python", "py", "python3"], PYTHON],
			[["java"], JAVA],
			[["csharp", "cs", "c#"], CSHARP],
			[["go", "golang"], GO],
			[["rust", "rs"], RUST],
			[["sql", "mysql", "postgresql", "postgres", "sqlite", "plsql", "tsql"], SQL],
			[["bash", "sh", "shell", "zsh", "console"], BASH],
		] as const
	).flatMap(([names, language]) => names.map((name): [string, Language] => [name, language])),
);

/** The language named in `#codefs(…)`. One the highlighter does not know is highlighted like C. */
export function findLanguage(name: string): Language {
	return LANGUAGES.get(name.trim().toLowerCase()) ?? C_FAMILY;
}
