// What is checked. A service is up when its check gives the expected answer.
export const services = [
  { id: 'stores-discovery', group: 'Zevuki online stores', name: 'Merchant MCP sign-in discovery', url: 'https://zevuki.com/.well-known/oauth-protected-resource/mcp', status: 200, resource: 'https://zevuki.com/mcp' },
  { id: 'connect-discovery', group: 'Zevuki Connect', name: 'MCP sign-in discovery', url: 'https://connect.zevuki.com/.well-known/oauth-protected-resource/mcp', status: 200, resource: 'https://connect.zevuki.com/mcp' },
  { id: 'store', group: 'Zevuki online stores', name: 'Website and dashboard', url: 'https://zevuki.com/', status: 200 },
  // Without a key the APIs must refuse, and refusing means that they run.
  { id: 'store-api', group: 'Zevuki online stores', name: 'Store service and API', url: 'https://zevuki.com/api/v1/store', status: 401 },
  { id: 'connect', group: 'Zevuki Connect', name: 'Website and dashboard', url: 'https://connect.zevuki.com/', status: 200 },
  { id: 'connect-api', group: 'Zevuki Connect', name: 'API', url: 'https://connect.zevuki.com/v1/domains', status: 401 },
  { id: 'mailbox', group: 'Zevuki Connect', name: 'Webmail', url: 'https://mailbox.zevuki.com/', status: 200 },
  { id: 'imap', group: 'Zevuki Connect', name: 'Reading mail in apps (IMAP)', host: 'imap.mail.zevuki.com', port: 993, greeting: '* OK' },
  { id: 'smtp', group: 'Zevuki Connect', name: 'Sending mail from apps (SMTP)', host: 'smtp.mail.zevuki.com', port: 465, greeting: '220' },
]
