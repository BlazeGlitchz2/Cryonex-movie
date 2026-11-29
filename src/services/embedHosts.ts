const STATIC_FRAME_HOSTS = [
  "youtube.com",
  "www.youtube.com",
  "youtube-nocookie.com",
  "www.youtube-nocookie.com",
];

// known embed redirects so Tauri's on_navigation keeps working without compat mode
const REDIRECT_ALIASES: Record<string, string[]> = {
  "vidsrc.me": ["vidsrc.sh"],
  "vidsrc.pm": ["vidprime.top"],
  "multiembed.mov": ["streamingnow.mov"],
};

function hostOf(template: string): string | null {
  try {
    return new URL(template.replace(/\{[^}]+\}/g, "1")).hostname.toLowerCase();
  } catch {
    return null;
  }
}

function addHostWithSiblings(hosts: Set<string>, rawHost: string): void {
  const host = rawHost.trim().toLowerCase();
  if (!host || hosts.has(host)) {
    return;
  }
  hosts.add(host);

  const apex = host.startsWith("www.") ? host.slice(4) : host;
  if (host.startsWith("www.")) {
    hosts.add(apex);
  } else if (host.split(".").length === 2) {
    hosts.add(`www.${host}`);
  }

  for (const alias of REDIRECT_ALIASES[host] ?? REDIRECT_ALIASES[apex] ?? []) {
    addHostWithSiblings(hosts, alias);
  }
}

export async function syncEmbedHosts(templates: string[]): Promise<void> {
  const hosts = new Set<string>();
  for (const host of STATIC_FRAME_HOSTS) {
    addHostWithSiblings(hosts, host);
  }
  for (const template of templates) {
    const host = hostOf(template);
    if (host) {
      addHostWithSiblings(hosts, host);
    }
  }
  try {
    const { invoke } = await import("@tauri-apps/api/core");
    await invoke("set_embed_hosts", { hosts: Array.from(hosts) });
  } catch {
    // plain browser dev has no ipc and no native guard to sync
  }
}
