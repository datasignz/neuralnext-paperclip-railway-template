export function getConfigSchema() {
  return {
    fields: [
      {
        key: "antigravityModel",
        label: "Google Antigravity model",
        type: "text",
        hint: "Optional. Leave blank to use the model selected by the Google account.",
      },
    ],
  };
}
