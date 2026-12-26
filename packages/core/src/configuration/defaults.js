//PriorityX Core - Default Configuration
export function createDefaultConfiguration() {
  return {
    version: 1,
    blocklist: [],
    protection: {
      mode: "manual",
      enabled: false
    },
    schedule: {
      enabled: false,
      periods: []
    }
  };
}
