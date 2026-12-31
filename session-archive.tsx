// On desktop, hovering a session row in the rail reveals an Archive icon button in place of the ⋯ menu button
// (right-clicking the row still opens the full menu). Clicking it archives the session and triggers ArchiveNotice's
// Undo toast via `data-coding-action="pi.coding.archive"`.

import { IconButton } from "@earendil-works/elanor-react";
import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import { CodingApp, messages as codingMessages } from "@earendil-works/pi-roam/v1/coding";
import {
	ArchiveIcon,
	homePath,
	navigate,
	useAction,
	useMessages,
	useNarrowViewport,
	usePageView,
	useWorkspace,
} from "@earendil-works/pi-roam/v1/web";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

const INFO = ["info"] as const;
const SESSION_ROW = '[data-coding-item-of="session"] > div:first-child, [data-coding-pinned-item] > div';

type Hovered = {
	readonly workspace: WorkspaceId;
	readonly cell: HTMLElement;
	readonly rowEl: HTMLElement;
};

export function SessionArchive() {
	const narrow = useNarrowViewport();
	const mark = useRef<HTMLSpanElement>(null);
	const [hovered, setHovered] = useState<Hovered>();

	useEffect(() => {
		if (narrow) {
			setHovered(undefined);
			return;
		}
		const rail = mark.current?.closest<HTMLElement>("[data-coding-rail]");
		if (!rail) return;

		const onOver = (event: PointerEvent) => {
			if (event.pointerType === "touch" || !(event.target instanceof Element)) return;
			const rowEl = event.target.closest<HTMLElement>(SESSION_ROW);
			if (!rowEl || !rail.contains(rowEl)) {
				setHovered(undefined);
				return;
			}
			const item = rowEl.closest<HTMLElement>("[data-coding-item], [data-coding-pinned-item]");
			const id = (item?.dataset.codingItem ?? item?.dataset.codingPinnedItem) as WorkspaceId | undefined;
			const cell = rowEl.querySelector<HTMLElement>('[class*="_rail_cell"]');
			if (!id || !cell) {
				setHovered(undefined);
				return;
			}
			setHovered((prev) => (prev?.workspace === id && prev.cell === cell ? prev : { workspace: id, cell, rowEl }));
		};

		const onLeave = () => setHovered(undefined);

		rail.addEventListener("pointerover", onOver);
		rail.addEventListener("pointerleave", onLeave);
		return () => {
			rail.removeEventListener("pointerover", onOver);
			rail.removeEventListener("pointerleave", onLeave);
		};
	}, [narrow]);

	return (
		<>
			<span hidden ref={mark} />
			{hovered?.cell.isConnected
				? createPortal(
						<ArchiveButton onDone={() => setHovered(undefined)} workspace={hovered.workspace} />,
						hovered.cell,
					)
				: null}
		</>
	);
}

function ArchiveButton({ workspace, onDone }: { readonly workspace: WorkspaceId; readonly onDone: () => void }) {
	const { t } = useMessages(codingMessages);
	const page = usePageView();
	const own = useWorkspace(workspace, INFO);
	const parentId = own.kind === "ready" ? (own.held.data.info.parent ?? undefined) : undefined;
	const parent = useWorkspace(parentId, INFO);
	const move = parent.kind === "ready" ? parent.held.can.move : undefined;
	const action = useAction();

	if (move === undefined) return null;

	const onClick = (event: React.MouseEvent) => {
		event.preventDefault();
		event.stopPropagation();
		const isCurrent =
			(page.kind === "app" || page.kind === "target") && page.path.some((row) => row.workspace === workspace);
		void action.run(async (ctx) => {
			if (isCurrent) navigate(homePath([], CodingApp));
			await move.archiveWorkspace({ workspace, archived: true }, ctx);
			onDone();
		});
	};

	return (
		<IconButton
			aria-label={t("archive")}
			data-coding-action="pi.coding.archive"
			data-island-archive=""
			density="compact"
			disabled={action.pending}
			hierarchy="tertiary"
			onClick={onClick}
			title={action.error ?? t("archive")}
		>
			<ArchiveIcon />
		</IconButton>
	);
}
