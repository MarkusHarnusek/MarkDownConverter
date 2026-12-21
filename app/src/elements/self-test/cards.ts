import type { Card, CardSet } from "../../types/index.ts";
import type { Block, Section, SourceLines } from "../../core/block-tags.ts";
import type { ConversionContext } from "../../core/conversion-context.ts";
import { parseTag, splitSections } from "../../core/block-tags.ts";
import { escapeHtml } from "../../core/escape.ts";
import { ICONS } from "../../core/icons.ts";
import { parseEscapedInline } from "../../core/inline-parser.ts";
import { onAction, renderButton } from "./action.ts";
import { splitPair } from "./answers.ts";
import { joinHtml, renderSection } from "./content.ts";

/** A card with the HTML of its sides. */
interface RenderedCard extends Card {
	frontHtml: string;
	backHtml: string;
}

/**
 * One `#cards[title]` … `#cardse` collection. Each card is `#card front :: back`, or `#card front`
 * with markdown below it, `#back`, and the markdown of the back.
 */
export function renderCardSet(block: Block, context: ConversionContext): string {
	const { body, sections } = splitSections(block);
	const strayLine = body.lines.findIndex((line) => line.trim() !== "");
	if (strayLine !== -1) {
		context.report(body.firstLine + strayLine, "Text before the first #card is not shown.");
	}

	const cards: RenderedCard[] = [];
	sections.forEach((section, i) => {
		const next = sections[i + 1];
		if (section.tag.name === "card") {
			cards.push(renderCard(section, next?.tag.name === "back" ? next : null, context));
		} else if (sections[i - 1]?.tag.name !== "card") {
			context.report(section.line, "This #back has no #card before it.");
		}
	});
	if (cards.length === 0) context.report(block.line, "This collection has no cards. Add one with #card front :: back.");
	return renderDeck(block.tag.title, cards, context);
}

/**
 * The `#card front :: back` lines that start at `start`, outside a collection: consecutive ones
 * form a deck without a title. `end` is the index of the first line after them.
 */
export function renderCardRun(source: SourceLines, start: number, context: ConversionContext): { html: string; end: number } {
	const cards: RenderedCard[] = [];
	let end = start;
	for (; end < source.lines.length; end++) {
		const tag = parseTag(source.lines[end] ?? "");
		if (tag?.name !== "card") break;
		const line = source.firstLine + end;
		cards.push(renderCard({ tag, line, lines: [], firstLine: line + 1 }, null, context));
	}
	return { html: renderDeck(null, cards, context), end };
}

function renderCard(section: Section, back: Section | null, context: ConversionContext): RenderedCard {
	// `front :: back` on one line: the lines below it continue the back.
	const pair = back ? null : splitPair(section.tag.content);
	const frontSide = pair ? { ...section, lines: [], tag: { ...section.tag, content: pair.left } } : section;
	const backSide = pair ? { ...section, tag: { ...section.tag, content: pair.right } } : back;

	const card = {
		front: toMarkdown(frontSide),
		back: backSide ? toMarkdown(backSide) : "",
		frontHtml: renderSection(frontSide, context),
		backHtml: backSide ? renderSection(backSide, context) : "",
	};
	if (card.front === "") context.report(section.line, "This card has no front.");
	if (card.back === "") {
		context.report(section.line, "This card has no back. In #cards it can also go below a #back line; elsewhere, write #card front :: back.");
	}
	return card;
}

function toMarkdown({ tag, lines }: Section): string {
	return [tag.content, ...lines].join("\n").trim();
}

/**
 * All cards lie in one grid cell, so the deck is as tall as its tallest card and does not jump.
 * The stylesheet shows the one with `data-current`.
 */
function renderDeck(title: string | null, cards: readonly RenderedCard[], context: ConversionContext): string {
	if (cards.length === 0) return "";
	const setIndex = context.cardSets.length;
	const set: CardSet = { title, cards: cards.map(({ front, back }) => ({ front, back })) };
	context.cardSets.push(set);

	const isSingle = cards.length === 1;
	const label = escapeHtml(title ? `Flash cards: ${title}` : isSingle ? "Flash card" : "Flash cards");
	const items = cards.map(
		({ frontHtml, backHtml }, i) =>
			`<div class="markdown-card" data-card-index="${i}"${i === 0 ? " data-current" : " inert"} ${onAction("click", "card-flip")}>` +
			`<div class="markdown-card-inner">${renderFace("front", frontHtml)}${renderFace("back", backHtml)}</div></div>`,
	);

	return joinHtml([
		`<section class="markdown-deck" data-set-index="${setIndex}"${isSingle ? " data-single" : ""} data-remaining="${Math.min(cards.length - 1, 2)}" aria-label="${label}" ${onAction("keydown", "deck-key")}>`,
		renderHeader(title, cards.length),
		isSingle ? "" : `<div class="markdown-deck-progress" aria-hidden="true">${cards.map((_, i) => `<span${i === 0 ? " data-current" : ""}></span>`).join("")}</div>`,
		`<div class="markdown-deck-stage">${items.join("")}${isSingle ? "" : renderSummary()}</div>`,
		renderControls(isSingle),
		`</section>`,
	]);
}

function renderFace(side: "front" | "back", html: string): string {
	return `<div class="markdown-card-face" data-side="${side}"${side === "back" ? " inert" : ""}><div class="markdown-card-content markdown-flow">${html}</div></div>`;
}

function renderHeader(title: string | null, count: number): string {
	const heading = title ? `<p class="markdown-deck-title">${parseEscapedInline(title)}</p>` : "";
	if (count === 1) return heading && `<div class="markdown-deck-header">${heading}</div>`;
	return (
		`<div class="markdown-deck-header">${heading}<p class="markdown-deck-count" data-count>1 of ${count}</p>` +
		renderButton(ICONS.swap, "deck-swap", "icon", 'aria-label="Swap front and back" title="Swap front and back" aria-pressed="false"') +
		renderButton(ICONS.shuffle, "deck-shuffle", "icon", 'aria-label="Shuffle" title="Shuffle"') +
		`</div>`
	);
}

/** Shown after the last card. */
function renderSummary(): string {
	return (
		`<div class="markdown-deck-summary" hidden><p class="markdown-deck-summary-title" data-summary tabindex="-1"></p><p class="markdown-deck-summary-text" data-summary-text></p>` +
		`<div class="markdown-deck-summary-actions">${renderButton("Repeat", "deck-repeat", "primary")}${renderButton("Start over", "deck-restart")}</div></div>`
	);
}

/** The rating takes the place of the flip button once the back is shown. */
function renderControls(isSingle: boolean): string {
	const flip = renderButton("Show answer", "card-flip", "primary", "data-flip");
	if (isSingle) return `<div class="markdown-deck-controls">${flip}</div>`;
	return (
		`<div class="markdown-deck-controls">` +
		renderButton(ICONS.previous, "card-previous", "icon", 'aria-label="Previous card" disabled') +
		`<div class="markdown-deck-choices">${flip}<div class="markdown-deck-rating" data-rating inert>` +
		`${renderButton("Repeat later", "card-repeat")}${renderButton("Knew it", "card-known", "primary")}</div></div>` +
		renderButton(ICONS.next, "card-next", "icon", 'aria-label="Next card"') +
		`</div>`
	);
}
