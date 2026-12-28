export const s = "runtimes";
export type McpSetupResult = {
  status?: string;
  message?: string;
  copyCommand?: string;
  error?: string;
  evidence?: {
    registered: boolean;
    commandLaunchable: boolean;
    initialize: boolean;
    toolsList: boolean;
    safeToolCall: boolean;
  };
};
