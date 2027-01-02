// "+ New" at the top of the rail, with its ⋯. Roam draws it inside its own rail view and doesn't offer it apart, so the
// rail of rail-view.tsx needs this copy of Roam's `rail-new.tsx`. Compare the two after a Roam update.

import { Button, IconButton, Stack } from "@earendil-works/elanor-react";
import type { KindName, WorkspaceId } from "@earendil-works/pi-roam/v1";
import { CodingApp, messages as codingMessages, Project } from "@earendil-works/pi-roam/v1/coding";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import {
	ActionRow,
	AddIcon,
	AddThing,
	homePath,
	Menu,
	MoreHorizIcon,
	navigate,
	Recommended,
	RowList,
	RowSheet,
	useKindIcon,
	useMessages,
	useNames,
	useNarrowViewport,
	useRegistry,
} from "@earendil-works/pi-roam/v1/web";
import type { LevelFacts, RailModel } from "@earendil-works/pi-roam/v1/web/coding";
import { type ComponentType, useRef, useState } from "react";
import styles from "./rail-new.module.css";

/** One entry of the ⋯: a kind to make, or (no `kind`) the whole list. */
type Entry = { readonly kind: KindName | undefined; readonly title: string; readonly Icon: ComponentType };

type MoreProps = { readonly entries: readonly Entry[]; readonly onChoose: (entry: Entry) => void };

/** A session is made by its first message, on the start screen. */
function openStart(place: WorkspaceId): void {
	navigate(homePath(["~new", place], CodingApp));
}

export function RailNew({ model }: { readonly model: RailModel }) {
	const { t } = useMessages(codingMessages);
	const narrow = useNarrowViewport();
	const answer = model.source.useFacts(model.root);
	const facts = answer.kind === "ready" ? answer.value : undefined;
	const entries = useEntries(facts);
	const [adding, setAdding] = useState<{ readonly kind: KindName | undefined }>();
	if (!model.offersAny(facts)) return null;
	const choose = ({ kind }: Pick<Entry, "kind">) => {
		if (kind === SessionWorkspace.name) openStart(model.root);
		else setAdding({ kind });
	};
	const More = narrow ? PhoneMore : DesktopMore;
	return (
		<Stack align="center" className={styles.top} direction="row">
			<Button
				className={styles.action}
				data-coding-new=""
				hierarchy="tertiary"
				iconStart={<AddIcon />}
				onClick={() =>
					choose({ kind: facts?.makes.includes(SessionWorkspace.name) ? SessionWorkspace.name : undefined })
				}
			>
				<span data-coding-new-label="">{t("new")}</span>
			</Button>
			<More entries={entries} onChoose={choose} />
			{adding === undefined ? null : (
				<AddThing
					onAdded={() => setAdding(undefined)}
					onClose={() => setAdding(undefined)}
					opens
					start={adding.kind === undefined ? undefined : { kind: adding.kind }}
					workspace={model.root}
				/>
			)}
		</Stack>
	);
}

/** The kinds `Recommended` puts first at the root that the reader may make, then the whole list. */
function useEntries(facts: LevelFacts | undefined): readonly Entry[] {
	const { t } = useMessages(codingMessages);
	const recommended = useRegistry(Recommended);
	const names = useNames();
	const iconOf = useKindIcon();
	const kinds = new Set(
		(facts === undefined ? [] : (recommended?.get(facts.kind) ?? []))
			.filter(({ app }) => app === undefined || app === CodingApp)
			.flatMap((entry) => entry.kinds.map(({ name }) => name))
			.filter((name) => facts?.makes.includes(name)),
	);
	const titleOf = (kind: KindName) => {
		if (kind === SessionWorkspace.name) return t("newSession");
		return kind === Project.name ? t("newProject") : t("newKind", names.kind(kind));
	};
	return [
		...[...kinds].map((kind) => ({ kind, title: titleOf(kind), Icon: iconOf(kind) })),
		{ kind: undefined, title: t("newAny"), Icon: AddIcon },
	];
}

function DesktopMore({ entries, onChoose }: MoreProps) {
	const { t } = useMessages(codingMessages);
	// A pick that opens a sheet leaves the focus to it.
	const toSheet = useRef(false);
	return (
		<Menu.Root>
			<Menu.Trigger
				render={
					<IconButton
						aria-label={t("newMore")}
						className={styles.more}
						data-coding-new-more=""
						density="compact"
						hierarchy="tertiary"
					/>
				}
			>
				<MoreHorizIcon />
			</Menu.Trigger>
			<Menu.Portal>
				<Menu.Positioner align="end" sideOffset={4}>
					<Menu.Popup
						data-coding-new-menu=""
						finalFocus={(closeType) => {
							const back = !toSheet.current && (closeType === "keyboard" || closeType === "");
							toSheet.current = false;
							return back;
						}}
					>
						{entries.map((entry) => (
							<Menu.Item
								closeOnClick
								data-coding-new-entry={entry.kind ?? "any"}
								icon={<entry.Icon />}
								key={entry.kind ?? "any"}
								onClick={() => {
									toSheet.current = entry.kind !== SessionWorkspace.name;
									onChoose(entry);
								}}
							>
								{entry.title}
							</Menu.Item>
						))}
					</Menu.Popup>
				</Menu.Positioner>
			</Menu.Portal>
		</Menu.Root>
	);
}

function PhoneMore({ entries, onChoose }: MoreProps) {
	const { t } = useMessages(codingMessages);
	const [open, setOpen] = useState(false);
	// The sheet to make it in opens once this one has gone.
	const asked = useRef<Entry>(undefined);
	return (
		<>
			<IconButton
				aria-label={t("newMore")}
				className={styles.touch}
				data-coding-new-more=""
				hierarchy="tertiary"
				onClick={() => setOpen(true)}
			>
				<MoreHorizIcon />
			</IconButton>
			{open ? (
				<RowSheet
					data={{ "data-coding-new-menu": "" }}
					Icon={AddIcon}
					line={null}
					onClose={() => {
						setOpen(false);
						const entry = asked.current;
						asked.current = undefined;
						if (entry !== undefined) onChoose(entry);
					}}
					title={t("new")}
				>
					{({ close }) => (
						<RowList>
							{entries.map((entry) => (
								<ActionRow
									data={{ "data-coding-new-entry": entry.kind ?? "any" }}
									Icon={entry.Icon}
									key={entry.kind ?? "any"}
									label={entry.title}
									onChoose={() => {
										if (entry.kind === SessionWorkspace.name) onChoose(entry);
										else {
											asked.current = entry;
											close();
										}
									}}
									plain
								/>
							))}
						</RowList>
					)}
				</RowSheet>
			) : null}
		</>
	);
}
