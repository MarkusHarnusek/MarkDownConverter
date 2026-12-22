/*
 * The keywords that the highlighter colors, per language. `core/languages.ts` says which
 * language uses which list.
 */

const words = (text: string): ReadonlySet<string> => new Set(text.trim().split(/\s+/));

/** C and C++ keywords. Also used for a language the highlighter does not know. */
export const C_FAMILY_KEYWORDS: ReadonlySet<string> = new Set([
	"auto",
	"break",
	"case",
	"char",
	"const",
	"continue",
	"default",
	"do",
	"double",
	"else",
	"enum",
	"extern",
	"float",
	"for",
	"goto",
	"if",
	"int",
	"long",
	"register",
	"return",
	"short",
	"signed",
	"sizeof",
	"static",
	"struct",
	"switch",
	"typedef",
	"union",
	"unsigned",
	"void",
	"volatile",
	"while",
	"asm",
	"bool",
	"catch",
	"class",
	"const_cast",
	"delete",
	"dynamic_cast",
	"explicit",
	"export",
	"false",
	"friend",
	"inline",
	"mutable",
	"namespace",
	"new",
	"operator",
	"private",
	"protected",
	"public",
	"reinterpret_cast",
	"static_cast",
	"string",
	"template",
	"this",
	"throw",
	"true",
	"try",
	"typeid",
	"typename",
	"using",
	"virtual",
	"wchar_t",
]);

export const PYTHON_KEYWORDS = words(`
	False None True and as assert async await break class continue def del elif else except finally
	for from global if import in is lambda nonlocal not or pass raise return try while with yield
	match case self int float str bool list dict set tuple print len range
`);

export const JAVASCRIPT_KEYWORDS = words(`
	async await break case catch class const continue debugger default delete do else export extends
	false finally for function if import in instanceof let new null of return static super switch this
	throw true try typeof undefined var void while with yield
`);

export const TYPESCRIPT_KEYWORDS = new Set([
	...JAVASCRIPT_KEYWORDS,
	...words(`
		abstract any as asserts bigint boolean declare enum implements infer interface is keyof module
		namespace never number object override private protected public readonly satisfies string symbol
		type unique unknown
	`),
]);

export const JAVA_KEYWORDS = words(`
	abstract assert boolean break byte case catch char class const continue default do double else enum
	extends final finally float for goto if implements import instanceof int interface long native new
	package private protected public return short static strictfp super switch synchronized this throw
	throws transient try void volatile while var record sealed permits yield true false null String
`);

export const CSHARP_KEYWORDS = words(`
	abstract as async await base bool break byte case catch char checked class const continue decimal
	default delegate do double else enum event explicit extern false finally fixed float for foreach goto
	if implicit in int interface internal is lock long namespace new null object operator out override
	params private protected public readonly record ref return sbyte sealed short sizeof static string
	struct switch this throw true try typeof uint ulong unchecked unsafe ushort using var virtual void
	volatile while yield get set init
`);

export const GO_KEYWORDS = words(`
	break case chan const continue default defer else fallthrough for func go goto if import interface map
	package range return select struct switch type var true false nil iota bool byte error float32 float64
	int int8 int16 int32 int64 rune string uint uint8 uint16 uint32 uint64 make new len cap append
`);

export const RUST_KEYWORDS = words(`
	as async await break const continue crate dyn else enum extern false fn for if impl in let loop match
	mod move mut pub ref return self Self static struct super trait true type unsafe use where while
	bool char str i8 i16 i32 i64 i128 isize u8 u16 u32 u64 u128 usize f32 f64 String Vec Option Result
	Some None Ok Err
`);

/** In lower case: SQL keywords are matched without regard to case. */
export const SQL_KEYWORDS = words(`
	add all alter and any as asc begin between by case check column commit constraint create cross
	database default delete desc distinct drop else end exists false foreign from full group having in
	index inner insert into is join key left like limit not null offset on or order outer primary
	references right rollback select set table then transaction true truncate union unique update values
	view when where with count sum avg min max int integer varchar text char date boolean float decimal
`);

export const BASH_KEYWORDS = words(`
	if then else elif fi case esac for select while until do done in function time return exit break
	continue local export readonly declare unset shift source echo printf read cd test true false
`);
