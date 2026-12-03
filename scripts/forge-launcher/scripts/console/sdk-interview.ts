import type { CopilotClient, CreateSessionOptions } from "@microsoft/copilot-sdk";

interface SdkInterviewJourney {
  opening: string;
  prompt: string;
}

export type SdkInterviewClient = Pick<CopilotClient, "createSession"> & Partial<Pick<CopilotClient, "resumeSession">>;

async function runSdkInterview(
  client: SdkInterviewClient,
  repoRoot: string,
  directories: string[],
  io: { ask(question: string): Promise<string>; write(text: string): void },
  journey: SdkInterviewJourney,
  resumeSessionId?: string,
): Promise<void> {
  const config: CreateSessionOptions = {
    workingDirectory: repoRoot,
    enableConfigDiscovery: true,
    skills: { directories },
    events: { streaming: true },
    permissions: {
      onRequest: async (request) => {
        io.write(`\nPermission requested:\n${JSON.stringify(request, null, 2)}\n`);
        const answer = await io.ask("Approve this request once? [y/N] ");
        return /^y(?:es)?$/i.test(answer.trim())
          ? { kind: "approve-once", approvedInteractively: true }
          : { kind: "reject" };
      },
    },
    interaction: {
      onUserInputRequest: async (request) => {
        const choices = request.choices ?? [];
        if (request.allowFreeform === false && choices.length === 0) throw new Error("SDK requested a choice without providing any choices.");
        for (;;) {
          const answer = await io.ask(`\n${request.question}${choices.length ? `\n${choices.map((choice, index) => `${index + 1}. ${choice}`).join("\n")}` : ""}\n> `);
          const selected = choices[Number(answer.trim()) - 1];
          if (selected !== undefined) return { answer: selected, wasFreeform: false };
          if (request.allowFreeform !== false) return { answer, wasFreeform: true };
          io.write("Choose one of the listed numbers.\n");
        }
      },
    },
  };
  if (resumeSessionId && !client.resumeSession) {
    throw new Error("The Copilot SDK client does not support session resume.");
  }
  const session = resumeSessionId
    ? await client.resumeSession!(resumeSessionId, {
        ...config,
        allowTranscriptRecovery: false,
        continuePendingWork: false,
      })
    : await client.createSession(config);
  try {
    let streamed = false;
    let errorMessage: string | undefined;
    session.on("assistant.message_delta", (event) => {
      streamed = true;
      io.write(event.data.deltaContent);
    });
    session.on("session.error", (event) => { errorMessage = event.data.message; });
    io.write(`SDK session ID: ${session.sessionId}\nTo resume: forge-launcher sdk-resume --session-id ${session.sessionId} --repo <path>\n`);
    io.write(`${journey.opening} Tool requests require your approval. Type /exit to end.\n`);
    let prompt = resumeSessionId
      ? "Continue this interrupted authoring session. Summarize what was completed and what remains, then wait for my instruction before making further changes."
      : journey.prompt;
    for (;;) {
      streamed = false;
      errorMessage = undefined;
      const response = await session.sendAndWait({ prompt }, 24 * 60 * 60 * 1000);
      if (errorMessage !== undefined) throw new Error(errorMessage || "Copilot SDK reported a session error.");
      if (!response) throw new Error("Copilot SDK returned no assistant response.");
      if (!streamed) io.write(response.data.content);
      for (;;) {
        prompt = await io.ask("\n\n> ");
        if (prompt.trim() === "/exit") return;
        if (prompt.trim()) break;
        io.write("Enter a response or /exit.\n");
      }
    }

  } finally {
    await session.disconnect();
  }
}

export function runSdkPrdInterview(
  client: SdkInterviewClient,
  repoRoot: string,
  directories: string[],
  io: { ask(question: string): Promise<string>; write(text: string): void },
): Promise<void> {
  return runSdkInterview(client, repoRoot, directories, io, {
    opening: "Experimental Copilot SDK PRD interview using the SDK default model.",
    prompt: "Use the forge-build-prd skill. Read docs/IDEA.md and any docs/requirements-source.md when present; otherwise inspect the existing repository. Interview me in rounds and wait for my answers. After my review, author docs/PRD.md and docs/features/*.md, validate the PRD, and commit if approved. Do not generate the team or start a build.",
  });
}

export function runSdkIdeaInterview(
  client: SdkInterviewClient,
  repoRoot: string,
  directories: string[],
  io: { ask(question: string): Promise<string>; write(text: string): void },
): Promise<void> {
  return runSdkInterview(client, repoRoot, directories, io, {
    opening: "Experimental Copilot SDK idea exploration using the SDK default model.",
    prompt: "Use the forge-grill-idea skill. Read docs/IDEA.md and any docs/research/*.md, then interview me in rounds to sharpen the idea. Do not write files until I confirm we share an understanding. After confirmation, update docs/IDEA.md and the root IDEA.md compatibility copy, preserving unresolved questions. Do not author the PRD, generate the team or skills, or start a build.",
  });
}

export function runSdkFeaturePrdInterview(
  client: SdkInterviewClient,
  repoRoot: string,
  directories: string[],
  io: { ask(question: string): Promise<string>; write(text: string): void },
  featurePrompt: string,
): Promise<void> {
  return runSdkInterview(client, repoRoot, directories, io, {
    opening: "Experimental Copilot SDK feature interview using the SDK default model.",
    prompt: `Use the forge-build-feature-prd skill. I want to add ${featurePrompt} to this project. Analyze the existing PRD, features, codebase and team, interview me for any gaps, then author the new canonical feature under docs/features/ and register it in the PRD feature table. Run validate-prd and commit only if I approve. Do not modify saved runner settings, existing Idea/source files, agent/skill content, or execution state. Do not generate agents or skills, compile a manifest, or start the engine.`,
  });
}

export function runSdkResumeInterview(
  client: SdkInterviewClient,
  repoRoot: string,
  directories: string[],
  io: { ask(question: string): Promise<string>; write(text: string): void },
  sessionId: string,
): Promise<void> {
  const id = sessionId.trim();
  if (!id) throw new Error("SDK resume requires a session ID.");
  return runSdkInterview(client, repoRoot, directories, io, {
    opening: "Resuming an experimental Copilot SDK authoring conversation using the SDK default model. Resume does not validate artifacts or mark a stage complete; review changed files and run the relevant authoring validation before relying on them.",
    prompt: "",
  }, id);
}

export function runSdkTeamInterview(
  client: SdkInterviewClient,
  repoRoot: string,
  directories: string[],
  io: { ask(question: string): Promise<string>; write(text: string): void },
  teamPrompt: string,
): Promise<void> {
  return runSdkInterview(client, repoRoot, directories, io, {
    opening: "Experimental Copilot SDK agent-team generation using the SDK default model.",
    prompt: `${teamPrompt}\n\nWork interactively: ask me about unresolved ownership or requirement ambiguities before writing. Preserve unaffected existing agents, do not create or modify skill packages or compiler/engine artifacts, and do not commit. After generation, summarize the proposed team and handoff for my review.`,
  });
}

export function runSdkSkillsInterview(
  client: SdkInterviewClient,
  repoRoot: string,
  directories: string[],
  io: { ask(question: string): Promise<string>; write(text: string): void },
  skillsPrompt: string,
): Promise<void> {
  return runSdkInterview(client, repoRoot, directories, io, {
    opening: "Experimental Copilot SDK project-skill generation using the SDK default model.",
    prompt: `${skillsPrompt}\n\nWork interactively: inspect the immutable candidate handoff and current team, ask about unresolved create/extend decisions before writing, and use forge-skill-review for every changed package. Preserve unaffected skill packages and do not modify docs/SKILL-CANDIDATES.json, agents, canonical PRD files, compiler/engine artifacts, or commit changes. After review, summarize changed packages and remaining limitations for my review.`,
  });
}
