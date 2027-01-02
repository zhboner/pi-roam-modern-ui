// When the message field is one line and when it has its whole size, in a page of a real browser as wide as a desktop's.
import assert from "node:assert/strict";
import { it } from "node:test";
import { componentPage } from "@earendil-works/pi-roam/v1/testing/component";
import { waitFor } from "@testing-library/dom";
import { ComposerLine } from "../composer-line.ts";

/** Marks itself empty as Roam's field does. Enter sends. */
function Composer() {
	return (
		<>
			<ComposerLine />
			<div data-composer="">
				<div data-composer-field="" data-empty="">
					{/* biome-ignore lint/a11y/useSemanticElements: Roam's field is no textarea either. */}
					<div
						aria-label="Message"
						contentEditable
						data-message=""
						onInput={({ currentTarget }) =>
							currentTarget.parentElement!.toggleAttribute("data-empty", currentTarget.textContent === "")
						}
						onKeyDown={(event) => {
							if (event.key !== "Enter") return;
							event.preventDefault();
							event.currentTarget.textContent = "";
							event.currentTarget.parentElement!.toggleAttribute("data-empty", true);
						}}
						role="textbox"
						style={{ blockSize: 30 }}
						suppressContentEditableWarning
						tabIndex={0}
					/>
				</div>
				<button aria-expanded="false" type="button">
					Model
				</button>
			</div>
			<button type="button">Elsewhere</button>
		</>
	);
}

async function composer() {
	const page = await componentPage({});
	page.render(<Composer />);
	const message = await page.screen.findByRole("textbox");
	// The field is followed from an effect on, which React may run after the first paint.
	await new Promise((resolve) => setTimeout(resolve, 100));
	const field = message.parentElement!;
	const becomes = (open: boolean) => waitFor(() => assert.equal(field.hasAttribute("data-island-open"), open));
	const stays = async (open: boolean) => {
		await new Promise((resolve) => setTimeout(resolve, 100));
		assert.equal(field.hasAttribute("data-island-open"), open);
	};
	return { page, message, becomes, stays };
}

it("stays one line as Roam focuses it, and opens with the first letter", async () => {
	const { page, message, becomes, stays } = await composer();
	message.focus();
	await stays(false);
	await page.user.keyboard("a");
	await becomes(true);
	// Emptied by hand it is still written in.
	await page.user.keyboard("{Backspace}");
	await stays(true);
});

it("opens with a press, and closes once sent or left", async () => {
	const { page, message, becomes } = await composer();
	await page.user.click(message);
	await becomes(true);
	await page.user.keyboard("a{Enter}");
	await becomes(false);
	assert.equal(document.activeElement, message);
	await page.user.click(message);
	await becomes(true);
	await page.user.click(page.screen.getByRole("button", { name: "Elsewhere" }));
	await becomes(false);
});

it("stays open at the composer's own buttons and while a menu of theirs is open", async () => {
	const { page, message, becomes, stays } = await composer();
	await page.user.click(message);
	await becomes(true);
	const model = page.screen.getByRole("button", { name: "Model" });
	await page.user.click(model);
	await stays(true);
	model.setAttribute("aria-expanded", "true");
	page.screen.getByRole("button", { name: "Elsewhere" }).focus();
	await stays(true);
});
