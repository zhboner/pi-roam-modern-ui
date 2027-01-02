// What a person is done with, for the rail's Needs attention group (attention.ts). Roam keeps what they read, but not
// which failures they saw or which requests they no longer want to be reminded of. These marks follow the person to
// every device. Apart from the rule, since the server serves them and can't load the page's code.

import { type EpochMs, int, NO_TIME } from "@earendil-works/pi-roam/v1";
import { islandPlugin } from "./plugin.ts";

/** The session's last activity as of the newest failure the person saw. Roam keeps no time of a failure. */
export const FailureSeen = islandPlugin.mark("failure-seen", int<EpochMs>({ min: 0 }), NO_TIME, { rises: true });

/** When the newest request was raised that the person cleared from the group. It stays open in the Inbox. */
export const AsksCleared = islandPlugin.mark("asks-cleared", int<EpochMs>({ min: 0 }), NO_TIME, { rises: true });
