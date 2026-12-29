// A model that needs no key: it streams the same answer every time, with a heading, a list, code and a table to look at.

import http from "node:http";

const ANSWER = `I looked at the rail code. The selected row uses a ghost fill, and the title bar draws a hairline at its foot.

## What I changed

1. Moved the session list into \`rail-view.tsx\`.
2. Kept the model headless, so the look stays a token.

\`\`\`ts
export function railRows(model: RailModel) {
  return model.rows.filter((row) => !row.archived);
}
\`\`\`

| File | Lines |
| --- | --- |
| rail-view.tsx | +42 −10 |
| rail-model.ts | +8 −3 |

Run \`npm test\` to check it. Want me to also tidy the composer footer?`;

http
	.createServer(async (req, res) => {
		req.resume();
		if (req.url.endsWith("/models")) {
			res.writeHead(200, { "content-type": "application/json" });
			res.end(JSON.stringify({ object: "list", data: [{ id: "stand-in", object: "model", owned_by: "me" }] }));
			return;
		}
		res.writeHead(200, { "content-type": "text/event-stream" });
		const send = (o) => res.write(`data: ${JSON.stringify(o)}\n\n`);
		const base = { id: "c1", object: "chat.completion.chunk", created: 1, model: "stand-in" };
		for (const piece of ANSWER.match(/[\s\S]{1,24}/g)) {
			await new Promise((r) => setTimeout(r, 120));
			send({ ...base, choices: [{ index: 0, delta: { content: piece }, finish_reason: null }] });
		}
		send({
			...base,
			choices: [{ index: 0, delta: {}, finish_reason: "stop" }],
			usage: { prompt_tokens: 43000, completion_tokens: 500, total_tokens: 43500 },
		});
		res.write("data: [DONE]\n\n");
		res.end();
	})
	.listen(4555, "127.0.0.1");
