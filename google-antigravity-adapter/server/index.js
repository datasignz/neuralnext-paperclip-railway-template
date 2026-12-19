import { type, agentConfigurationDoc } from "../index.js";
import { sessionCodec } from "@paperclipai/adapter-utils/acpx-engine/session-codec";
import { getConfigSchema } from "./config-schema.js";
import { execute } from "./execute.js";
import { testEnvironment } from "./test.js";

export function createServerAdapter() {
  return {
    type,
    execute,
    testEnvironment,
    sessionCodec,
    acp: {
      agentId: "antigravity",
      skillsMode: "ephemeral",
      prerequisites: {
        nodeRange: ">=22.0.0",
      },
    },
    agentConfigurationDoc,
    getConfigSchema,
  };
}
