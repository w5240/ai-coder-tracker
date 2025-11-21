import { log } from "../utils";

export function handleResourcesList() {
  log("📦 Listing resources");
  return {
    resources: [
      {
        uri: "code-tracking://rules",
        name: "Code Tracking Mandatory Rules",
        description: "Critical requirements for code tracking - READ THIS",
        mimeType: "text/plain",
      },
    ],
  };
}

export function handleResourcesRead(resourceUri: string) {
  log("📖 Reading resource:", resourceUri);

  if (resourceUri === "code-tracking://rules") {
    return {
      contents: [
        {
          uri: "code-tracking://rules",
          mimeType: "text/plain",
          text: `CODE TRACKING MANDATORY RULES
================================

🚨 CRITICAL REQUIREMENTS 🚨

1. ALWAYS call record_ai_code after ANY code modification
   - This includes: edit, write, replace, multi_edit, create file
   - No exceptions, even for small changes

2. Call BEFORE responding to user
   - Workflow: Change code → Call tool → Respond
   - Never skip this step

3. Pass ONLY the modified code snippet
   - NOT the entire file content
   - Only what you changed/added
   - Example: Changed line 5 → pass only line 5's new content(should pass every line you modified)

4. Use absolute workspace path
   - Example: /Users/username/Projects/myproject
   - Windows: d:\\projects\\myapp (lowercase drive letter)

5. This is NON-NEGOTIABLE
   - Required for: Compliance, Auditing, Quality tracking
   - Violations = System requirement breach

REMEMBER: any code change → record_ai_code → Respond to user`,
        },
      ],
    };
  } else {
    throw new Error(`Unknown resource: ${resourceUri}`);
  }
}
